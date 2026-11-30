import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSync, mergeMonth, mergeCore } from '../src/sync.js';

const blank = (born, extra = {}) => ({ u: 0, born, resetAt: 0, onboarded: false, habits: [], seen: [], ...extra });
const normalize = (raw) => ({
  core: Object.assign(blank(Date.now()), raw.core),
  months: Object.fromEntries(Object.entries(raw.months || {}).map(([m, v]) => [m, { u: v.u || 0, days: v.days || {}, t: v.t || {} }])),
});
function fakeServer() {
  const rows = new Map();
  return {
    rows, offline: false,
    check() { if (this.offline) throw new Error('offline'); },
    async fetchAll() { this.check(); return [...rows].map(([id, data]) => ({ id, data: structuredClone(data) })); },
    async get(id) { this.check(); return structuredClone(rows.get(id) ?? null); },
    async put(id, data) { this.check(); rows.set(id, structuredClone(data)); },
    async remove(id) { this.check(); rows.delete(id); },
  };
}
function device(store, born, state) {
  const d = { S: state || { core: blank(born), months: {} }, statuses: [] };
  d.sync = createSync({
    store, normalize, getState: () => d.S,
    onChange: () => {}, onStatus: (s) => d.statuses.push(s), delay: 5, retryMs: 20,
  });
  d.log = (day, habit, value, at) => {
    const m = day.slice(0, 7);
    const month = (d.S.months[m] ||= { u: 0, days: {}, t: {} });
    month.u = at;
    month.t[day + '/' + habit] = at;
    if (value) (month.days[day] ||= {})[habit] = value;
    else delete month.days[day]?.[habit];
    d.sync.mark('log-' + m);
  };
  return d;
}
const done = { s: 'full', xp: 10 };
const created = { core: blank(100, { u: 200, onboarded: true, name: 'A', habits: [{ id: 'h1' }] }), months: {} };

test('a new device downloads the save from the server', async () => {
  const sv = fakeServer();
  const phone = device(sv, 100, structuredClone(created));
  await phone.sync.pull(); await phone.sync.flush();
  const laptop = device(sv, 999);
  await laptop.sync.pull(); await laptop.sync.flush();
  assert.equal(laptop.S.core.name, 'A');
  assert.equal(sv.rows.get('core').born, 100);
  phone.sync.stop(); laptop.sync.stop();
});

test('check-ins from two devices are merged, not overwritten', async () => {
  const sv = fakeServer();
  const phone = device(sv, 100, structuredClone(created));
  const laptop = device(sv, 100, structuredClone(created));
  await phone.sync.pull(); await laptop.sync.pull();
  phone.log('2026-11-26', 'h1', done, 300); await phone.sync.flush();
  laptop.log('2026-11-26', 'h2', done, 400); await laptop.sync.flush();
  assert.deepEqual(Object.keys(sv.rows.get('log-2026-11').days['2026-11-26']).sort(), ['h1', 'h2']);
  phone.sync.stop(); laptop.sync.stop();
});

test('an undone check-in is not revived by another device', async () => {
  const sv = fakeServer();
  const phone = device(sv, 100, structuredClone(created));
  const laptop = device(sv, 100, structuredClone(created));
  await phone.sync.pull();
  phone.log('2026-11-26', 'h1', done, 300); await phone.sync.flush();
  await laptop.sync.pull();
  phone.log('2026-11-26', 'h1', null, 500); await phone.sync.flush();
  await laptop.sync.pull(); await laptop.sync.flush();
  assert.equal(sv.rows.get('log-2026-11').days['2026-11-26'], undefined);
  assert.equal(laptop.S.months['2026-11'].days['2026-11-26'], undefined);
  phone.sync.stop(); laptop.sync.stop();
});

test('offline changes are uploaded once back online', async () => {
  const sv = fakeServer();
  const phone = device(sv, 100, structuredClone(created));
  await phone.sync.pull(); await phone.sync.flush();
  sv.offline = true;
  phone.log('2026-11-26', 'h1', done, 300); await phone.sync.flush();
  assert.equal(phone.sync.status, 'error');
  assert.ok(phone.sync.pending());
  sv.offline = false; await phone.sync.flush();
  assert.ok(sv.rows.get('log-2026-11').days['2026-11-26'].h1);
  assert.equal(phone.sync.pending(), false);
  phone.sync.stop();
});

test('a failed load never overwrites the server', async () => {
  const sv = fakeServer();
  sv.rows.set('core', created.core);
  sv.offline = true;
  const fresh = device(sv, 999);
  await fresh.sync.pull(); await fresh.sync.flush();
  assert.equal(sv.rows.get('core').name, 'A');
  fresh.sync.stop();
});

test('erasing all data propagates to other devices', async () => {
  const sv = fakeServer();
  const phone = device(sv, 100, structuredClone(created));
  const laptop = device(sv, 100, structuredClone(created));
  await phone.sync.pull();
  phone.log('2026-11-26', 'h1', done, 300); await phone.sync.flush();
  await laptop.sync.pull();
  phone.S = { core: blank(5000, { u: 5000, resetAt: 5000 }), months: {} };
  phone.sync.mark('core'); phone.sync.mark('log-2026-11'); await phone.sync.flush();
  await laptop.sync.pull(); await laptop.sync.flush();
  assert.equal(laptop.S.core.onboarded, false);
  assert.deepEqual(laptop.S.months, {});
  assert.equal(sv.rows.has('log-2026-11'), false);
  phone.sync.stop(); laptop.sync.stop();
});

test('new habits from two devices are both kept', () => {
  const a = blank(100, { u: 10, onboarded: true, habits: [{ id: 'h1' }, { id: 'a' }] });
  const b = blank(100, { u: 20, onboarded: true, habits: [{ id: 'h1' }, { id: 'b' }] });
  assert.deepEqual(mergeCore(a, b).core.habits.map((h) => h.id).sort(), ['a', 'b', 'h1']);
});

test('old saves without per-entry timestamps still merge', () => {
  const old = { u: 10, days: { '2026-11-01': { h1: done } } };
  const neu = { u: 20, days: { '2026-11-02': { h1: done } }, t: { '2026-11-02/h1': 20 } };
  assert.equal(Object.keys(mergeMonth(old, neu).days).length, 2);
});

test('stopping sharing is not undone by an older save from another device', () => {
  const habit = (share, shareAt) => ({ id: 'a', name: 'Read', share, shareAt });
  const stopped = { born: 1, u: 10, habits: [habit('', 10)] };
  const stale = { born: 1, u: 20, habits: [habit('2026-11-01', 5)] };
  for (const [local, remote] of [[stopped, stale], [stale, stopped]]) {
    assert.equal(mergeCore(local, remote).core.habits[0].share, '');
  }
});

test('items and the character are never lost to a newer save from another device', () => {
  const chosen = { born: 1, u: 10, habits: [], seen: ['first'], owned: ['b:cape'], look: { skin: 1, g: 'f', w: 'bow' } };
  const older = { born: 1, u: 20, habits: [], seen: [], owned: ['o:tunic'], look: { skin: 2 } };
  for (const [local, remote] of [[chosen, older], [older, chosen]]) {
    const { core } = mergeCore(local, remote);
    assert.deepEqual([...core.owned].sort(), ['b:cape', 'o:tunic']);
    assert.deepEqual(core.look, chosen.look);
    assert.deepEqual(core.seen, ['first']);
  }
  const changed = { born: 1, u: 30, habits: [], look: { skin: 1, g: 'm', w: 'staff' } };
  assert.equal(mergeCore(chosen, changed).core.look.w, 'staff');
});

test('milestones are combined, switching them off wins by time, and a seen tour stays seen', () => {
  const feat = (ref, at) => ({ k: 'level', ref, d: '2026-11-30', at });
  const phone = blank(1, { u: 10, feats: [feat('2', 5)], featsFrom: 1, featsAt: 0, showFeats: true, toured: 1 });
  const laptop = blank(1, { u: 20, feats: [feat('3', 8)], featsFrom: 2, featsAt: 0, showFeats: true, toured: 0 });
  const both = mergeCore(phone, laptop).core;
  assert.deepEqual(both.feats.map((f) => f.ref), ['2', '3']);
  assert.equal(both.toured, 1);
  const off = mergeCore(blank(1, { u: 5, showFeats: false, featsFrom: 2, featsAt: 30 }), laptop).core;
  assert.equal(off.showFeats, false);
});
