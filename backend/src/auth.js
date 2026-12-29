import mongoose from 'mongoose';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { billingOwner } from './budget.js';
import { EventEmitter } from 'node:events';
import { throttle } from './guards.js';
import argon2 from 'argon2';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Reader, Session, Item, Book, Connection, WordEntry } from './models.js';

export const sessionEvents = new EventEmitter();
let hashing = 0;
async function checkPasswordCapacity(res, operation) {
  if (hashing >= 2) {
    res.status(429).json({ error: 'Sign-in is busy. Please try again shortly.' });
    return;
  }
  hashing++;
  try {
    return await operation();
  } finally {
    hashing--;
  }
}

const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(15).max(256),
});
const hashOptions = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 };
const dummyHash = await argon2.hash(randomBytes(32), hashOptions);
const digest = token => createHash('sha256').update(token).digest('hex');
const unauthorized = res => res.status(401).json({ error: 'Authentication required' });

export async function findSession(authorization) {
  const token = /^Bearer ([\w-]{43})$/i.exec(authorization ?? '')?.[1];
  if (!token) return null;
  return currentSession(digest(token));
}

// Each reader owns exactly one session slot. Legacy random-id sessions are invalid.
export function currentSession(hash) {
  return Session.findOne({ digest: hash, expiresAt: { $gt: new Date() },
    $expr: { $eq: ['$_id', '$owner'] } }).select('+digest');
}

export async function authenticate(req, res, next) {
  const session = await findSession(req.get('authorization'));
  if (!session) return unauthorized(res);
  req.owner = session.owner;
  req.sessionDigest = session.digest;
  billingOwner.run(session.owner, next);
}

export function authRoutes(production) {
  const router = Router();
  const limit = rateLimit({ windowMs: 900000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
  const perEmail = rateLimit({
    windowMs: 900000, limit: 10, keyGenerator: req => digest(req.body.email),
    standardHeaders: 'draft-8', legacyHeaders: false,
  });
  function validate(req, res, next) {
    req.body = credentials.parse(req.body);
    next();
  }

  // Give each reviewer an isolated sample journal and the usual authenticated session.
  router.post('/judge', throttle(5, undefined, 3600000), throttle(40, () => 'judge', 3600000), async (req, res) => {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    await mongoose.connection.transaction(async session => {
      const reader = new Reader({
        email: `judge-${randomUUID()}@afterword.invalid`,
        name: 'Judge demo',
        passwordHash: dummyHash,
      });
      const owner = reader._id;
      const first = new Book({ owner, title: 'The Art of Paying Attention', organization: 'chapter', cover: { color: 'sage', pattern: 'arc' } });
      const second = new Book({ owner, title: 'Small Steps, Lasting Change', organization: 'date', cover: { color: 'terracotta', pattern: 'frame' } });
      reader.currentBook = first._id;
      await reader.save({ session });
      await first.save({ session });
      await second.save({ session });
      const samples = [
        { book: first._id, chapter: '1. Notice the ordinary', original: 'I want to slow down and notice small details. Giving one thing my full attention helps me remember it.', question: 'How can I remember more of what I read?', hint: 'Think about attention.', answer: 'Slow down and focus on one detail at a time.' },
        { book: second._id, original: 'A small practice repeated daily feels easier than a sudden overhaul. I can start with one page each evening.', question: 'What makes a reading habit sustainable?', hint: 'Start small.', answer: 'Choose a small action and repeat it consistently.' },
      ];
      const items = [];
      for (const sample of samples) {
        const { question, hint, answer, ...content } = sample;
        items.push(await new Item({
          ...content, owner, kind: 'reflection', clientId: randomUUID(), language: 'en',
          approved: { language: 'en', note: content.original },
          discovery: 'done', insight: { text: content.original, concepts: ['reading', 'attention'], keywords: ['practice'] },
          recallState: 'done', recallCards: [{ question, hint, answer }],
          createdAt: new Date(Date.now() - items.length * 86400000),
        }).save({ session }));
      }
      await new Connection({
        owner, left: items[0]._id, right: items[1]._id, books: [first._id, second._id],
        title: 'Make attention a daily habit', relation: 'complement',
        explanation: 'A little focused reading each day combines deliberate attention with a sustainable routine.',
        question: 'What small reading ritual could help you notice more?',
      }).save({ session });
      await new Session({ _id: owner, owner, digest: digest(token), expiresAt }).save({ session });
    });
    res.json({ token, expiresAt });
  });

  router.post('/register', limit, ...(production ? [throttle(5, undefined, 3600000)] : []), validate, perEmail, async (req, res) => {
    const { email, password } = req.body;
    const passwordHash = await checkPasswordCapacity(res, () => argon2.hash(password, hashOptions));
    if (!passwordHash) return;
    try {
      await Reader.create({ email, passwordHash });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    // Same response for an existing address.
    res.sendStatus(204);
  });

  router.post('/login', limit, validate, perEmail, async (req, res) => {
    const { email, password } = req.body;
    const reader = await Reader.findOne({ email }).select('+passwordHash');
    const valid = await checkPasswordCapacity(res, () => argon2.verify(reader?.passwordHash ?? dummyHash, password));
    if (valid === undefined) return;
    if (!valid || !reader) return res.status(401).json({ error: 'Invalid credentials' });
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    const issued = await mongoose.connection.transaction(async session => {
      // Do not issue a session if credentials changed during Argon2 verification.
      const result = await Reader.updateOne(
        { _id: reader._id, email, passwordHash: reader.passwordHash },
        { $inc: { __v: 1 } }, { session },
      );
      if (!result.matchedCount) return false;
      await Session.updateOne({ _id: reader._id }, {
        $setOnInsert: { owner: reader._id }, $set: { digest: digest(token), expiresAt },
      }, { upsert: true, session });
      return true;
    });
    if (!issued) return unauthorized(res);
    sessionEvents.emit('rotate', String(reader._id), digest(token));
    res.json({ token, expiresAt });
  });

  const sensitive = rateLimit({
    windowMs: 900000, limit: 10, keyGenerator: req => String(req.owner),
    standardHeaders: 'draft-8', legacyHeaders: false,
  });
  router.post('/account', authenticate, sensitive, async (req, res) => {
    const { owner } = req;
    const current = z.string().min(1).max(256);
    const change = z.discriminatedUnion('action', [
      z.strictObject({ action: z.literal('email'), current, email: credentials.shape.email }),
      z.strictObject({ action: z.literal('password'), current, password: credentials.shape.password }),
      z.strictObject({ action: z.literal('delete'), current, confirm: z.literal(true) }),
    ]).parse(req.body);
    const reader = await Reader.findById(owner).select('+passwordHash');
    if (!reader) return unauthorized(res);
    const verified = await checkPasswordCapacity(res, async () => {
      if (!await argon2.verify(reader.passwordHash, change.current)) return false;
      return change.action === 'password' ? argon2.hash(change.password, hashOptions) : true;
    });
    if (verified === undefined) return;
    if (!verified) return res.status(403).json({ error: 'Incorrect current password' });
    const changed = await mongoose.connection.transaction(async session => {
      const revoked = await Session.deleteOne({
        owner, digest: req.sessionDigest, expiresAt: { $gt: new Date() },
      }, { session });
      if (!revoked.deletedCount) return false;
      if (change.action === 'delete') {
        await Reader.deleteOne({ _id: owner }, { session });
        for (const model of [Book, Item, WordEntry, Connection, Session]) {
          await model.deleteMany({ owner }, { session });
        }
      } else {
        const patch = change.action === 'email' ? { email: change.email } : { passwordHash: verified };
        await Reader.updateOne({ _id: owner }, { $set: patch }, { session });
      }
      return true;
    });
    if (!changed) return unauthorized(res);
    sessionEvents.emit('rotate', String(owner), null);
    res.sendStatus(204);
  });

  async function revoke(req) {
    const result = await Session.deleteOne({ digest: req.sessionDigest, owner: req.owner });
    if (result.deletedCount) sessionEvents.emit('rotate', String(req.owner), null);
  }
  router.post('/logout', authenticate, async (req, res) => {
    await revoke(req);
    res.sendStatus(204);
  });
  router.post('/logout-all', authenticate, async (req, res) => {
    await revoke(req);
    res.sendStatus(204);
  });
  return router;
}
