import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progress } from '../shared/progress.ts';
import { indexIdeas, positions, homeCamera, writingSummary } from '../shared/ideas.ts';

test('streak counts local days once and stays active until a day is missed', () => {
  const at = (day, hour = 12) => new Date(2026, 11, day, hour).getTime();
  const activity = { dates: [at(31, 23), at(31, 0), at(30), at(24), at(23), at(22)], words: 3 };
  const newYear = progress(activity, new Date(2027, 0, 1));
  assert.equal(newYear.streak, 2);
  assert.equal(newYear.best, 3);
  assert.equal(newYear.active, 2);
  assert.equal(newYear.week[5].count, 2);
  assert.equal(newYear.today, false);
  assert.equal(progress(activity, new Date(2027, 0, 2)).streak, 0);
  assert.equal(progress({ dates: [], words: 0 }).best, 0);
});
test('a daylight-saving boundary does not break a streak', () => {
  const dates = [
    new Date(2026, 2, 7, 23, 59),
    new Date(2026, 2, 8, 0, 1),
    new Date(2026, 2, 9),
  ].map((d) => d.getTime());
  const stats = progress({ dates, words: 0 }, new Date(2026, 2, 9));
  assert.equal(stats.streak, 3);
  assert.equal(stats.today, true);
});

test('graph and writing brief keep only available sources and distinguish thread and library', () => {
  const books = ['A', 'B', 'C'].map((title) => ({ _id: title, title }));
  const nodes = books.map(({ title }) => ({
    id: title,
    book: title,
    createdAt: '2026-12-29T12:00Z',
    insight: 'idea ' + title,
    excerpt: 'excerpt ' + title,
  }));
  const link = {
    left: 'A',
    right: 'B',
    title: 'shared idea',
    relation: 'shared',
    explanation: 'detail',
    question: 'why?',
  };
  const graph = indexIdeas(nodes, [link, { ...link, right: 'missing' }], books);
  assert.equal(graph.links.length, 1);
  const focus = graph.byId.get('B');
  const selected = writingSummary(graph, focus, (en) => en, 'en');
  assert.match(selected, /idea A/);
  assert.match(selected, /excerpt B/);
  assert.match(selected, /why\?/);
  assert.doesNotMatch(selected, /excerpt C/);
  assert.match(
    writingSummary(graph, undefined, (en) => en, 'en'),
    /excerpt C/,
  );
  const a = positions(graph.ideas, homeCamera, 320, 320, focus);
  const b = positions(graph.ideas, { yaw: 1, pitch: 0.5, zoom: 1 }, 320, 320, focus);
  assert.equal(a.lines.length, 1);
  assert.notEqual(a.lines[0].p.x, b.lines[0].p.x);
  assert.notEqual(a.lines[0].p.depth, b.lines[0].p.depth);
});
