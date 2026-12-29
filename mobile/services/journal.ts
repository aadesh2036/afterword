import { ReadingUpload } from './upload';
import { apiFetch } from './api';

import type { Language } from '../constants/languages';
import type { BookCover } from '../constants/covers';
export type { Language, BookCover };
export type Book = {
  _id: string;
  title: string;
  author?: string;
  organization: 'date' | 'chapter';
  cover?: BookCover;
};
export type Entry = {
  _id: string;
  original: string;
  passage?: string;
  chapter?: string;
  createdAt: string;
  approved?: { note?: string };
};
export type BookSuggestion = {
  title: string;
  author: string;
  category: string;
  description: string;
  reason: string;
  pages?: string;
  year?: string;
  sourceUrl?: string;
  cover?: BookCover;
};

export type SuggestionsResponse = {
  suggestions: BookSuggestion[];
  webSearchUsed: boolean;
  basis: { bookCount: number; insightCount: number };
};

export type WordLookupResult = {
  word: string;
  normalizedWord: string;
  sourceLanguage: string;
  targetLanguage: Language;
  partOfSpeech?: string;
  baseMeaning: string;
  baseExample?: string;
  meaning: string;
  example?: string;
  translationModel?: string;
  cached: boolean;
  savedId: string | null;
};

export type WordEntry = {
  _id: string;
  book?: string | null;
  normalizedWord: string;
  word: string;
  sourceLanguage: string;
  targetLanguage: Language;
  partOfSpeech?: string;
  baseMeaning: string;
  baseExample?: string;
  meaning: string;
  example?: string;
  stage: number;
  dueOn?: string | null;
  createdAt: string;
};

export type Reader = { name?: string; weeklyGoal?: number; email: string; currentBook: string | null; language: Language };

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  token = '',
  data?: object,
  method = data ? 'POST' : 'GET',
  signal?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  const upload = data instanceof ReadingUpload;
  if (data) headers['Content-Type'] = upload ? data.contentType : 'application/json';
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(
    () => controller.abort(),
    ['/reading/parse', '/reading/discuss'].includes(path) ? 125000 : 60000,
  );
  try {
    const response = await apiFetch(path, {
      headers,
      method,
      signal: controller.signal,
      body: upload ? data.body : JSON.stringify(data),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const fallback =
        response.status === 429
          ? 'Too many attempts. Please wait a few minutes.'
          : 'Please try again.';
      throw new ApiError(body?.error || fallback, response.status);
    }
    return body;
  } finally {
    signal?.removeEventListener('abort', cancel);
    clearTimeout(timer);
  }
}

export async function list<T extends { _id: string }>(path: string, token: string) {
  const items: T[] = [];
  for (;;) {
    const last = items.at(-1);
    const query = last ? (path.includes('?') ? '&' : '?') + 'before=' + last._id : '';
    const page = await request<T[]>(path + query, token);
    items.push(...page);
    if (page.length < 50) return items;
  }
}

export type Turn = { reader: string; assistant: string };

export async function streamDiscussion(
  token: string,
  data: {
    language: Language;
    passage: string;
    interpretation: string;
    history: Turn[];
    voice?: boolean;
  },
  update: (reply: string) => void,
  signal?: AbortSignal,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await apiFetch('/reading/discuss', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, action: 'ask', stream: true }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const fault = await response.json().catch(() => null);
      throw new Error(
        fault?.error ||
          (response.status === 429
            ? 'Please wait a minute before sending again.'
            : 'Could not send your message.'),
      );
    }
    if (!response.body) throw new Error('Missing reply stream.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let answer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        const part = JSON.parse(line);
        if (part.error) throw new Error(part.error);
        if (part.done && answer.trim()) return { assistant: answer.trim(), last: part.understood === true };
        if (part.delta) {
          answer += part.delta;
          update(answer);
        }
      }
    }
    throw new Error('Reply interrupted. Your message is ready to retry.');
  } finally {
    signal?.removeEventListener('abort', cancel);
    clearTimeout(timer);
  }
}
