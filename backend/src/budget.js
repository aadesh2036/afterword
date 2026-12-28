import { AsyncLocalStorage } from 'node:async_hooks';
import mongoose from 'mongoose';

export const billingOwner = new AsyncLocalStorage();
export class BudgetError extends Error {}

const ledger = () => mongoose.connection.db.collection('creditBudgets');
const id = 'sarvam-review';
const totalLimit = 50000;
const readerLimit = 2500;

export async function initializeBudget() {
  await ledger().updateOne({ _id: id }, {
    $setOnInsert: { usedPaise: 0, startedAt: new Date() },
  }, { upsert: true, writeConcern: { w: 'majority' } });
}

// One conditional write for both limits. Never refund an ambiguous provider outcome.
export async function reserve(paise, owner = billingOwner.getStore()) {
  if (!Number.isSafeInteger(paise) || paise <= 0 || !/^[a-f0-9]{24}$/.test(String(owner)))
    throw Error('Invalid credit reservation');
  const key = 'readers.' + owner;
  const result = await ledger().updateOne({
    _id: id,
    usedPaise: { $gte: 0, $lte: totalLimit - paise },
    $expr: { $lte: [{ $ifNull: ['$' + key, 0] }, readerLimit - paise] },
  }, { $inc: { usedPaise: paise, [key]: paise } }, { writeConcern: { w: 'majority' } });
  if (result.modifiedCount !== 1)
    throw new BudgetError('Review credits are limited. Continue with your own text.');
}

export function estimatePaise(path, body) {
  switch (path) {
    case '/v2/chat/completions': {
      // Reserve one input token per UTF-8 byte plus framing and the full output cap.
      const gemma = body.model === 'gemma4';
      const input = Buffer.byteLength(JSON.stringify(body)) + 1024;
      return Math.ceil((input * (gemma ? 35 : 10) + body.max_tokens * (gemma ? 90 : 25)) / 10000);
    }
    case '/translate': return Math.ceil(body.input.length / 5);
    case '/text-to-speech': return Math.max(1, Math.ceil(body.text.length / 5));
    case '/doc-ai/v1/job/parse': return 50 * body.getAll('file').length;
    case '/speech-to-text': return 50;
    case '/v2/embeddings': return 10;
    case '/v2/systemone': return 100;
    default: throw Error('Unpriced provider request');
  }
}

export async function paidFetch(path, options) {
  if (options.body) {
    const body = options.body instanceof FormData ? options.body : JSON.parse(options.body);
    await reserve(estimatePaise(path, body));
  } else if (!/^\/doc-ai\/v1\/job\/[^/]+\/(status|results)$/.test(path)) {
    throw Error('Unknown provider request');
  }
  return fetch('https://api.sarvam.ai' + path, { ...options, redirect: 'error' });
}
