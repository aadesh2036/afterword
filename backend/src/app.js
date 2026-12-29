import { throttle, capacity } from './guards.js';
import { connectionRoutes, schedule } from './connections.js';
import { recallRoutes } from './recall.js';
import { languages } from './languages.js';
import { readingRoutes } from './reading.js';
import { wordLibraryRoutes } from './vocab.js';
import express from 'express';
import { BlockList } from 'node:net';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate, authRoutes } from './auth.js';
import { Book, Connection, Item, Reader, WordEntry, coverColors, coverPatterns, kinds } from './models.js';

const id = z.string().regex(/^[a-f\d]{24}$/i);
const text = max => z.string().trim().min(1).max(max);
const language = text(35).regex(/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i);
const coverImage = z.string().max(90000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/);
const coverInput = z.strictObject({
  color: z.enum(coverColors).optional(),
  pattern: z.enum(coverPatterns).optional(),
  image: coverImage.nullable().optional(),
});
const bookInput = z.strictObject({
  organization: z.enum(['date', 'chapter']).optional(),
  title: text(300),
  author: text(200).optional(),
  cover: coverInput.optional(),
});
const bookPatch = z.strictObject({
  organization: z.enum(['date', 'chapter']).optional(),
  title: text(300).optional(),
  author: text(200).nullable().optional(),
  cover: coverInput.optional(),
});
const content = z.strictObject({
  chapter: text(120).optional(), passage: text(20000).optional(),
  original: text(12000), language, page: text(40).optional(), word: text(150).optional(),
  approved: z.strictObject({
    language, explanation: text(4000).optional(), example: text(1000).optional(),
    translation: text(12000).optional(), note: text(12000).optional(),
    learning: text(2000).optional(), personalInsight: text(2000).optional(),
  }).optional(),
});
const createItem = content.extend({ kind: z.enum(kinds), clientId: z.uuid() });
const version = z.int().nonnegative();
const pagination = z.strictObject({ before: id.optional(), kind: z.enum(kinds).optional() });
const missing = res => res.status(404).json({ error: 'Not found' });

async function touchBook(owner, book, session) {
  const result = await Book.updateOne({ owner, _id: book }, { $inc: { revision: 1 } }, { session });
  return result.matchedCount === 1;
}

const privateNetworks = new BlockList();
privateNetworks.addSubnet('10.0.0.0', 8);
privateNetworks.addSubnet('172.16.0.0', 12);
privateNetworks.addSubnet('192.168.0.0', 16);

// Upgrades bypass Express, so apply the same transport policy to both protocols.
export function allowTransport(req, { production = false, allowLanHttp = false } = {}) {
  const address = req.socket.remoteAddress?.replace(/^::ffff:/, '');
  const local = address === '127.0.0.1' || address === '::1';
  if (req.socket.encrypted) return true;
  if (production) return local && req.headers['x-forwarded-proto'] === 'https';
  return local || (allowLanHttp && address && privateNetworks.check(address));
}

export function createApp({ production = false, allowLanHttp = false, corsOrigins } = {}) {
  const app = express();
  app.locals.production = production;
  app.disable('x-powered-by');
  if (production) app.set('trust proxy', 'loopback');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  if (production) {
    app.use(throttle(180), throttle(1200, () => 'server'));
  }
  const configuredOrigins = new Set(
    (corsOrigins ?? (process.env.CORS_ORIGINS || '').split(','))
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );
  const localDevOrigin = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const normalized = origin.replace(/\/+$/, '');
      const allowed = configuredOrigins.has(normalized) || (!production && localDevOrigin.test(normalized));
      if (allowed) {
        res.set('Access-Control-Allow-Origin', origin);
        res.set('Vary', 'Origin');
        res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Authorization,Content-Type');
        res.set('Access-Control-Max-Age', '86400');
      }
      if (!allowed && production) return res.sendStatus(403);
      if (req.method === 'OPTIONS') return res.sendStatus(allowed ? 204 : 403);
    }
    next();
  });
  app.use((req, res, next) => {
    if (req.path !== '/health' && !allowTransport(req, { production, allowLanHttp })) {
      return res.status(403).json({ error: 'HTTPS required' });
    }
    next();
  });
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  if (production) app.use(capacity(64));
  app.use(express.json({ limit: '128kb', inflate: false }));
  app.get('/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });
  app.use('/auth', authRoutes(production));
  app.use(authenticate);
  if (production) {
    const owner = req => String(req.owner);
    app.use(throttle(90, owner));
    const writes = throttle(40, owner);
    app.use((req, res, next) => req.method === 'GET' ? next() : writes(req, res, next));
    app.use('/reading', throttle(24, owner), capacity(8, 2));
    app.use('/reading/parse', throttle(4, owner), capacity(2, 1));
    app.use('/reading/suggestions', throttle(3, owner));
  }
  connectionRoutes(app);
  recallRoutes(app, schedule);
  app.use('/reading', readingRoutes());
  app.use('/words', wordLibraryRoutes());

  app.get('/me', async (req, res) => {
    res.json(await Reader.findById(req.owner).select('email name weeklyGoal language currentBook'));
  });

  app.patch('/me', async (req, res) => {
    const patch = z.strictObject({
      name: z.string().trim().max(60).optional(),
      weeklyGoal: z.int().min(1).max(7).optional(),
      language: z.enum(Object.keys(languages)).optional(), currentBook: id.nullable().optional(),
    }).parse(req.body);
    const reader = await mongoose.connection.transaction(async session => {
      if (patch.currentBook && !await touchBook(req.owner, patch.currentBook, session)) return null;
      return Reader.findByIdAndUpdate(req.owner, { $set: patch }, { session, returnDocument: 'after' })
        .select('email name weeklyGoal language currentBook');
    });
    return reader ? res.json(reader) : missing(res);
  });

  app.get('/me/progress', async ({ owner }, res) => {
    // Let the client group instants by its local calendar, including DST transitions.
    const [items, words] = await Promise.all([
      Item.find({ owner, kind: 'reflection' }).select('createdAt -_id').lean(),
      WordEntry.countDocuments({ owner }),
    ]);
    res.json({ dates: items.map(item => item.createdAt.getTime()), words });
  });

  app.get('/me/ideas', async ({ owner, query }, res) => {
    const { before } = z.strictObject({ before: id.optional() }).parse(query);
    const filter = { owner, kind: 'reflection' };
    if (before) filter._id = { $lt: before };
    // Return each edge once, on the page containing its left endpoint.
    const items = await Item.find(filter).sort({ _id: -1 }).limit(101)
      .select('book chapter createdAt insight.text approved.note original').lean();
    const nodes = items.slice(0, 100).map(item => ({
      id: item._id, book: item.book, chapter: item.chapter, createdAt: item.createdAt,
      insight: item.insight?.text,
      excerpt: (item.approved?.note || item.original).slice(0, 450),
    }));
    const edges = await Connection.find({
      owner, dismissed: false, left: { $in: nodes.map(node => node.id) },
    }).select('left right title relation explanation question -_id').lean();
    res.json({ nodes, edges, next: items.length > 100 ? nodes.at(-1).id : null });
  });

  app.post('/books', async (req, res) => {
    const data = bookInput.parse(req.body);
    if (data.cover?.image === null) delete data.cover.image;
    const book = await mongoose.connection.transaction(async session => {
      const created = new Book({ ...data, owner: req.owner });
      const reader = await Reader.updateOne({ _id: req.owner }, { currentBook: created._id }, { session });
      return reader.matchedCount ? created.save({ session }) : null;
    });
    return book ? res.status(201).json(book) : missing(res);
  });

  app.get('/books', async (req, res) => {
    const { before } = pagination.omit({ kind: true }).parse(req.query);
    const filter = { owner: req.owner };
    if (before) filter._id = { $lt: before };
    res.json(await Book.find(filter).sort({ _id: -1 }).limit(50));
  });

  app.param('book', (req, res, next, value) => {
    req.book = id.parse(value);
    next();
  });

  app.patch('/books/:book', async (req, res) => {
    const patch = bookPatch.parse(req.body);
    const { owner, book: bookId } = req;
    const existing = await Book.findOne({ owner, _id: bookId });
    if (!existing) return missing(res);
    if (patch.title !== undefined) existing.title = patch.title;
    if (patch.author !== undefined) existing.author = patch.author === null ? undefined : patch.author;
    if (patch.organization !== undefined) existing.organization = patch.organization;
    if (patch.cover) {
      const current = existing.cover ? existing.cover.toObject() : { color: 'sage', pattern: 'arc' };
      const next = {
        color: patch.cover.color ?? current.color ?? 'sage',
        pattern: patch.cover.pattern ?? current.pattern ?? 'arc',
        ...(patch.cover.image === null
          ? {}
          : patch.cover.image !== undefined
            ? { image: patch.cover.image }
            : current.image
              ? { image: current.image }
              : {}),
      };
      existing.cover = next;
    }
    res.json(await existing.save());
  });

  app.delete('/books/:book', async (req, res) => {
    const { owner, book } = req;
    const deleted = await mongoose.connection.transaction(async session => {
      const result = await Book.deleteOne({ owner, _id: book }, { session });
      if (!result.deletedCount) return false;
      await Item.deleteMany({ owner, book }, { session });
      await Connection.deleteMany({ owner, books: book }, { session });
      await Reader.updateOne({ _id: owner, currentBook: book }, { currentBook: null }, { session });
      return true;
    });
    return deleted ? res.sendStatus(204) : missing(res);
  });

  const path = '/books/:book/items';
  app.post(path, async (req, res) => {
    const data = createItem.parse(req.body);
    const { owner, book } = req;
    const result = await mongoose.connection.transaction(async session => {
      if (!await touchBook(owner, book, session)) return null;
      const existing = await Item.findOne({ owner, book, clientId: data.clientId }).session(session);
      if (existing) return { status: 200, item: existing };
      const item = await new Item({
        ...data, owner, book,
        recallState: data.kind === 'reflection' ? 'extracting' : undefined,
        discovery: data.kind === 'reflection' ? 'pending' : undefined,
      }).save({ session });
      return { status: 201, item };
    });
    if (result && data.kind === 'reflection') schedule(owner);
    return result ? res.status(result.status).json(result.item) : missing(res);
  });

  app.get(path, async (req, res) => {
    const { owner, book } = req;
    const { before, kind } = pagination.parse(req.query);
    if (!await Book.exists({ owner, _id: book })) return missing(res);
    const filter = { owner, book };
    if (kind) filter.kind = kind;
    if (before) filter._id = { $lt: before };
    res.json(await Item.find(filter).sort({ _id: -1 }).limit(50));
  });

  app.param('item', async (req, res, next, value) => {
    req.item = await Item.findOne({ owner: req.owner, book: req.book, _id: id.parse(value) });
    if (!req.item) return missing(res);
    next();
  });
  app.get(path + '/:item', (req, res) => res.json(req.item));
  app.put(path + '/:item', async (req, res) => {
    const { version: expected, ...data } = content.extend({ version }).parse(req.body);
    const item = req.item;
    if (item.__v !== expected) return res.sendStatus(409);
    for (const key of Object.keys(content.shape)) item.set(key, data[key]);
    item.set({ prompt: undefined, dueOn: null, stage: 0 });
    if (item.kind === 'reflection') {
      item.set({ discovery: 'pending', insight: undefined, started: undefined });
      item.set({ recallState: 'extracting', recallCards: undefined, recallStarted: undefined });
      item.markModified('recallCards');
      item.markModified('recallStarted');
      item.markModified('insight');
      item.markModified('started');
    }
    await mongoose.connection.transaction(async session => {
      await item.save({ session });
      await Connection.deleteMany(
        { owner: req.owner, $or: [{ left: item._id }, { right: item._id }] }, { session },
      );
    });
    if (item.kind === 'reflection') schedule(req.owner);
    res.json(item);
  });
  app.delete(path + '/:item', async (req, res) => {
    await mongoose.connection.transaction(async session => {
      await req.item.deleteOne({ session });
      await Connection.deleteMany({owner:req.owner,$or:[{left:req.item._id},{right:req.item._id}]},{session});
    });
    res.sendStatus(204);
  });

  app.use((req, res) => missing(res));
  app.use((error, req, res, next) => {
    if (error instanceof z.ZodError || error instanceof mongoose.Error.ValidationError ||
        error.type === 'entity.parse.failed' || error instanceof URIError) {
      return res.status(400).json({ error: 'Invalid request' });
    }
    if (error instanceof mongoose.Error.VersionError || error.code === 11000) return res.sendStatus(409);
    if (error.status === 413 || error.status === 415) return res.sendStatus(error.status);
    console.error('Request failed', error.name);
    res.sendStatus(500);
  });
  return app;
}
