import mongoose from 'mongoose';
import { paidFetch } from './budget.js';
import { Router } from 'express';
import { z } from 'zod';
import { Book, Reader, WordCache, WordEntry } from './models.js';
import { languages, speakers } from './languages.js';

const MAYURA_LANGS = new Set(Object.keys(speakers)); // 11 conversational languages supported by mayura:v1
const idSchema = z.string().regex(/^[a-f\d]{24}$/i);
const langSchema = z.enum(Object.keys(languages));

export function normalizeWord(raw) {
  return String(raw ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function providerError(message) {
  const err = new Error(message);
  err.isProviderError = true;
  return err;
}

function extractJson(text) {
  if (!text || typeof text !== 'string') return null;
  let cleaned = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(cleaned);
  if (fenced) cleaned = fenced[1].trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function defineWithGemma(word, signal) {
  const response = await paidFetch('/v2/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'api-subscription-key': process.env.SARVAM_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gemma4',
      temperature: 0.2,
      max_tokens: 320,
      messages: [
        {
          role: 'system',
          content:
            'You are a concise multilingual dictionary. The user sends a single word or short phrase in any language (including Indian languages). Return ONLY valid JSON with no extra text:\n' +
            '{"word":"exact word","sourceLanguage":"2-letter code like en/hi/mr/ta","partOfSpeech":"noun/verb/adjective/etc","meaning":"clear plain English meaning in under 25 words","example":"one simple natural English sentence using or illustrating the word"}',
        },
        { role: 'user', content: word },
      ],
    }),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw providerError('Sarvam authorization failed. Check the API key and model access.');
    }
    if (response.status === 402) throw providerError('Sarvam credits are insufficient.');
    if (response.status === 429) throw providerError('Sarvam rate limit reached. Wait before retrying.');
    throw providerError(`Dictionary lookup failed (HTTP ${response.status}).`);
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  const parsed = extractJson(content);
  if (!parsed?.meaning || typeof parsed.meaning !== 'string') {
    throw providerError('Could not read a clear meaning for that word. Try again.');
  }
  return {
    word: String(parsed.word || word).trim().slice(0, 120),
    sourceLanguage: String(parsed.sourceLanguage || 'en').trim().slice(0, 35) || 'en',
    partOfSpeech: parsed.partOfSpeech ? String(parsed.partOfSpeech).trim().slice(0, 60) : undefined,
    baseMeaning: parsed.meaning.trim().slice(0, 600),
    baseExample: parsed.example ? String(parsed.example).trim().slice(0, 600) : undefined,
  };
}

async function translateWithSarvam(text, targetLang, signal) {
  if (!text || targetLang === 'en') {
    return { translated: text, model: 'none' };
  }
  const model = MAYURA_LANGS.has(targetLang) ? 'mayura:v1' : 'sarvam-translate:v1';
  const maxLen = model === 'mayura:v1' ? 1000 : 2000;
  const payload = {
    input: String(text).slice(0, maxLen),
    source_language_code: 'en-IN',
    target_language_code: `${targetLang}-IN`,
    model,
    enable_preprocessing: true,
  };
  const response = await paidFetch('/translate', {
    method: 'POST',
    signal,
    headers: {
      'api-subscription-key': process.env.SARVAM_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    if (response.status === 402) throw providerError('Sarvam credits are insufficient.');
    if (response.status === 429) throw providerError('Sarvam rate limit reached. Wait before retrying.');
    throw providerError(`Translation failed (HTTP ${response.status}).`);
  }
  const data = await response.json();
  const translated = data?.translated_text?.trim();
  if (!translated) throw providerError('Translation returned empty text.');
  return { translated, model };
}

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const lookupSchema = z.strictObject({
  word: z.string().trim().min(1).max(120),
  targetLanguage: langSchema.default('en'),
});

export async function lookupWord(req, signal) {
  const { word, targetLanguage } = lookupSchema.parse(req.body ?? {});
  const key = normalizeWord(word);
  if (!key) throw providerError('Enter a word to look up.');

  // 1. Check shared cache first to save Sarvam credits!
  const cachedDoc = await WordCache.findOneAndUpdate(
    { normalizedWord: key, targetLanguage },
    { $inc: { hits: 1 } },
    { returnDocument: 'after' },
  );
  if (cachedDoc) {
    const saved = await WordEntry.findOne({ owner: req.owner, normalizedWord: key, targetLanguage }).select('_id');
    return {
      word: cachedDoc.word,
      normalizedWord: key,
      sourceLanguage: cachedDoc.sourceLanguage,
      targetLanguage: cachedDoc.targetLanguage,
      partOfSpeech: cachedDoc.partOfSpeech,
      baseMeaning: cachedDoc.baseMeaning,
      baseExample: cachedDoc.baseExample,
      meaning: cachedDoc.meaning,
      example: cachedDoc.example,
      translationModel: cachedDoc.translationModel,
      cached: true,
      savedId: saved ? String(saved._id) : null,
    };
  }

  // 2. Also reuse an already-saved WordEntry from the user's own library if present
  const existingEntry = await WordEntry.findOne({ owner: req.owner, normalizedWord: key, targetLanguage });
  if (existingEntry) {
    return {
      word: existingEntry.word,
      normalizedWord: key,
      sourceLanguage: existingEntry.sourceLanguage,
      targetLanguage: existingEntry.targetLanguage,
      partOfSpeech: existingEntry.partOfSpeech,
      baseMeaning: existingEntry.baseMeaning,
      baseExample: existingEntry.baseExample,
      meaning: existingEntry.meaning,
      example: existingEntry.example,
      translationModel: MAYURA_LANGS.has(targetLanguage) ? 'mayura:v1' : 'sarvam-translate:v1',
      cached: true,
      savedId: String(existingEntry._id),
    };
  }

  // 3. Reuse base English Gemma meaning if the word was already cached in ANY other language (saves Gemma call!).
  const anyCached = await WordCache.findOne({ normalizedWord: key }).select(
    'word sourceLanguage partOfSpeech baseMeaning baseExample',
  );
  const base = anyCached
    ? {
        word: anyCached.word,
        sourceLanguage: anyCached.sourceLanguage,
        partOfSpeech: anyCached.partOfSpeech,
        baseMeaning: anyCached.baseMeaning,
        baseExample: anyCached.baseExample,
      }
    : await defineWithGemma(word, signal);

  // 4. Translate meaning (and example) into targetLanguage via Mayura / Sarvam Translate.
  let meaning = base.baseMeaning;
  let example = base.baseExample;
  let translationModel = 'none';

  if (targetLanguage !== 'en') {
    const [meaningTr, exampleTr] = await Promise.all([
      translateWithSarvam(base.baseMeaning, targetLanguage, signal),
      base.baseExample
        ? translateWithSarvam(base.baseExample, targetLanguage, signal).catch(() => ({
            translated: base.baseExample,
            model: 'none',
          }))
        : Promise.resolve({ translated: undefined, model: 'none' }),
    ]);
    meaning = meaningTr.translated;
    example = exampleTr.translated;
    translationModel = meaningTr.model;
  }

  // Persist into shared WordCache (ignore duplicate race if concurrent lookup wrote first).
  try {
    await new WordCache({
      normalizedWord: key,
      targetLanguage,
      word: base.word,
      sourceLanguage: base.sourceLanguage,
      partOfSpeech: base.partOfSpeech,
      baseMeaning: base.baseMeaning,
      baseExample: base.baseExample,
      meaning,
      example,
      translationModel,
    }).save();
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  const saved = await WordEntry.findOne({ owner: req.owner, normalizedWord: key, targetLanguage }).select('_id');
  return {
    word: base.word,
    normalizedWord: key,
    sourceLanguage: base.sourceLanguage,
    targetLanguage,
    partOfSpeech: base.partOfSpeech,
    baseMeaning: base.baseMeaning,
    baseExample: base.baseExample,
    meaning,
    example,
    translationModel,
    cached: false,
    savedId: saved ? String(saved._id) : null,
  };
}

const saveWordSchema = z.strictObject({
  word: z.string().trim().min(1).max(120),
  sourceLanguage: z.string().trim().min(1).max(35).default('en'),
  targetLanguage: langSchema,
  partOfSpeech: z.string().trim().max(60).optional(),
  baseMeaning: z.string().trim().min(1).max(600),
  baseExample: z.string().trim().max(600).optional(),
  meaning: z.string().trim().min(1).max(1000),
  example: z.string().trim().max(1000).optional(),
  bookId: idSchema.nullable().optional(),
});

const reviewWordSchema = z.strictObject({
  rating: z.enum(['again', 'got_it']),
});

export function wordLibraryRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = z
      .strictObject({
        q: z.string().trim().max(120).optional(),
        targetLanguage: langSchema.optional(),
        bookId: idSchema.optional(),
      })
      .parse(req.query);

    const filter = { owner: req.owner };
    if (query.targetLanguage) filter.targetLanguage = query.targetLanguage;
    if (query.bookId) filter.book = query.bookId;
    if (query.q) {
      const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { word: { $regex: escaped, $options: 'i' } },
        { meaning: { $regex: escaped, $options: 'i' } },
        { baseMeaning: { $regex: escaped, $options: 'i' } },
      ];
    }
    res.json(await WordEntry.find(filter).sort({ _id: -1 }).limit(200));
  });

  router.post('/', async (req, res) => {
    const input = saveWordSchema.parse(req.body ?? {});
    const key = normalizeWord(input.word);
    if (!key) return res.status(400).json({ error: 'Invalid word' });

    if (input.bookId) {
      const exists = await Book.exists({ owner: req.owner, _id: input.bookId });
      if (!exists) return res.status(404).json({ error: 'Book not found' });
    }

    const existing = await WordEntry.findOne({
      owner: req.owner,
      normalizedWord: key,
      targetLanguage: input.targetLanguage,
    });
    if (existing) return res.status(200).json(existing);

    const created = await new WordEntry({
      owner: req.owner,
      book: input.bookId ?? null,
      normalizedWord: key,
      word: input.word,
      sourceLanguage: input.sourceLanguage,
      targetLanguage: input.targetLanguage,
      partOfSpeech: input.partOfSpeech || undefined,
      baseMeaning: input.baseMeaning,
      baseExample: input.baseExample || undefined,
      meaning: input.meaning,
      example: input.example || undefined,
      stage: 0,
      dueOn: addDaysIso(0),
    });
    // Serialize new private records against a concurrent account deletion.
    const saved = await mongoose.connection.transaction(async session => {
      const result = await Reader.updateOne({ _id: req.owner }, { $inc: { __v: 1 } }, { session });
      return result.matchedCount ? created.save({ session }) : null;
    });
    if (!saved) return res.sendStatus(401);
    res.status(201).json(saved);
  });

  router.patch('/:word', async (req, res) => {
    const wordId = idSchema.parse(req.params.word);
    const { rating } = reviewWordSchema.parse(req.body ?? {});
    const doc = await WordEntry.findOne({ owner: req.owner, _id: wordId });
    if (!doc) return res.status(404).json({ error: 'Not found' });

    if (rating === 'again') {
      doc.stage = 0;
      doc.dueOn = addDaysIso(1);
    } else {
      const nextStage = Math.min(3, (doc.stage ?? 0) + 1);
      doc.stage = nextStage;
      const spacing = nextStage === 1 ? 3 : nextStage === 2 ? 7 : 14;
      doc.dueOn = addDaysIso(spacing);
    }
    doc.lastReviewedAt = new Date();
    res.json(await doc.save());
  });

  router.delete('/:word', async (req, res) => {
    const wordId = idSchema.parse(req.params.word);
    const result = await WordEntry.deleteOne({ owner: req.owner, _id: wordId });
    if (!result.deletedCount) return res.status(404).json({ error: 'Not found' });
    res.sendStatus(204);
  });

  return router;
}
