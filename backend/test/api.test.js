import { initializeBudget, reserve, BudgetError } from '../src/budget.js';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Reader, Item, Session, ensureIndexes } from '../src/models.js';

process.env.MONGOMS_DISTRO ??= 'ubuntu-22.04';
let db;
const api = request(createApp());
const password = 'a long test password only';
before(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(db.getUri(), { autoIndex: false });
  await ensureIndexes();
  await initializeBudget();
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

async function account(email, client = api) {
  const credentials = { email, password };
  await client.post('/auth/register').send(credentials).expect(204);
  const { body } = await client.post('/auth/login').send(credentials).expect(200);
  return { Authorization: 'Bearer ' + body.token };
}

test('credentials, session storage and revocation', async () => {
  await api.get('/books').expect(401);
  const email = 'one@example.com';
  const auth = await account(email);
  await api.post('/auth/register').send({ email: email.toUpperCase(), password }).expect(204);
  assert.equal(await Reader.countDocuments({ email }), 1);
  await api.post('/auth/login').send({ email, password: password + 'x' }).expect(401);
  await api.post('/auth/login').send({ email: { $ne: null }, password }).expect(400);
  const { body } = await api.get('/me').set(auth).expect(200);
  assert.equal(body.passwordHash, undefined);
  const reader = await Reader.findById(body._id).select('+passwordHash');
  assert.match(reader.passwordHash, /^\$argon2id/);
  const session = await Session.findOne({ owner: body._id }).select('+digest');
  assert.equal(session.digest.length, 64);
  await api.post('/auth/logout').set(auth).expect(204);
  await api.get('/me').set(auth).expect(401);
  const expired = await account('expired@example.com');
  await Session.updateMany({}, { expiresAt: new Date(0) });
  await api.get('/me').set(expired).expect(401);
});

test('private books, retry-safe writes, edit conflicts and cascading removal', async () => {
  const a = await account('a@example.com');
  const b = await account('b@example.com');
  const book = (await api.post('/books').set(a).send({ title: 'Reading' }).expect(201)).body;
  const path = '/books/' + book._id;
  const items = path + '/items';
  const data = { clientId: crypto.randomUUID(), original: 'A thought', language: 'en', kind: 'reflection' };
  await api.post(items).set(b).send(data).expect(404);
  await api.patch('/me').set(b).send({ currentBook: book._id }).expect(404);
  await api.post(items).set(a).send({ ...data, owner: book.owner }).expect(400);
  const saves = await Promise.all([1, 2].map(() => api.post(items).set(a).send(data)));
  assert.deepEqual(saves.map(s => s.status).sort(), [200, 201]);
  const item = saves[0].body;
  assert.equal(item._id, saves[1].body._id);
  const url = items + '/' + item._id;
  await api.get(items).set(b).expect(404);
  await api.get(url).set(b).expect(404);
  await api.put(url).set(b).send({}).expect(404);
  await api.delete(url).set(b).expect(404);
  await api.delete(path).set(b).expect(404);
  await Item.updateOne({ _id: item._id }, { stage: 2, dueOn: '2026-12-31', prompt: { question: 'Q', answer: 'A' } });
  const edit = { version: item.__v, original: 'New thought', language: 'en' };
  const updated = await api.put(url).set(a).send(edit).expect(200);
  assert.equal(updated.body.prompt, undefined);
  assert.equal(updated.body.stage, 0);
  await api.put(url).set(a).send(edit).expect(409);
  await api.delete(path).set(a).expect(204);
  assert.equal(await Item.countDocuments({ book: book._id }), 0);
  assert.equal((await api.get('/me').set(a)).body.currentBook, null);
  await api.post('/auth/logout-all').set(a).expect(204);
  await api.get('/me').set(a).expect(401);
  await api.get('/me').set(b).expect(200);
});

test('production requires HTTPS via the local reverse proxy', async () => {
  const production = request(createApp({ production: true, allowLanHttp: true }));
  await production.get('/me').expect(403);
  await production.get('/me').set('X-Forwarded-Proto', 'https').expect(401);
  await production.get('/health').expect(200);
});

test('LAN HTTP requires explicit development opt-in and still requires authentication', async () => {
  for (const allowLanHttp of [false, true]) {
    const app = createApp({ allowLanHttp });
    const lan = request((req, res) => {
      Object.defineProperty(req.socket, 'remoteAddress', { value: '::ffff:192.168.1.42' });
      app(req, res);
    });
    await lan.get('/health').expect(200);
    await lan.get('/me').set('X-Forwarded-Proto', 'https').expect(allowLanHttp ? 401 : 403);
    const publicHttp = request((req, res) => {
      Object.defineProperty(req.socket, 'remoteAddress', { value: '203.0.113.10' });
      app(req, res);
    });
    await publicHttp.get('/me').expect(403);
  }
});

test('login attempts are throttled before hashing', async () => {
  const limited = request(createApp());
  for (let i = 0; i < 20; i++) {
    await limited.post('/auth/login').send({}).expect(400);
  }
  await limited.post('/auth/login').send({}).expect(429);
});

test('guided reading requires the reader first and saves only the approved entry', async t => {
  const auth = await account('guided@example.com');
  const oldKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (oldKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = oldKey;
  });
  const responses = [
    { job_id: 'test', status: 'completed' },
    { documents: ['b', 'a'].map(filename => ({ filename, pages: [{ blocks: [{ text: filename }] }] })) },
    { transcript: 'माझे मत' },
    { choices: [{ message: { content: 'What changed?' } }] },
    { audios: ['QQ=='] },
    { choices: [{ message: { content: 'My own idea.' } }] },
    {}, // Malformed extraction must leave the approved entry intact.
  ];
  const fetchMock = t.mock.method(global, 'fetch', async () => Response.json(responses.shift()));
  const scan = api.post('/reading/parse').set(auth).field('language','en');
  const jpg = Buffer.from([255,216,255,217]);
  for (let i=0;i<6;i++) scan.attach('file',jpg,'a.jpg');
  await scan.expect(400);
  await api.post('/reading/discuss').set(auth).send({passage:'A'}).expect(400);
  await api.post('/reading/speak').expect(401);
  assert.equal(fetchMock.mock.callCount(),0);
  const pages = await api.post('/reading/parse').set(auth).field('language','en')
    .attach('file',jpg,'a.jpg').attach('file',jpg,'b.jpg').expect(200);
  assert.equal(pages.body.text,'a\n\nb');
  const voice = await api.post('/reading/transcribe').set(auth).field('language','mr')
    .attach('file',Buffer.from('0000ftyp'),'clip.m4a').expect(200);
  const data = {language:'mr', passage:pages.body.text, interpretation:voice.body.text, questions:[]};
  const follow = await api.post('/reading/discuss').set(auth).send({...data,action:'ask'}).expect(200);
  await api.post('/reading/speak').set(auth).send({language:'hi',text:follow.body.text}).expect(200);
  const draft = await api.post('/reading/discuss').set(auth)
    .send({...data,questions:[follow.body.text],action:'polish'}).expect(200);
  const book = (await api.post('/books').set(auth).send({title:'Example',organization:'chapter'}).expect(201)).body;
  const path = '/books/'+book._id+'/items';
  assert.equal((await api.get(path).set(auth)).body.length,0);
  const item = {kind:'reflection', clientId:crypto.randomUUID(), chapter:'One', language:'mr',
    original:voice.body.text, passage:data.passage, approved:{language:'mr',note:draft.body.text}};
  await api.post(path).set(auth).send(item).expect(201);
  const [entry] = (await api.get(path+'?kind=reflection').set(auth).expect(200)).body;
  assert.equal(entry.chapter,'One');
  assert.equal(entry.approved.note,draft.body.text);
  assert.equal(entry.original,'माझे मत');
  for (let i=0;i<100 && fetchMock.mock.callCount()<7;i++) await new Promise(r=>setTimeout(r,10));
  assert.equal(fetchMock.mock.callCount(),7);
  assert.deepEqual(JSON.parse(JSON.parse(fetchMock.mock.calls[6].arguments[1].body).messages[1].content), {reflection:draft.body.text});
});

test('polish uses the conversational model and rejects truncated answers', async t => {
  const auth = await account('reasoning@example.com');
  const originalKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (originalKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = originalKey;
  });
  const provider = t.mock.method(global, 'fetch', async (_, options) => {
    const { model, messages } = JSON.parse(options.body);
    assert.equal(model, 'sarvam-105b-conversations');
    assert.deepEqual(messages.slice(1), [{role:'user',content:'My thought'}]);
    return Response.json({ choices: [{ finish_reason: 'length', message: { content: null } }] });
  });
  const data = { language: 'mr', passage: 'Small steps', interpretation: 'My thought', action: 'polish', questions: [] };
  const response = await api.post('/reading/discuss').set(auth).send(data).expect(502);
  assert.match(response.body.error, /did not finish/);
  assert.equal(provider.mock.callCount(), 1);
});

test('conversation streams multilingual turns in order and keeps assistant words out of polish', async t => {
  const auth = await account('conversation@example.com');
  const previous = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (previous === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = previous;
  });
  const history = [{ reader: 'My first idea', assistant: 'What about a different idea?' }];
  const calls = [];
  t.mock.method(global, 'fetch', async (_, options) => {
    const body = JSON.parse(options.body);
    calls.push(body);
    if (!body.stream) return Response.json({ choices: [{ message: { content: 'Edited note' } }] });
    if (body.messages.at(-1).content === 'Now I understand') {
      return new Response([' [[UNDER', 'STOOD]]', ' That makes sense.'].map(content =>
        'data: ' + JSON.stringify({choices:[{delta:{content},finish_reason:content.endsWith('.')?'stop':null}]}) + '\n'
      ).join(''));
    }
    const encoded = new TextEncoder().encode(
      'data: {"choices":[{"delta":{"content":"तुला "}}]}\r\n\r\n' +
      'data: {"choices":[{"delta":{"content":"काय वाटते?"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'
    );
    return new Response(new ReadableStream({start(controller) {
      for (const byte of encoded) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    }}));
  });
  const input = { language: 'mr', passage: 'An excerpt', interpretation: 'My reply', history };
  const chat = await api.post('/reading/discuss').set(auth).send({...input, action:'ask',stream:true}).expect(200);
  assert.deepEqual(chat.text.trim().split('\n').map(line=>JSON.parse(line)),[{delta:'तुला '},{delta:'काय वाटते?'},{done:true,understood:false}]);
  assert.deepEqual(calls[0].messages.slice(-3).map(m=>m.content),['My first idea','What about a different idea?','My reply']);
  await api.post('/reading/discuss').set(auth).send({...input,action:'polish'}).expect(200);
  assert.deepEqual(calls[1].messages.slice(1),[{role:'user',content:'My reply'}]);
  assert.doesNotMatch(calls[0].messages[0].content,/only source of evidence/);
  assert.equal(calls[0].temperature, 0.5);
  assert.equal(JSON.parse(calls[0].messages[1].content).passage,input.passage);
  const ongoing = {...input, action:'ask',voice:true,stream:true,history:Array(8).fill(history[0])};
  const later = await api.post('/reading/discuss').set(auth).send(ongoing).expect(200);
  assert.match(calls[2].messages[0].content,/based on understanding/);
  assert.match(later.text,/"understood":false/);
  const early = await api.post('/reading/discuss').set(auth)
    .send({...ongoing,history:[],interpretation:'Now I understand'}).expect(200);
  assert.doesNotMatch(early.text,/UNDER|STOOD/);
  assert.deepEqual(early.text.trim().split('\n').map(line=>JSON.parse(line)),[
    {delta:' That makes sense.'},{done:true,understood:true}
  ]);
});

test('all reading languages persist, only supported voices reach Bulbul with tuned pace', async t => {
  const { languages, speakers } = await import('../src/languages.js');
  const auth = await account('language@example.com');
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (prior === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prior;
  });
  const calls = [];
  t.mock.method(global, 'fetch', async (_, options) => {
    calls.push(JSON.parse(options.body));
    return Response.json({ audios: ['QQ=='] });
  });
  assert.equal(Object.keys(languages).length, 23);
  for (const language of Object.keys(languages)) {
    const { body } = await api.patch('/me').set(auth).send({language}).expect(200);
    assert.equal(body.language, language);
  }
  await api.patch('/me').set(auth).send({language:'xx'}).expect(400);
  const speak = data => api.post('/reading/speak').set(auth).send({text:'**A**   thought.', ...data});
  await speak({language:'ur'}).expect(400);
  await speak({language:'en', pace:2}).expect(400);
  for (const [language, speaker] of Object.entries(speakers)) {
    await speak({language}).expect(200);
    assert.equal(calls.at(-1).language_code,language+'-IN');
    assert.equal(calls.at(-1).speaker,speaker);
    assert.equal(calls.at(-1).temperature,0.35);
    assert.equal(calls.at(-1).text,'A thought.');
    assert.equal(calls.at(-1).pace,1.1);
  }
  await speak({language:'mr',pace:1.25}).expect(200);
  assert.equal(calls.at(-1).pace,1.25);
  assert.equal(calls.length,12);
});

test('Live ends on the first final transcript and Dictate drains multiple turns', {timeout:10000}, async t => {
  const { WebSocket, WebSocketServer } = await import('ws');
  const { once } = await import('node:events');
  const { attachLiveVoice } = await import('../src/live.js');
  const auth = await account('live@example.com',request(createApp()));
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  const upstream = new WebSocketServer({host:'127.0.0.1',port:0});
  await once(upstream,'listening');
  const server = createApp().listen(0,'127.0.0.1');
  await once(server,'listening');
  const calls = [];
  const stop = attachLiveVoice(server,{},language=>{
    calls.push(language);
    return new WebSocket('ws://127.0.0.1:'+upstream.address().port);
  });
  t.after(() => {
    stop();
    server.close();
    upstream.close();
    if (prior === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prior;
  });
  const open = (headers, lang='mr')=>new WebSocket('ws://127.0.0.1:'+server.address().port+'/reading/live/'+lang,{headers});
  await assert.rejects(once(open({}),'open'),/401/);
  await assert.rejects(once(open(auth,'xx'),'open'),/404/);
  assert.deepEqual(calls,[]);
  const socket = open(auth);
  const [provider] = await once(upstream,'connection');
  const events=[];
  socket.on('message', data=>events.push(JSON.parse(data)));
  const ready=once(socket,'message');
  provider.send(JSON.stringify({ event:'session.begin' }));
  await ready;
  await assert.rejects(once(open(auth),'open'),/409/);
  const sample = Buffer.alloc(3200,7);
  socket.send(sample);
  const [audio]=await once(provider,'message');
  assert.deepEqual(JSON.parse(audio),{event:'audio_input',audio:sample.toString('base64')});
  const end=once(socket,'close');
  provider.send(JSON.stringify({event:'vad.speech_start'}));
  provider.send(JSON.stringify({event:'transcript.partial',text:'माझे'}));
  provider.send(JSON.stringify({event:'transcript.final',text:'माझे मत'}));
  assert.equal((await end)[0],1000);
  assert.deepEqual(events,[{event:'ready'},{event:'speech'},{event:'partial',text:'माझे'},{event:'final',text:'माझे मत'}]);
  assert.deepEqual(calls,['mr']);

  const {body:{ticket}} = await request(server).post('/reading/dictate-ticket').set(auth).send({}).expect(200);
  const url = 'ws://127.0.0.1:'+server.address().port+'/reading/dictate/auto';
  const dictation = new WebSocket(url,ticket);
  const [dictate] = await once(upstream,'connection');
  const updates = [];
  dictation.on('message', data => updates.push(JSON.parse(data)));
  dictate.send(JSON.stringify({event:'session.begin'}));
  await once(dictation,'message');
  await assert.rejects(once(new WebSocket(url,ticket),'open'),/401/);
  dictation.send(sample);
  await once(dictate,'message');
  dictate.send(JSON.stringify({event:'transcript.final',utterance_idx:0,text:'पहिला'}));
  dictate.send(JSON.stringify({event:'dictation.final',utterance_idx:0,text:'पहिला.'}));
  dictate.send(JSON.stringify({event:'transcript.partial',utterance_idx:1,text:'दुसरा'}));
  dictation.send('end');
  const [stopFrame] = await once(dictate,'message');
  assert.deepEqual(JSON.parse(stopFrame),{event:'end'});
  const closed = once(dictation,'close');
  dictate.send(JSON.stringify({event:'dictation.final',utterance_idx:1,language_code:'mr-IN',text:'दुसरा.'}));
  dictate.send(JSON.stringify({event:'session.end'}));
  await closed;
  assert.deepEqual(updates.map(u=>u.event),['ready','partial','final','partial','final','done']);
  assert.equal(updates[4].index,1);
  assert.equal(updates[4].language,'mr');
  assert.deepEqual(calls,['mr','auto']);
  await assert.rejects(once(open(auth,'auto'),'open'),/404/);
  assert.equal(updates[4].text,'दुसरा.');

  const pending = await request(server).post('/reading/dictate-ticket').set(auth).expect(200);
  const old = open(auth);
  await once(upstream, 'connection');
  const disconnected = once(old, 'close');
  const login = await request(server).post('/auth/login').send({ email: 'live@example.com', password }).expect(200);
  await disconnected;
  await request(server).get('/me').set(auth).expect(401);
  await request(server).get('/me').set('Authorization', 'Bearer ' + login.body.token).expect(200);
  await assert.rejects(once(new WebSocket(url, pending.body.ticket), 'open'), /401/);

});

test('books support customizable covers, editing and rejecting invalid cover images', async () => {
  const fresh = request(createApp());
  const a = await account('covers-a@example.com', fresh);
  const b = await account('covers-b@example.com', fresh);
  const sampleImage = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const created = (await fresh.post('/books').set(a).send({
    title: 'Meditations',
    author: 'Marcus Aurelius',
    cover: { color: 'terracotta', pattern: 'frame', image: sampleImage },
  }).expect(201)).body;
  assert.equal(created.cover.color, 'terracotta');
  assert.equal(created.cover.pattern, 'frame');
  assert.equal(created.cover.image, sampleImage);
  // Ownership check on PATCH
  await fresh.patch('/books/' + created._id).set(b).send({ cover: { color: 'ink' } }).expect(404);
  // Reject invalid color and invalid image URI
  await fresh.patch('/books/' + created._id).set(a).send({ cover: { color: 'neon' } }).expect(400);
  await fresh.patch('/books/' + created._id).set(a).send({ cover: { image: 'https://evil.example/a.jpg' } }).expect(400);
  // Edit cover color & pattern while preserving image
  const updated = (await fresh.patch('/books/' + created._id).set(a).send({
    title: 'Meditations (Hays)',
    cover: { color: 'forest', pattern: 'diamond' },
  }).expect(200)).body;
  assert.equal(updated.title, 'Meditations (Hays)');
  assert.equal(updated.cover.color, 'forest');
  assert.equal(updated.cover.pattern, 'diamond');
  assert.equal(updated.cover.image, sampleImage);
  // Clear custom image cleanly
  const cleared = (await fresh.patch('/books/' + created._id).set(a).send({
    cover: { image: null },
  }).expect(200)).body;
  assert.equal(cleared.cover.image, undefined);
  assert.equal(cleared.cover.color, 'forest');
});

test('book suggestions use owner metadata, sarvam-105b search_books tool loop, deduplicate and verify URLs', async (t) => {
  const fresh = request(createApp());
  const a = await account('suggest-a@example.com', fresh);
  const b = await account('suggest-b@example.com', fresh);
  const prevKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (prevKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prevKey;
  });

  // Seed user A and user B libraries so we can prove strict isolation
  const bookA = (await fresh.post('/books').set(a).send({ title: 'Atomic Habits', author: 'James Clear' }).expect(201)).body;
  await fresh.post('/books/' + bookA._id + '/items').set(a).send({
    clientId: crypto.randomUUID(),
    kind: 'reflection',
    original: 'Small habits compound quietly.',
    language: 'en',
    approved: { language: 'en', note: 'Morning routines matter more than willpower.' },
  }).expect(201);
  await fresh.post('/books').set(b).send({ title: 'Private Secret Book', author: 'Other User' }).expect(201);

  // Invalid filter rejected
  await fresh.post('/reading/suggestions').set(a).send({ categories: ['InvalidGenre'] }).expect(400);

  const sarvamCalls = [];
  let searchCalls = 0;
  let forceNoTool = false;
  t.mock.method(global, 'fetch', async (url, options) => {
    if (String(url).startsWith('https://openlibrary.org/search.json')) {
      searchCalls++;
      return Response.json({
        docs: [
          {
            key: '/works/OL54785515W',
            title: 'Four Thousand Weeks',
            author_name: ['Oliver Burkeman'],
            first_publish_year: 2021,
            number_of_pages_median: 288,
            subject: ['Time management', 'Philosophy'],
          },
        ],
      });
    }
    assert.match(String(url), /\/v2\/chat\/completions$/);
    const body = JSON.parse(options.body);
    sarvamCalls.push(body);
    // Round 1: Sarvam requests search_books tool call
    if (!forceNoTool && sarvamCalls.length === 1) {
      return Response.json({
        choices: [{
          message: {
            role: 'assistant',
            content: '',
            tool_calls: [{
              id: 'call-1',
              type: 'function',
              function: { name: 'search_books', arguments: JSON.stringify({ query: 'intentional living philosophy' }) },
            }],
          },
        }],
      });
    }
    // Round 2 (or direct fallback): Sarvam returns curated JSON book cards
    return Response.json({
      choices: [{
        message: {
          role: 'assistant',
          content: '```json\n' + JSON.stringify({
            suggestions: [
              {
                title: 'Atomic Habits',
                author: 'James Clear',
                category: 'Self-growth',
                description: 'Duplicate should be filtered out.',
                reason: 'Already owned.',
              },
              {
                title: 'Make Time',
                author: 'Jake Knapp',
                category: 'Self-growth',
                description: 'Practical daily tactics to focus on what truly matters.',
                reason: 'Pairs with your note on morning routines.',
                pages: '~304',
                year: '2018',
                sourceUrl: 'javascript:alert(1)',
              },
              {
                title: 'Four Thousand Weeks',
                author: 'Oliver Burkeman',
                category: 'Philosophy',
                description: 'A witty look at time management for mortals.',
                reason: 'Deepens your reflection on intentional habits.',
                sourceUrl: 'https://unverified.example/fake',
              },
            ],
          }) + '\n```',
        },
      }],
    });
  });

  // 1. Primary path with live search_books function tool loop
  const res = (await fresh.post('/reading/suggestions').set(a).send({
    categories: ['Philosophy', 'Self-growth'],
    mood: 'Reflective',
    length: 'medium',
    query: 'Calm focus and daily rhythms',
    count: 4,
  }).expect(200)).body;

  assert.equal(res.webSearchUsed, true);
  assert.equal(searchCalls, 1);
  assert.deepEqual(res.basis, { bookCount: 1, insightCount: 1 });
  assert.equal(sarvamCalls[0].model, 'sarvam-105b');
  assert.equal(sarvamCalls[0].tools?.[0]?.type, 'function');
  assert.equal(sarvamCalls[0].tools?.[0]?.function?.name, 'search_books');
  assert.match(sarvamCalls[0].messages[1].content, /Morning routines matter/);
  assert.doesNotMatch(sarvamCalls[0].messages[1].content, /Private Secret Book/);
  // Duplicate Atomic Habits stripped, unsafe javascript: URL stripped, Open Library verified URL wins
  assert.deepEqual(res.suggestions.map((s) => s.title), ['Make Time', 'Four Thousand Weeks']);
  assert.equal(res.suggestions[0].sourceUrl, undefined);
  assert.equal(res.suggestions[1].sourceUrl, 'https://openlibrary.org/works/OL54785515W');
  assert.equal(res.suggestions[1].pages, '288');
  assert.equal(res.suggestions[1].year, '2021');
  assert.ok(res.suggestions[1].cover?.color);

  // 2. When model answers directly without calling search_books, webSearchUsed is honestly false
  forceNoTool = true;
  const direct = (await fresh.post('/reading/suggestions').set(a).send({
    categories: ['Philosophy'],
    excludeTitles: ['Make Time'],
  }).expect(200)).body;
  assert.equal(direct.webSearchUsed, false);
  assert.deepEqual(direct.suggestions.map((s) => s.title), ['Four Thousand Weeks']);
});

test('word lookup uses gemma4 + mayura/sarvam-translate with cache-first credit saving and flashcard library', async (t) => {
  const fresh = request(createApp());
  const a = await account('vocab-a@example.com', fresh);
  const b = await account('vocab-b@example.com', fresh);
  const prevKey = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (prevKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prevKey;
  });

  const apiCalls = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    apiCalls.push({ url: String(url), body });
    if (String(url).endsWith('/v2/chat/completions')) {
      assert.equal(body.model, 'gemma4');
      return Response.json({
        choices: [{
          message: {
            content: JSON.stringify({
              word: 'ephemeral',
              sourceLanguage: 'en',
              partOfSpeech: 'adjective',
              meaning: 'Lasting for a very short time.',
              example: 'The sunset was ephemeral.',
            }),
          },
        }],
      });
    }
    if (String(url).endsWith('/translate')) {
      return Response.json({
        translated_text: body.target_language_code === 'ur-IN' ? 'بہت کم وقت کے لیے۔' : 'बहुत कम समय के लिए।',
        source_language_code: 'en-IN',
      });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  // 1. First lookup (hi) hits gemma4 (1) + mayura:v1 (2)
  const first = (await fresh.post('/reading/words/lookup').set(a).send({
    word: 'Ephemeral',
    targetLanguage: 'hi',
  }).expect(200)).body;
  assert.equal(first.cached, false);
  assert.equal(first.translationModel, 'mayura:v1');
  assert.equal(first.meaning, 'बहुत कम समय के लिए।');
  assert.equal(first.baseMeaning, 'Lasting for a very short time.');
  assert.equal(apiCalls.filter((c) => c.url.endsWith('/chat/completions')).length, 1);
  assert.equal(apiCalls.filter((c) => c.url.endsWith('/translate')).length, 2);

  // 2. Second lookup (case/space insensitive, even by another user!) hits WordCache with ZERO API calls
  const countBefore = apiCalls.length;
  const cached = (await fresh.post('/reading/words/lookup').set(b).send({
    word: '  ephemeral  ',
    targetLanguage: 'hi',
  }).expect(200)).body;
  assert.equal(cached.cached, true);
  assert.equal(apiCalls.length, countBefore);

  // 3. Different target language (ur) reuses cached Gemma base meaning (NO new gemma4 call!) and selects sarvam-translate:v1
  const urRes = (await fresh.post('/reading/words/lookup').set(a).send({
    word: 'ephemeral',
    targetLanguage: 'ur',
  }).expect(200)).body;
  assert.equal(urRes.cached, false);
  assert.equal(urRes.translationModel, 'sarvam-translate:v1');
  assert.equal(apiCalls.filter((c) => c.url.endsWith('/chat/completions')).length, 1);
  assert.equal(apiCalls.at(-1).body.model, 'sarvam-translate:v1');

  // 4. Save to user A's Difficult Word Library (idempotent) & test isolation + flashcard rating + delete
  const saved = (await fresh.post('/words').set(a).send({
    word: first.word,
    sourceLanguage: first.sourceLanguage,
    targetLanguage: first.targetLanguage,
    partOfSpeech: first.partOfSpeech,
    baseMeaning: first.baseMeaning,
    baseExample: first.baseExample,
    meaning: first.meaning,
    example: first.example,
  }).expect(201)).body;
  const dup = (await fresh.post('/words').set(a).send({
    word: 'EPHEMERAL',
    targetLanguage: 'hi',
    baseMeaning: first.baseMeaning,
    meaning: first.meaning,
  }).expect(200)).body;
  assert.equal(dup._id, saved._id);

  assert.equal((await fresh.get('/words').set(b).expect(200)).body.length, 0);
  const searched = (await fresh.get('/words?q=ephem').set(a).expect(200)).body;
  assert.equal(searched.length, 1);

  const gotIt = (await fresh.patch('/words/' + saved._id).set(a).send({ rating: 'got_it' }).expect(200)).body;
  assert.equal(gotIt.stage, 1);
  const again = (await fresh.patch('/words/' + saved._id).set(a).send({ rating: 'again' }).expect(200)).body;
  assert.equal(again.stage, 0);

  await fresh.delete('/words/' + saved._id).set(b).expect(404);
  await fresh.delete('/words/' + saved._id).set(a).expect(204);
  assert.equal((await fresh.get('/words').set(a).expect(200)).body.length, 0);
});

test('CORS allows configured Amplify origins and local dev origins only', async () => {
  const prod = request(createApp({ production: true, corsOrigins: ['https://main.demo.amplifyapp.com'] }));
  const ok = await prod.options('/books')
    .set('X-Forwarded-Proto', 'https')
    .set('Origin', 'https://main.demo.amplifyapp.com')
    .expect(204);
  assert.equal(ok.headers['access-control-allow-origin'], 'https://main.demo.amplifyapp.com');

  await prod.options('/books')
    .set('X-Forwarded-Proto', 'https')
    .set('Origin', 'https://evil.example')
    .expect(403);

  const dev = request(createApp({ production: false }));
  const local = await dev.options('/books')
    .set('Origin', 'http://localhost:5173')
    .expect(204);
  assert.equal(local.headers['access-control-allow-origin'], 'http://localhost:5173');
});

test('Connections: private, asynchronous, retryable, validated and removed with sources', async (t) => {
  const api = request(createApp());
  const auth = await account('connect@example.com', api);
  const outsider = await account('outsider@example.com', api);
  const key = process.env.SARVAM_API_KEY,
    prism = process.env.CONNECTION_PRISM;
  process.env.SARVAM_API_KEY = 'mock';
  process.env.CONNECTION_PRISM = 'true';
  t.after(() => {
    for (const [name, value] of Object.entries({ SARVAM_API_KEY: key, CONNECTION_PRISM: prism }))
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  });
  let fail = true,
    accepted = true,
    decisions = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const body = JSON.parse(opts.body);
    if (body.model === 'embeddinggemma-2')
      return Response.json({ data: [{ embedding: Array(768).fill(0.04) }] });
    if (body.model === 'sarvam-prism') {
      decisions++;
      return Response.json({
        answers: Object.fromEntries(
          Object.keys(body.questions).map((k) => [k, { noul: accepted ? 0.9 : 0.1 }]),
        ),
      });
    }
    const input = JSON.parse(body.messages[1].content);
    const output = fail
      ? {}
      : input.reflection
        ? { text: input.reflection, concepts: ['trust'], keywords: ['pressure'] }
        : {
            links: [0, 0].map((index) => ({
              index,
              title: 'Trust under pressure',
              relation: 'shared',
              explanation: 'Both are about trusting yourself.',
            })),
          };
    return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] });
  });
  const makeBook = async (title) =>
    (await api.post('/books').set(auth).send({ title }).expect(201)).body._id;
  const a = await makeBook('Book A'),
    b = await makeBook('Book B');
  const save = async (book, original) => {
    const data = { original, kind: 'reflection', language: 'en', clientId: crypto.randomUUID() };
    const path = '/books/' + book + '/items';
    const item = (await api.post(path).set(auth).send(data).expect(201)).body;
    await api.post(path).set(auth).send(data).expect(200);
    return item;
  };
  async function read() {
    for (let i = 0; i < 150; i++) {
      const { body } = await api.get('/connections').set(auth).expect(200);
      if (!body.pending) return body;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw Error('processing timeout');
  }
  const first = await save(a, 'I trust my intuition.');
  assert.ok((await read()).retry);
  fail = false;
  await api.post('/connections/retry').set(auth).expect(204);
  assert.equal((await read()).retry, false);
  await save(a, 'I trust my judgement.');
  assert.equal((await read()).cards.length, 0);
  assert.equal(decisions, 0);
  const second = await save(b, 'I trust my convictions.');
  const result = await read();
  assert.equal(result.cards.length, 1);
  assert.equal(decisions, 1);
  const card = result.cards[0];
  assert.deepEqual(
    card.pair.map((p) => p.title),
    ['Book A', 'Book B'],
  );
  assert.equal(JSON.stringify(result).includes('embedding'), false);
  await api.get('/connections').expect(401);
  assert.deepEqual((await api.get('/connections').set(outsider)).body.cards, []);
  await api
    .delete('/connections/' + card._id)
    .set(outsider)
    .expect(404);
  await api
    .delete('/connections/' + card._id)
    .set(auth)
    .expect(204);
  assert.equal((await read()).cards.length, 0);
  const url = '/books/' + b + '/items/' + second._id;
  accepted = false;
  await api
    .put(url)
    .set(auth)
    .send({ version: 0, original: 'Something else', language: 'en' })
    .expect(200);
  assert.equal((await read()).cards.length, 0);
  assert.equal(decisions, 2);
  accepted = true;
  const third = await save(b, 'Another insight');
  assert.equal((await read()).cards.length, 1);
  await api
    .delete('/books/' + b + '/items/' + third._id)
    .set(auth)
    .expect(204);
  assert.equal((await read()).cards.length, 0);
  const reference = await Item.findById(first._id).select('+insight');
  assert.equal(reference.insight.embedding.length, 768);
  assert.equal(reference.original, 'I trust my intuition.');
  const aggregate = Item.aggregate.bind(Item);
  let vectorQuery,
    score = 0.49;
  t.mock.method(Item, 'aggregate', (pipeline) => {
    if (!pipeline[0].$vectorSearch) return aggregate(pipeline);
    vectorQuery = pipeline[0].$vectorSearch;
    return { option: async () => [{ ...reference.toObject(), score }] };
  });
  await save(b, 'A weak vector hit');
  assert.equal((await read()).cards.length, 0);
  score = 0.96;
  await save(b, 'Trust under pressure');
  assert.equal((await read()).cards.length, 1);
  assert.equal(vectorQuery.limit, 3);
  assert.ok(vectorQuery.filter.owner.equals(reference.owner));
  assert.equal(String(vectorQuery.filter.book.$ne), b);
  await api
    .delete('/books/' + a)
    .set(auth)
    .expect(204);
  assert.equal((await read()).cards.length, 0);

  const longNote = 'विचार'.repeat(2400);
  assert.equal(longNote.length, 12000);
  const path = '/books/' + b + '/items';
  const data = {
    original: longNote, kind: 'reflection', language: 'mr', clientId: crypto.randomUUID(),
    approved: { language: 'mr', note: longNote },
  };
  const saved = await api.post(path).set(auth).send(data).expect(201);
  const reopened = await api.get(path + '/' + saved.body._id).set(auth).expect(200);
  assert.equal(reopened.body.approved.note, longNote);
  await read();
});

test('browser voice notes preserve WAV audio and reject other containers', async (t) => {
  const auth = await account('browser-voice@example.com', request(createApp()));
  const key = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (key === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = key;
  });
  const voice = Buffer.from('RIFF0000WAVEfmt ');
  const provider = t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    const file = body.get('file');
    assert.equal(file.type, 'audio/wav');
    assert.equal(file.name, 'voice.wav');
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), voice);
    assert.equal(body.get('language_code'), 'hi-IN');
    return Response.json({ transcript: 'नमस्ते' });
  });
  const send = (bytes) => api.post('/reading/transcribe').set(auth)
    .field('language', 'hi').attach('file', bytes, 'voice.wav');
  await send(Buffer.from('RIFF0000WEBP')).expect(400);
  await send(voice).expect(200, { text: 'नमस्ते' });
  assert.equal(provider.mock.callCount(), 1);
});

test('production rejects other origins and throttles repeated reading requests across routes', async () => {
  const prod = request(createApp({ production: true }));
  const headers = { 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': '192.0.2.10' };
  await prod.get('/me').set(headers).set('Origin', 'https://unknown.example').expect(403);
  const auth = await account('review@example.com', request(createApp()));
  for (let i = 0; i < 24; i++) {
    const res = await prod.get('/reading/' + i).set(headers).set(auth);
    assert.notEqual(res.status, 429);
  }
  await prod.post('/reading/speak').set(headers).set(auth).expect(429);
  await prod.get('/me').set(headers).set(auth).expect(200);
});

test('review ledger persists and rejects concurrent overages before sending paid requests', async t => {
  const ledger = mongoose.connection.db.collection('creditBudgets');
  const id = { _id: 'sarvam-review' };
  const previous = await ledger.findOne(id);
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(async () => {
    await ledger.replaceOne(id, previous);
    if (prior === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prior;
  });
  const owner = new mongoose.Types.ObjectId();
  await reserve(2500, owner);
  await assert.rejects(reserve(1, owner), BudgetError);
  await ledger.updateOne(id, { $set: { usedPaise: 49990 } });
  await initializeBudget();
  const attempts = await Promise.allSettled(Array.from({ length: 10 }, () => reserve(5, new mongoose.Types.ObjectId())));
  assert.equal(attempts.filter(a => a.status === 'fulfilled').length, 2);
  assert.equal((await ledger.findOne(id)).usedPaise, 50000);
  const client = request(createApp());
  const auth = await account('budget@example.com', client);
  const provider = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected call'); });
  await client.post('/reading/speak').set(auth).send({ language: 'en', text: 'Hello' }).expect(402);
  assert.equal(provider.mock.callCount(), 0);
  await client.get('/books').set(auth).expect(200);
});

test('production charges only bounded browser PCM uploads and accepts the web WAV layout', async t => {
  const client = request(createApp({ production: true }));
  const auth = await account('pcm@example.com', request(createApp()));
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (prior === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prior;
  });
  const provider = t.mock.method(globalThis, 'fetch', () => Response.json({ transcript: 'ok' }));
  const send = bytes => client.post('/reading/transcribe').set(auth).set('X-Forwarded-Proto', 'https')
    .field('language', 'en').attach('file', bytes, 'voice.wav');
  function pcm(samples) {
    const bytes = Buffer.alloc(44 + samples * 2);
    bytes.write('RIFF');
    bytes.writeUInt32LE(bytes.length - 8, 4);
    bytes.write('WAVEfmt ', 8);
    bytes.writeUInt32LE(16, 16);
    bytes.writeUInt16LE(1, 20);
    bytes.writeUInt16LE(1, 22);
    bytes.writeUInt32LE(16000, 24);
    bytes.writeUInt32LE(32000, 28);
    bytes.writeUInt16LE(2, 32);
    bytes.writeUInt16LE(16, 34);
    bytes.write('data', 36);
    bytes.writeUInt32LE(bytes.length - 44, 40);
    return bytes;
  }
  await send(pcm(16000 * 61)).expect(400);
  await send(pcm(16000)).expect(200);
  assert.equal(provider.mock.callCount(), 1);
});

test('Recall creates private idea cards once, schedules each independently and backfills on demand', { timeout: 12000 }, async t => {
  const api = request(createApp());
  const auth = await account('ideas@example.com', api);
  const outsider = await account('other-ideas@example.com', api);
  const book = (await api.post('/books').set(auth).send({ title: 'Practice' }).expect(201)).body._id;
  const base = '/books/' + book;
  const path = base + '/recall';
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = 'mock';
  t.after(() => {
    if (prior === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prior;
  });
  const calls = [];
  let malformed = false;
  const inFlight = Promise.withResolvers();
  const finish = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const { model, messages, reasoning_effort } = JSON.parse(body);
    if (model === 'embeddinggemma-2') return Response.json({ data: [] });
    assert.equal(reasoning_effort, 'none');
    const { reflection } = JSON.parse(messages[1].content);
    calls.push({ model, messages, reflection });
    if (reflection === 'Outdated') {
      inFlight.resolve();
      await finish.promise;
    }
    const output = {
      text: reflection, concepts: ['trust'], keywords: ['pressure'],
      cards: malformed ? [{}] : [
        { question: 'When do I pause?', hint: 'Think about deadlines.', answer: reflection },
        { question: 'What do I trust?', hint: 'My own judgment.', answer: 'My instincts.' },
      ],
    };
    return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] });
  });
  const read = async () => {
    for (let i = 0; i < 100; i++) {
      const { body } = await api.get(path).set(auth).expect(200);
      if (!body.pending) return body;
      await new Promise(resolve => setTimeout(resolve, 15));
    }
    throw Error('Recall timeout');
  };
  const data = {
    kind: 'reflection', chapter: '5', original: 'Draft', language: 'en', clientId: crypto.randomUUID(),
    passage: 'PRIVATE PASSAGE', approved: { language: 'en', note: 'Under pressure, I trust my instincts.' },
  };
  const item = (await api.post(base + '/items').set(auth).send(data).expect(201)).body;
  await api.post(base + '/items').set(auth).send(data).expect(200);
  const deck = await read();
  assert.equal(deck.cards.length, 2);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].reflection, data.approved.note);
  assert.equal(calls[0].model, 'sarvam-105b');
  assert.ok(!JSON.stringify([calls, deck]).includes(data.passage));
  const [card] = deck.cards;
  assert.equal(card.itemId, item._id);
  assert.equal(card.chapter, '5');
  assert.equal(card.stage, 0);
  assert.equal(card.dueOn, null);
  const rate = (rating, headers = auth, today = '2028-02-28') =>
    api.patch(path + '/' + card._id).set(headers).send({ rating, today });
  await api.get(path).set(outsider).expect(404);
  await api.post(path + '/prepare').set(outsider).send({ retry: true }).expect(404);
  await rate('easy', outsider).expect(404);
  await rate('good', auth, '2028-02-30').expect(400);
  await rate('good').expect(200, { stage: 1, dueOn: '2028-02-29' });
  await rate('easy').expect(200, { stage: 3, dueOn: '2028-03-06' });
  await rate('again').expect(200, { stage: 0, dueOn: '2028-02-28' });
  assert.equal((await read()).cards[1].dueOn, null);
  const itemPath = base + '/items/' + item._id;
  malformed = true;
  await api.put(itemPath).set(auth).send({ version: 0, language: 'en', original: 'Revised idea' }).expect(200);
  await rate('easy').expect(404);
  assert.deepEqual(await read(), { cards: [], failed: 1, missing: 0, pending: 0 });
  const prepare = retry => api.post(path + '/prepare').set(auth).send({ retry }).expect(204);
  await prepare(false);
  assert.equal((await read()).failed, 1);
  malformed = false;
  await prepare(true);
  assert.equal((await read()).cards[0].answer, 'Revised idea');
  await Item.updateOne({ _id: item._id }, { $unset: { recallState: 1, recallCards: 1 } });
  assert.equal((await read()).missing, 1);
  await Promise.all([prepare(false), prepare(false)]);
  assert.equal((await read()).cards.length, 2);
  assert.equal(calls.length, 4);
  const edit = (version, original) => api.put(itemPath).set(auth)
    .send({ version, original, language: 'en' }).expect(200);
  await edit(1, 'Outdated');
  await inFlight.promise;
  await edit(2, 'Final idea');
  finish.resolve();
  assert.equal((await read()).cards[0].answer, 'Final idea');
  const ledger = mongoose.connection.db.collection('creditBudgets');
  const owner = (await api.get('/me').set(auth)).body._id;
  await ledger.updateOne({ _id: 'sarvam-review' }, { $set: { ['readers.' + owner]: 2500 } });
  const count = calls.length;
  await edit(3, 'Over budget');
  assert.deepEqual(await read(), { cards: [], failed: 1, missing: 0, pending: 0 });
  assert.equal(calls.length, count);
  await api.delete(itemPath).set(auth).expect(204);
  assert.equal((await read()).cards.length, 0);
});

test('profile, credential rotation, private progress, ideas and account removal', async () => {
  const client = request(createApp());
  const auth = await account('writer@example.com', client);
  const other = await account('another@example.com', client);
  const me = (await client.patch('/me').set(auth).send({ name: ' Ada ', weeklyGoal: 6 }).expect(200)).body;
  assert.equal(me.name, 'Ada');
  assert.equal(me.weeklyGoal, 6);
  await client.patch('/me').set(auth).send({ weeklyGoal: 8 }).expect(400);
  await client.patch('/me').set(auth).send({ email: 'someone@example.com' }).expect(400);
  const owner = me._id;
  const books = [];
  for (const title of ['A', 'B']) books.push((await client.post('/books').set(auth).send({ title })).body._id);
  const { Connection, Book, WordEntry } = await import('../src/models.js');
  const notes = await Item.insertMany(Array.from({ length: 101 }, (_, i) => ({
    kind: 'reflection', owner, book: books[i % 2], original: 'private original',
    clientId: crypto.randomUUID(), approved: { language: 'en', note: 'edited' },
    insight: { text: 'idea', embedding: [0.1] }, language: 'en',
  })));
  const link = { owner, books, left: notes[0]._id, right: notes[1]._id, relation: 'shared', title: 'shared', explanation: 'example' };
  await Connection.create([link, { ...link, right: notes[3]._id, dismissed: true }]);
  await WordEntry.create({ owner, word: 'hi', normalizedWord: 'hi', sourceLanguage: 'en', targetLanguage: 'en', baseMeaning: 'hello', meaning: 'hello' });
  const activity = (await client.get('/me/progress').set(auth).expect(200)).body;
  assert.equal(activity.dates.length, 101);
  assert.equal(activity.words, 1);
  assert.deepEqual((await client.get('/me/progress').set(other)).body, { dates: [], words: 0 });
  assert.deepEqual((await client.get('/me/ideas').set(other)).body, { nodes: [], edges: [], next: null });
  const first = (await client.get('/me/ideas').set(auth).expect(200)).body;
  assert.equal(first.nodes.length, 100);
  assert.equal(first.edges.length, 0);
  const last = (await client.get('/me/ideas?before=' + first.next).set(auth).expect(200)).body;
  assert.equal(last.edges.length, 1);
  assert.equal(last.nodes[0].insight, 'idea');
  assert.equal(last.nodes[0].excerpt, 'edited');
  assert.equal(last.nodes[0].original, undefined);
  assert.equal(last.next, null);
  const change = { action: 'password', current: password, password: password + ' new' };
  await client.post('/auth/account').set(auth).send({ ...change, current: 'wrong' }).expect(403);
  await client.post('/auth/account').set(auth).send({ ...change, password: 'short' }).expect(400);
  await client.post('/auth/account').set(auth).send(change).expect(204);
  await client.get('/me').set(auth).expect(401);
  const login = email => client.post('/auth/login').send({ email, password: change.password });
  await client.post('/auth/login').send({ email: me.email, password }).expect(401);
  const updated = { Authorization: 'Bearer ' + (await login(me.email).expect(200)).body.token };
  const email = { action: 'email', current: change.password, email: 'new@example.com' };
  await client.post('/auth/account').set(updated).send({ ...email, email: 'another@example.com' }).expect(409);
  await client.post('/auth/account').set(updated).send(email).expect(204);
  await client.get('/me').set(updated).expect(401);
  const final = { Authorization: 'Bearer ' + (await login(email.email).expect(200)).body.token };
  const remove = { current: change.password, action: 'delete' };
  await client.post('/auth/account').set(final).send(remove).expect(400);
  await client.post('/auth/account').set(final).send({ ...remove, confirm: true }).expect(204);
  await client.get('/me').set(final).expect(401);
  assert.equal(await Reader.exists({ _id: owner }), null);
  for (const model of [Item, Book, Session, Connection, WordEntry]) assert.equal(await model.countDocuments({ owner }), 0);
  await client.get('/me').set(other).expect(200);
});

test('judge login provides separate ready-to-use sample journals', async () => {
  const first = (await api.post('/auth/judge').send({}).expect(200)).body;
  const second = (await api.post('/auth/judge').send({}).expect(200)).body;
  const a = { Authorization: 'Bearer ' + first.token };
  const b = { Authorization: 'Bearer ' + second.token };
  const reader = (await api.get('/me').set(a).expect(200)).body;
  const books = (await api.get('/books').set(a).expect(200)).body;
  assert.equal(books.length, 2);
  assert.equal((await api.get('/books/' + reader.currentBook + '/recall').set(a).expect(200)).body.cards.length, 1);
  assert.equal((await api.get('/me/ideas').set(a).expect(200)).body.nodes.length, 2);
  assert.equal((await api.get('/connections').set(a).expect(200)).body.cards.length, 1);
  const entries = (await api.get('/books/' + reader.currentBook + '/items').set(a).expect(200)).body;
  assert.equal(entries.length, 1);
  await api.delete('/books/' + reader.currentBook).set(b).expect(404);
  await api.delete('/books/' + reader.currentBook).set(a).expect(204);
  assert.equal((await api.get('/books').set(b).expect(200)).body.length, 2);
});
