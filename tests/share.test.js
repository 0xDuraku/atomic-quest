import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addFeats, boardDay, boardDays, cleanName, isValidName, parseFeat, publication, publicFeats, sharedHabits } from '../src/share.js';

const today = '2026-11-27';
const month = (days) => ({ '2026-11': { days } });
const core = (habits, reviews = []) => ({ habits, reviews });

test('nothing is shared unless a habit was ticked', () => {
  const c = core([{ id: 'a', name: 'Secret', k: 'bad' }]);
  const out = publication(c, month({ [today]: { a: { s: 'slip', xp: 0 } } }), today);
  assert.deepEqual(out, { keys: [], activities: [], reviews: [], milestones: [] });
});

test('only check-ins from the day sharing was switched on are sent', () => {
  const c = core([{ id: 'a', name: 'Read', share: '2026-11-26' }, { id: 'b', name: 'Private' }]);
  const out = publication(c, month({
    '2026-11-25': { a: { s: 'full' } },
    '2026-11-26': { a: { s: 'mini' }, b: { s: 'full' } },
    [today]: { a: { s: 'full' }, b: { s: 'full' } },
  }), today);
  assert.deepEqual(out.activities, [
    { day: '2026-11-26', habit_key: 'a', habit_name: 'Read', kind: 'mini' },
    { day: today, habit_key: 'a', habit_name: 'Read', kind: 'full' },
  ]);
});

test('old history stays inside the window the server accepts', () => {
  const c = core([{ id: 'a', name: 'Read', share: '2026-01-01' }]);
  const days = {};
  for (let d = 1; d <= 27; d++) days[`2026-11-${String(d).padStart(2, '0')}`] = { a: { s: 'full' } };
  const sent = publication(c, month(days), today).activities.map((a) => a.day);
  assert.equal(sent.length, 7);
  assert.equal(sent[0], '2026-11-21');
});

test('the window works across a month boundary', () => {
  const c = core([{ id: 'a', name: 'Read', share: '2026-11-01' }]);
  const months = { '2026-11': { days: { '2026-11-30': { a: { s: 'full' } } } }, '2026-12': { days: { '2026-12-02': { a: { s: 'mini' } } } } };
  assert.deepEqual(publication(c, months, '2026-12-02').activities.map((a) => a.day), ['2026-11-30', '2026-12-02']);
});

test('a habit whose rating changed is one shared habit, and the newest record decides', () => {
  const old = { id: 'a', name: 'Coffee', share: today, archived: today };
  const next = { id: 'a2', root: 'a', name: 'Coffee late', share: today };
  const log = month({ [today]: { a: { s: 'full' } } });
  assert.deepEqual(publication(core([old, next]), log, today).activities,
    [{ day: today, habit_key: 'a', habit_name: 'Coffee', kind: 'full' }]);
  assert.deepEqual(sharedHabits([old, { ...next, share: '' }]), []);
});

test('a deleted habit stays shared until sharing is stopped', () => {
  const gone = { id: 'a', name: 'Read', share: today, archived: today };
  assert.equal(sharedHabits([gone]).length, 1);
});

test('reviews are sent only when written with partners on', () => {
  const reviews = [
    { d: today, q1: 'old private note' },
    { d: today, rid: 'abc123def', q1: 'shared', q3: '', extra: 'no' },
    { d: '2026-10-01', rid: 'toolongago1', q1: 'x' },
  ];
  assert.deepEqual(publication(core([], reviews), {}, today).reviews, [{ rid: 'abc123def', day: today, answers: { q1: 'shared' } }]);
});

test('player names follow the same rule as the database', () => {
  for (const ok of ['Duraku', 'Al', 'Budi S.K', 'x_y-z 9']) assert.ok(isValidName(ok), ok);
  for (const bad of ['', 'a', ' Budi', 'Budi ', 'a  b', 'me@mail.com', 'Zoë', '-ab', 'Budi S.', 'x'.repeat(25)]) assert.ok(!isValidName(bad), bad);
  assert.equal(cleanName('  Budi    S  '), 'Budi S');
});

test('milestones from other players are only accepted when the app knows them', () => {
  assert.deepEqual(parseFeat('level', '5'), { kind: 'level', level: 5 });
  assert.deepEqual(parseFeat('item', 'o:iron'), { kind: 'item', slot: 'o', value: 'iron' });
  assert.deepEqual(parseFeat('item', 't:2'), { kind: 'item', slot: 't', value: 2 });
  assert.deepEqual(parseFeat('rank', 'vit:2'), { kind: 'rank', attr: 'vit', rank: 2 });
  assert.deepEqual(parseFeat('trophy', 's7'), { kind: 'trophy', id: 's7' });
  for (const [kind, ref] of [['level', '0'], ['level', 'x'], ['item', 'o:nothing'], ['rank', 'vit:0'], ['rank', 'abc:2'],
    ['rank', 'vit:2:3'], ['trophy', '<img>'], ['other', '1']]) assert.equal(parseFeat(kind, ref), null, `${kind} ${ref}`);
});

test('milestones are noted once and kept short', () => {
  const c = { feats: [] };
  assert.equal(addFeats(c, [['level', 2], ['rank', 'vit:1'], ['level', 'nonsense']], today, 100), true);
  assert.equal(addFeats(c, [['level', 2]], today, 200), false);
  assert.deepEqual(c.feats, [{ k: 'level', ref: '2', d: today, at: 100 }, { k: 'rank', ref: 'vit:1', d: today, at: 100 }]);
  for (let n = 3; n < 60; n++) addFeats(c, [['level', n]], today, n);
  assert.equal(c.feats.length, 40);
  assert.equal(c.feats.at(-1).ref, '59');
});

test('friends see only milestones from after sharing began, while it is on', () => {
  const feats = [
    { k: 'level', ref: '2', d: today, at: 50 },
    { k: 'level', ref: '3', d: today, at: 150 },
    { k: 'trophy', ref: 'first', d: '2026-10-01', at: 160 },
  ];
  assert.deepEqual(publicFeats({ feats, featsFrom: 100 }, today), [{ kind: 'level', ref: '3', day: today }]);
  assert.deepEqual(publicFeats({ feats, featsFrom: 0 }, today), []);
  assert.deepEqual(publicFeats({ feats, featsFrom: 100, showFeats: false }, today), []);
});

test('the leaderboard gets counts for the day, without names', () => {
  const habits = [
    { id: 'a', name: 'Read', k: 'good', created: today, from: today },
    { id: 'b', name: 'Run', k: 'good', created: today, from: today },
    { id: 'c', name: 'Scroll', k: 'bad', created: today, from: today },
    { id: 'n', name: 'Note', k: 'neutral', created: today, from: today },
    { id: 'later', name: 'Later', k: 'good', created: today, from: '2026-11-28' },
  ];
  assert.deepEqual(boardDay(habits, { a: { s: 'mini' }, c: { s: 'slip' } }, today), { quests: 2, full: 0, mini: 1, monsters: 1, slips: 1 });
});

test('a habit recorded under an earlier entry is counted once', () => {
  const old = { id: 'a', name: 'Coffee', k: 'good', created: '2026-11-20', archived: today, until: today };
  const next = { id: 'a2', root: 'a', name: 'Coffee', k: 'good', created: today, from: today };
  assert.equal(boardDay([old, next], { a: { s: 'full' } }, today).quests, 1);
});

test('only yesterday and today are reported, from the first day on', () => {
  const habits = [{ id: 'a', k: 'good', created: '2026-11-01', from: '2026-11-01' }];
  const months = { '2026-11': { days: { '2026-11-26': { a: { s: 'full' } } } } };
  assert.deepEqual(boardDays({ habits, start: '2026-11-01' }, months, today).map((d) => [d.day, d.full]), [['2026-11-26', 1], [today, 0]]);
  assert.deepEqual(boardDays({ habits, start: today }, months, today).map((d) => d.day), [today]);
  assert.deepEqual(boardDays({ habits: [], start: '' }, {}, today), []);
});
