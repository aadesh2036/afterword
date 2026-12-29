import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reflectionDraft, reflectionUpdate, applyReflectionChange } from '../shared/reflections.ts';

const entry = {
  _id: 'reflection',
  book: 'one',
  __v: 3,
  createdAt: '2026-01-01',
  language: 'mr',
  original: 'माझे शब्द',
  approved: { language: 'en', note: 'My note', learning: 'Keep me' },
  chapter: 'Two',
  page: '25',
  passage: 'A passage',
};

test('a reflection edit respects the saved version and preserves source text and annotations', () => {
  const draft = reflectionDraft(entry);
  assert.equal(reflectionUpdate(entry, draft), null);
  assert.equal(reflectionUpdate(entry, { ...draft, note: '  ' }), null);
  assert.equal(reflectionUpdate(entry, { ...draft, original: '' }), null);
  const edited = reflectionUpdate(entry, { ...draft, note: '  Revised  ', chapter: '' });
  assert.deepEqual(JSON.parse(JSON.stringify(edited)), {
    version: 3,
    language: 'mr',
    original: entry.original,
    page: '25',
    passage: 'A passage',
    approved: { ...entry.approved, note: 'Revised' },
  });
  assert.equal(entry.approved.note, 'My note');
});

test('original-only reflections can be edited without creating a duplicate approved note', () => {
  const old = { ...entry, approved: undefined };
  const edited = reflectionUpdate(old, {
    ...reflectionDraft(old),
    original: 'Rewritten',
    passage: '',
  });
  assert.equal(edited.original, 'Rewritten');
  assert.equal(edited.approved, undefined);
  assert.equal(edited.passage, undefined);
});

test('updates and deletions affect only the matching reflection in the active journal', () => {
  const other = { ...entry, _id: 'second' };
  const library = { book: { _id: 'one' }, entries: [entry, other] };
  const saved = { ...entry, __v: 4, chapter: 'Three' };
  assert.deepEqual(applyReflectionChange(library, entry, saved).entries, [saved, other]);
  assert.deepEqual(applyReflectionChange(library, entry, null).entries, [other]);
  assert.equal(applyReflectionChange(library, { ...entry, book: 'two' }, null), library);
  assert.deepEqual(library.entries, [entry, other]);
});
