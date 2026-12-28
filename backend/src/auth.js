import { createHash, randomBytes } from 'node:crypto';
import { billingOwner } from './budget.js';
import { EventEmitter } from 'node:events';
import { throttle } from './guards.js';
import argon2 from 'argon2';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Reader, Session } from './models.js';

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
    await Session.updateOne({ _id: reader._id }, {
      $setOnInsert: { owner: reader._id }, $set: { digest: digest(token), expiresAt },
    }, { upsert: true });
    sessionEvents.emit('rotate', String(reader._id), digest(token));
    res.json({ token, expiresAt });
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
