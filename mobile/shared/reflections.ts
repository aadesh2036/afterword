import type { Translate } from './account';

export type Entry = {
  _id: string;
  __v: number;
  book: string;
  createdAt: string;
  language: string;
  original: string;
  chapter?: string;
  passage?: string;
  word?: string;
  page?: string;
  approved?: {
    language: string;
    note?: string;
    translation?: string;
    example?: string;
    explanation?: string;
    learning?: string;
    personalInsight?: string;
  };
};

export function reflectionDraft(entry: Entry) {
  return {
    note: entry.approved?.note ?? '',
    original: entry.original,
    chapter: entry.chapter ?? '',
    passage: entry.passage ?? '',
  };
}

// PUT replaces the whole content. Preserve the source language and any older annotations.
export function reflectionUpdate(entry: Entry, draft: ReturnType<typeof reflectionDraft>) {
  const note = draft.note.trim();
  const original = draft.original.trim();
  const chapter = draft.chapter.trim() || undefined;
  const passage = draft.passage.trim() || undefined;
  if (!original || (entry.approved?.note && !note)) return null;
  if (
    original === entry.original &&
    note === (entry.approved?.note ?? '') &&
    chapter === entry.chapter &&
    passage === entry.passage
  )
    return null;
  return {
    version: entry.__v,
    language: entry.language,
    original,
    chapter,
    passage,
    page: entry.page,
    word: entry.word,
    approved: entry.approved && { ...entry.approved, note: note || undefined },
  };
}

// A connection can open a reflection belonging to a different journal.
export function applyReflectionChange<L extends { book?: { _id: string }; entries: Entry[] }>(
  library: L | undefined,
  previous: Entry,
  updated: Entry | null,
): L | undefined {
  if (!library || library.book?._id !== previous.book) return library;
  return {
    ...library,
    entries: updated
      ? library.entries.map((e) => (e._id === previous._id ? updated : e))
      : library.entries.filter((e) => e._id !== previous._id),
  };
}

export function journalWarning(title: string, t: Translate) {
  return t(
    `Permanently delete the journal for “${title}” and all its reflections, recall cards and connections? This cannot be undone.`,
    `“${title}” की डायरी, उसके सभी विचार, रिविज़न कार्ड और संबंध हमेशा के लिए हटाएँ? इसे वापस नहीं ला सकते।`,
    `“${title}” ची दैनंदिनी, त्यातील सर्व विचार, उजळणी कार्डे आणि दुवे कायमचे हटवायचे? हे पूर्ववत करता येणार नाही.`,
  );
}
