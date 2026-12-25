import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Reader, Session } from './models.js';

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
  return Session.findOne({ digest: digest(token), expiresAt: { $gt: new Date() } });
}

export async function authenticate(req, res, next) {
  const session = await findSession(req.get('authorization'));
  if (!session) return unauthorized(res);
  req.owner = session.owner;
  req.sessionId = session.id;
  next();
}

export function authRoutes() {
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

  router.post('/register', limit, validate, perEmail, async (req, res) => {
    const { email, password } = req.body;
    const passwordHash = await argon2.hash(password, hashOptions);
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
    const valid = await argon2.verify(reader?.passwordHash ?? dummyHash, password);
    if (!valid || !reader) return res.status(401).json({ error: 'Invalid credentials' });
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    await Session.create({ owner: reader._id, digest: digest(token), expiresAt });
    res.json({ token, expiresAt });
  });

  router.post('/logout', authenticate, async (req, res) => {
    await Session.deleteOne({ _id: req.sessionId, owner: req.owner });
    res.sendStatus(204);
  });
  router.post('/logout-all', authenticate, async (req, res) => {
    await Session.deleteMany({ owner: req.owner });
    res.sendStatus(204);
  });
  return router;
}
