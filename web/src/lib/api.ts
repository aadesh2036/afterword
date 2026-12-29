import type { Language } from './languages';
import type { BookCoverData } from './covers';

export type Book = {
  _id: string;
  title: string;
  author?: string;
  organization: 'date' | 'chapter';
  cover?: BookCoverData;
};

export type Entry = {
  _id: string;
  original: string;
  passage?: string;
  chapter?: string;
  createdAt: string;
  approved?: { note?: string };
};

export type Reader = { name?: string; weeklyGoal?: number; email: string; currentBook: string | null; language: Language };
export type Turn = { reader: string; assistant: string };

export type BookSuggestion = {
  title: string;
  author: string;
  category: string;
  description: string;
  reason: string;
  pages?: string;
  year?: string;
  sourceUrl?: string;
  cover?: BookCoverData;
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

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const rawBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, '') ?? '';
export const API_URL = rawBase || 'http://localhost:3000';

export function apiUrl(path: string) {
  return `${API_URL}/${path.replace(/^\/+/, '')}`;
}

export async function request<T>(
  path: string,
  token = '',
  data?: unknown,
  method?: string,
  signal?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = data instanceof FormData;
  if (data !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(apiUrl(path), {
    method: method ?? (data !== undefined ? 'POST' : 'GET'),
    headers,
    signal,
    body: data === undefined ? undefined : isForm ? data : JSON.stringify(data),
  });

  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback =
      res.status === 429
        ? 'Too many attempts. Please wait a moment.'
        : res.status === 401
          ? 'Session expired. Please sign in again.'
          : 'Please try again.';
    throw new ApiError(body?.error || fallback, res.status);
  }
  return body as T;
}

export async function listAll<T extends { _id: string }>(path: string, token: string): Promise<T[]> {
  const items: T[] = [];
  for (;;) {
    const last = items.at(-1);
    const query = last ? `${path.includes('?') ? '&' : '?'}before=${last._id}` : '';
    const page = await request<T[]>(path + query, token);
    items.push(...page);
    if (page.length < 50) return items;
  }
}

export async function streamDiscussion(
  token: string,
  data: {
    language: Language;
    passage: string;
    interpretation: string;
    history: Turn[];
    voice?: boolean;
  },
  onDelta: (text: string) => void,
  signal?: AbortSignal,
) {
  const res = await fetch(apiUrl('/reading/discuss'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, action: 'ask', stream: true }),
    signal,
  });
  if (!res.ok) {
    const fault = await res.json().catch(() => null);
    throw new Error(fault?.error || 'Could not send message.');
  }
  if (!res.body) throw new Error('Missing reply stream.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const part = JSON.parse(line);
      if (part.error) throw new Error(part.error);
      if (part.done && answer.trim()) {
        return { assistant: answer.trim(), last: part.understood === true };
      }
      if (part.delta) {
        answer += part.delta;
        onDelta(answer);
      }
    }
  }
  throw new Error('Reply interrupted. Please retry.');
}
