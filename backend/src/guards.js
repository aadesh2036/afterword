import { rateLimit } from 'express-rate-limit';

export function throttle(limit, keyGenerator, windowMs = 60000) {
  return rateLimit({
    limit, windowMs, keyGenerator,
    standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many requests. Please wait before trying again.' },
  });
}

// Bound memory-intensive requests on the single review server.
export function capacity(max, perReader = max) {
  const active = new Map();
  let total = 0;
  return (req, res, next) => {
    const key = String(req.owner);
    const count = active.get(key) || 0;
    if (total >= max || count >= perReader)
      return res.status(429).json({ error: 'Please wait for the current request to finish.' });
    total++;
    active.set(key, count + 1);
    res.once('close', () => {
      total--;
      const left = active.get(key) - 1;
      if (left) active.set(key, left);
      else active.delete(key);
    });
    next();
  };
}
