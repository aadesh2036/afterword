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
});
after(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

async function account(email) {
  const credentials = { email, password };
  await api.post('/auth/register').send(credentials).expect(204);
  const { body } = await api.post('/auth/login').send(credentials).expect(200);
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
  const production = request(createApp({ production: true }));
  await production.get('/me').expect(403);
  await production.get('/me').set('X-Forwarded-Proto', 'https').expect(401);
  await production.get('/health').expect(200);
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
  assert.equal(fetchMock.mock.callCount(),6);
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
  assert.deepEqual(chat.text.trim().split('\n').map(line=>JSON.parse(line)),[{delta:'तुला '},{delta:'काय वाटते?'},{done:true}]);
  assert.deepEqual(calls[0].messages.slice(-3).map(m=>m.content),['My first idea','What about a different idea?','My reply']);
  await api.post('/reading/discuss').set(auth).send({...input,action:'polish'}).expect(200);
  assert.deepEqual(calls[1].messages.slice(1),[{role:'user',content:'My reply'}]);
});
