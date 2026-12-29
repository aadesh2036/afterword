import { languages } from './languages.js';
import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const options = { timestamps: true, strict: 'throw', optimisticConcurrency: true };
const owner = { type: Schema.Types.ObjectId, ref: 'Reader', required: true, immutable: true };
const text = (maxlength, required = false) => ({ type: String, trim: true, maxlength, required });

const reader = new Schema({
  email: { ...text(254, true), lowercase: true, unique: true },
  name: text(60),
  weeklyGoal: { type: Number, min: 1, max: 7, default: 4 },
  passwordHash: { type: String, required: true, select: false },
  language: { type: String, enum: Object.keys(languages), default: 'en' },
  currentBook: { type: Schema.Types.ObjectId, ref: 'Book', default: null },
}, options);

const session = new Schema({
  owner,
  digest: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true, expires: 0 },
}, options);
session.index({ owner: 1 });

export const coverColors = ['sage', 'forest', 'terracotta', 'ochre', 'slate', 'plum', 'olive', 'ink'];
export const coverPatterns = ['arc', 'stripe', 'frame', 'diamond', 'waves', 'plain'];
const coverSchema = new Schema({
  color: { type: String, enum: coverColors, default: 'sage' },
  pattern: { type: String, enum: coverPatterns, default: 'arc' },
  image: { type: String, maxlength: 90000 },
}, { _id: false, strict: 'throw' });

const book = new Schema({
  owner,
  organization: { type: String, enum: ['date', 'chapter'], default: 'date' },
  title: text(300, true),
  author: text(200),
  cover: coverSchema,
  // Concurrent child creation and book deletion must contend on the parent.
  revision: { type: Number, default: 0, select: false },
}, options);
book.index({ owner: 1, _id: -1 });

export const kinds = ['quote', 'vocabulary', 'insight', 'reflection'];
const insight = new Schema({
  text: text(450, true),
  concepts: [String],
  keywords: [String],
  embedding: { type: [Number], default: undefined },
  createdAt: { type: Date, default: Date.now },
}, { _id: false, strict: 'throw' });

const recallCard = new Schema({
  question: text(260, true),
  hint: text(180, true),
  answer: text(500, true),
  stage: { type: Number, min: 0, max: 6, default: 0 },
  dueOn: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
}, { strict: 'throw' });

const item = new Schema({
  recallCards: { type: [recallCard], select: false, default: undefined },
  recallState: {
    type: String, select: false,
    enum: ['extracting', 'pending', 'processing', 'done', 'failed'],
  },
  recallStarted: { type: Date, select: false },
  connectionRevision: {type:Number,select:false},
  legacy: {type:Boolean,select:false},
  insight: { type: insight, select: false },
  discovery: { type: String, enum: ['pending','processing','done','failed'], select: false },
  started: { type: Date, select: false },
  owner,
  book: { type: Schema.Types.ObjectId, ref: 'Book', immutable: true, required: true },
  clientId: { ...text(36, true), immutable: true },
  kind: { type: String, enum: kinds, required: true, immutable: true },
  original: text(12000, true),
  language: text(35, true),
  chapter: text(120),
  passage: text(20000),
  page: text(40),
  word: { ...text(150), required() { return this.kind === 'vocabulary'; } },
  approved: new Schema({
    language: text(35, true),
    explanation: text(4000),
    example: text(1000),
    translation: text(12000),
    note: text(12000),
    learning: text(2000),
    personalInsight: text(2000),
  }, { _id: false, strict: 'throw' }),
  prompt: new Schema({
    question: text(1000, true),
    answer: text(2000, true),
  }, { _id: false, strict: 'throw' }),
  // Calendar dates stay independent of the database server's time zone.
  dueOn: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  stage: { type: Number, min: 0, max: 3, default: 0 },
}, options);
item.index({ owner: 1, book: 1, clientId: 1 }, { unique: true });
item.index({ owner: 1, book: 1, _id: -1 });
item.index({ owner: 1, book: 1, kind: 1, _id: -1 });
item.index({ owner: 1, book: 1, dueOn: 1 });

item.index({ owner: 1, kind: 1, _id: -1 });
item.index({ owner: 1, recallState: 1, _id: -1 });
item.index({ owner: 1, discovery: 1, _id: 1 });
item.index({ owner: 1, 'insight.concepts': 1 });
item.index({ owner: 1, 'insight.keywords': 1 });

// One insight per reflection. Sort the pair by reflection ID to make it undirected.
const link = new Schema({
  owner,
  left: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
  right: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
  books: [Schema.Types.ObjectId],
  title: text(100,true),
  explanation: text(550,true),
  relation: { type: String, required: true, enum: ['shared','contrast','complement','application'] },
  question: text(200),
  dismissed: { type: Boolean, default: false },
}, options);
link.index({owner:1,left:1,right:1},{unique:true});
link.index({owner:1,dismissed:1,_id:-1});
export const Connection = model('Connection',link);

// Shared cache of Gemma + Sarvam Translate lookups keyed by normalized word & target language to save credits.
const wordCache = new Schema({
  normalizedWord: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
  targetLanguage: { type: String, enum: Object.keys(languages), required: true },
  word: text(120, true),
  sourceLanguage: text(35, true),
  partOfSpeech: text(60),
  baseMeaning: text(600, true),
  baseExample: text(600),
  meaning: text(1000, true),
  example: text(1000),
  translationModel: text(40),
  hits: { type: Number, default: 1, min: 1 },
}, options);
wordCache.index({ normalizedWord: 1, targetLanguage: 1 }, { unique: true });

// Reader-specific difficult word library for flashcards & spaced vocabulary review.
const wordEntry = new Schema({
  owner,
  book: { type: Schema.Types.ObjectId, ref: 'Book', default: null },
  normalizedWord: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
  word: text(120, true),
  sourceLanguage: text(35, true),
  targetLanguage: { type: String, enum: Object.keys(languages), required: true },
  partOfSpeech: text(60),
  baseMeaning: text(600, true),
  baseExample: text(600),
  meaning: text(1000, true),
  example: text(1000),
  stage: { type: Number, min: 0, max: 3, default: 0 },
  dueOn: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  lastReviewedAt: { type: Date, default: null },
}, options);
wordEntry.index({ owner: 1, normalizedWord: 1, targetLanguage: 1 }, { unique: true });
wordEntry.index({ owner: 1, _id: -1 });
wordEntry.index({ owner: 1, stage: 1, dueOn: 1 });

export const Reader = model('Reader', reader);
export const Session = model('Session', session);
export const Book = model('Book', book);
export const Item = model('Item', item);
export const WordCache = model('WordCache', wordCache);
export const WordEntry = model('WordEntry', wordEntry);

export async function ensureIndexes() {
  await Promise.all([Reader, Session, Book, Item, Connection, WordCache, WordEntry].map(m => m.createIndexes()));
}
