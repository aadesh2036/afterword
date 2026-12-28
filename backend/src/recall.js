import { z } from 'zod';
import { Item, Book } from './models.js';
import { throttle } from './guards.js';

export const cardInstructions =
  'Include the required field "cards":[{"question":"...","answer":"...","hint":"..."}]. ' +
  'Choose the single most useful idea, then up to two more only if distinct and important. ' +
  'Use the language of the reflection throughout each card. Ask a short, concrete question ' +
  'about a decision, cause, contrast, or application. Make it understandable without any source text. ' +
  'Hint: use 2–7 words to point to a concrete object, moment or feeling from the reflection. ' +
  'Choose what came before the action. Never name the action or repeat the answer. ' +
  'For example, if a reader focuses by silencing a buzzing phone, a hint could be "The buzz on my desk". ' +
  'Answer: one concise sentence using only the reader’s claims. Keep stated doubts but never add ' +
  'qualifications, actions or details the reader did not express. ' +
  'Use natural sentence capitalization. Avoid quotes, generic prompts, trivia and invented examples. ' +
  'Keep question, hint and answer within 260, 180 and 500 characters respectively.';

const line = n => z.string().trim().min(1).max(n);
const cardsSchema = z.array(z.object({
  question: line(260), hint: line(180), answer: line(500),
})).min(1).max(3).refine(cards =>
  new Set(cards.map(c => c.question.toLowerCase())).size === cards.length &&
  cards.every(c => !c.hint.toLowerCase().includes(c.answer.toLowerCase())),
);

// Validate separately from the insight so a malformed deck cannot break Connections.
export function generatedCards(output) {
  const result = cardsSchema.safeParse(output.cards);
  return result.success
    ? { recallState: 'done', recallCards: result.data }
    : { recallState: 'failed' };
}

// Older journals and explicit retries need only cards. Claim once and fence writes
// against concurrent edits, deletion, and a stale job being retried.
export async function processRecall(owner, chat) {
  const item = await Item.findOneAndUpdate(
    { owner, kind: 'reflection', recallState: 'pending' },
    { recallState: 'processing', recallStarted: new Date() },
    { sort: { _id: -1 }, returnDocument: 'after', timestamps: false },
  ).select('original approved.note __v +recallStarted');
  if (!item) return false;
  let result;
  try {
    const output = await chat(
      'Return one JSON object. ' + cardInstructions,
      { reflection: item.approved?.note || item.original },
      z.object({ cards: z.unknown() }),
    );
    result = generatedCards(output);
  } catch {
    result = { recallState: 'failed' };
  }
  await Item.updateOne(
    { owner, _id: item._id, __v: item.__v, recallStarted: item.recallStarted, recallState: 'processing' },
    result, { timestamps: false },
  );
  return true;
}

const intervals = [0, 1, 3, 7, 14, 30, 60];
const review = z.strictObject({
  rating: z.enum(['again', 'good', 'easy']),
  today: z.iso.date().refine(day => day <= '9999-11-01'),
});
const staleBefore = () => new Date(Date.now() - 180000);

export function recallRoutes(app, schedule) {
  const path = '/books/:book/recall';
  app.use(path, async (req, res, next) => {
    if (!await Book.exists({ owner: req.owner, _id: req.book })) return res.sendStatus(404);
    next();
  });
  app.get(path, async ({ owner, book }, res) => {
    const items = await Item.find({ owner, book, kind: 'reflection' })
      .select('chapter createdAt +recallCards +recallState +recallStarted +started')
      .sort({ _id: -1 }).lean();
    const deck = { cards: [], pending: 0, failed: 0, missing: 0 };
    const cutoff = staleBefore();
    for (const item of items) {
      const { recallState, recallCards, createdAt, chapter, _id: itemId } = item;
      if (recallState === 'done') {
        for (const card of recallCards) deck.cards.push({ ...card, itemId, createdAt, chapter });
      } else if (!recallState) deck.missing++;
      else if (recallState === 'failed' ||
        (recallState === 'extracting' && item.started < cutoff) ||
        (recallState === 'processing' && item.recallStarted < cutoff)) deck.failed++;
      else deck.pending++;
    }
    if (deck.pending) schedule(owner);
    res.json(deck);
  });

  app.post(path + '/prepare', throttle(5, req => String(req.owner)), async ({ owner, book, body }, res) => {
    const { retry } = z.strictObject({ retry: z.boolean() }).parse(body);
    const states = [{ recallState: { $exists: false } }];
    if (retry) {
      const cutoff = staleBefore();
      states.push(
        { recallState: 'failed' },
        { recallState: 'processing', recallStarted: { $lt: cutoff } },
        { recallState: 'extracting', started: { $lt: cutoff } },
      );
    }
    await Item.updateMany(
      { owner, book, kind: 'reflection', $or: states },
      { recallState: 'pending' }, { timestamps: false },
    );
    schedule(owner);
    res.sendStatus(204);
  });

  app.patch(path + '/:cardId', async ({ owner, book, params, body }, res) => {
    const cardId = z.string().regex(/^[a-f0-9]{24}$/i).parse(params.cardId);
    const { rating, today } = review.parse(body);
    const filter = { owner, book, kind: 'reflection', recallState: 'done' };
    const item = await Item.findOne({ ...filter, 'recallCards._id': cardId }).select('_id +recallCards');
    if (!item) return res.sendStatus(404);
    const card = item.recallCards.id(cardId);
    const stage = rating === 'again' ? 0 : Math.min(6, card.stage + (rating === 'good' ? 1 : 2));
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() + intervals[stage]);
    const dueOn = day.toISOString().slice(0, 10);
    const result = await Item.updateOne({
      ...filter, _id: item._id,
      recallCards: { $elemMatch: { _id: cardId, stage: card.stage, dueOn: card.dueOn } },
    }, { $set: { 'recallCards.$.stage': stage, 'recallCards.$.dueOn': dueOn } }, { timestamps: false });
    if (!result.matchedCount) return res.sendStatus(409);
    res.json({ stage, dueOn });
  });
}
