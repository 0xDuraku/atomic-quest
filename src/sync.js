/**
 * Keeps the save in sync between devices and the server.
 * Documents: "core" (profile, habits, rewards, reviews) and "log-YYYY-MM" (daily entries).
 * - Logs are merged per entry (date + habit) and the newest one wins,
 *   so check-ins from a phone and a laptop do not overwrite each other.
 * - Core: the newest version wins, but habits, trophies and milestones are combined and sharing follows the latest switch.
 * - Before writing, the server version is read and merged first.
 */

const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => stable(a) === stable(b);
function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined)
      .map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}

export function mergeMonth(a, b) {
  if (!a) return copy(b);
  if (!b) return copy(a);
  const keys = new Set();
  for (const m of [a, b]) {
    Object.keys(m.t || {}).forEach((k) => keys.add(k));
    for (const [day, log] of Object.entries(m.days || {})) Object.keys(log).forEach((id) => keys.add(day + '/' + id));
  }
  const out = { u: Math.max(a.u || 0, b.u || 0), days: {}, t: {} };
  for (const k of keys) {
    const [day, id] = k.split('/');
    const read = (m) => {
      const value = m.days?.[day]?.[id];
      return { value, at: m.t?.[k] ?? (value ? m.u || 0 : -1) };
    };
    const x = read(a), y = read(b);
    const win = y.at > x.at ? y : x;
    out.t[k] = win.at;
    if (win.value) (out.days[day] ||= {})[id] = copy(win.value);
  }
  return out;
}

/* Privacy: whether a habit is shared follows the latest time it was switched, even if an older save wins overall. */
function keepNewestSharing(habits, others) {
  const byId = new Map(others.map((h) => [h.id, h]));
  for (const habit of habits) {
    const other = byId.get(habit.id);
    if (other && (other.shareAt || 0) > (habit.shareAt || 0)) Object.assign(habit, { share: other.share, shareAt: other.shareAt });
  }
}

/* Milestones are combined. Whether friends see them follows the latest time that was switched. */
function combineFeats(win, lose) {
  if ((lose.featsAt || 0) > (win.featsAt || 0)) {
    Object.assign(win, { showFeats: lose.showFeats, featsFrom: lose.featsFrom, featsAt: lose.featsAt });
  } else if (!win.featsFrom && lose.featsFrom) win.featsFrom = lose.featsFrom;
  const known = new Set((win.feats || []).map((f) => `${f.k} ${f.ref}`));
  const missing = (lose.feats || []).filter((f) => !known.has(`${f.k} ${f.ref}`));
  if (missing.length) win.feats = [...(win.feats || []), ...copy(missing)].sort((a, b) => a.at - b.at).slice(-40);
}

/** Returns { core, replaced }. `replaced` means another save took over (full reset or restored backup). */
export function mergeCore(local, remote) {
  if (local.born !== remote.born) {
    const lr = local.resetAt || 0, rr = remote.resetAt || 0;
    const remoteWins = lr !== rr ? rr > lr : !local.onboarded || (remote.onboarded && remote.born < local.born);
    return { core: copy(remoteWins ? remote : local), replaced: remoteWins };
  }
  const remoteNewer = (remote.u || 0) > (local.u || 0);
  const win = copy(remoteNewer ? remote : local), lose = remoteNewer ? local : remote;
  const have = new Set((win.habits || []).map((h) => h.id));
  win.habits = [...(win.habits || []), ...copy((lose.habits || []).filter((h) => !have.has(h.id)))];
  keepNewestSharing(win.habits, lose.habits || []);
  /* trophies and items are never taken away */
  for (const list of ['seen', 'owned']) win[list] = [...new Set([...(win[list] || []), ...(lose[list] || [])])];
  combineFeats(win, lose);
  /* a tour seen anywhere counts everywhere */
  if (lose.toured > (win.toured || 0)) win.toured = lose.toured;
  /* a character made on one device survives a newer save from a device that has not made one yet */
  if (!win.look?.g && lose.look?.g) win.look = copy(lose.look);
  return { core: win, replaced: false };
}

export function createSync({ store, getState, normalize, onChange, onStatus, delay = 700, retryMs = 4000 }) {
  const dirty = new Set();
  let ready = false, stopped = false, timer = null, chain = Promise.resolve(), wait = retryMs;

  const api = {
    status: 'loading',
    pending: () => dirty.size > 0,
    mark(id) {
      if (stopped) return;
      dirty.add(id);
      schedule(delay);
    },
    pull: () => queue(doPull),
    flush: () => queue(doFlush),
    stop() { stopped = true; clearTimeout(timer); },
  };

  /* one network operation at a time */
  function queue(fn) {
    chain = chain.then(() => (stopped ? null : fn())).catch(fail);
    return chain;
  }
  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(() => (ready ? api.flush() : api.pull()), ms);
  }
  function setStatus(s) {
    const changed = api.status !== s;
    api.status = s;
    if (changed) onStatus(s);
  }
  function fail(err) {
    console.warn('[sync]', err?.message || err);
    if (stopped) return;
    setStatus('error');
    schedule(wait);
    wait = Math.min(wait * 2, 60000);
  }

  const clean = (id, data) => (id === 'core'
    ? normalize({ core: data }).core
    : normalize({ months: { [id.slice(4)]: data } }).months[id.slice(4)]);

  /* merge one server document into local state; returns true if local state changed */
  function absorb(id, data) {
    const S = getState();
    const remote = data && clean(id, copy(data));
    if (!remote) return false;
    if (id === 'core') {
      const { core, replaced } = mergeCore(S.core, remote);
      if (replaced) { S.months = {}; dirty.clear(); }
      const changed = replaced || !same(core, S.core);
      S.core = core;
      if (!same(core, remote)) dirty.add('core');
      return changed;
    }
    if ((remote.u || 0) < (S.core.resetAt || 0)) return false;
    const m = id.slice(4);
    const merged = mergeMonth(S.months[m], remote);
    const changed = !same(merged, S.months[m]);
    S.months[m] = merged;
    if (!same(merged.days, remote.days)) dirty.add(id);
    return changed;
  }

  async function doPull() {
    const rows = await store.fetchAll();
    if (stopped) return;
    const S = getState();
    /* core goes first so a reset is known before any log is merged */
    rows.sort((a, b) => (a.id === 'core' ? -1 : b.id === 'core' ? 1 : 0));
    let changed = false;
    for (const row of rows) changed = absorb(row.id, row.data) || changed;
    const remoteIds = new Set(rows.map((r) => r.id));
    if (!remoteIds.has('core') && (S.core.onboarded || S.core.resetAt)) dirty.add('core');
    for (const m in S.months) if (!remoteIds.has('log-' + m)) dirty.add('log-' + m);
    ready = true;
    wait = retryMs;
    if (changed) onChange();
    setStatus('cloud');
    if (dirty.size) schedule(delay);
  }

  async function doFlush() {
    if (!ready) return;
    let changed = false;
    for (const id of [...dirty].sort((a) => (a === 'core' ? -1 : 1))) {
      if (!dirty.has(id)) continue;
      const remote = await store.get(id);
      if (remote) changed = absorb(id, remote) || changed;
      if (stopped) return;
      const S = getState();
      const body = id === 'core' ? S.core : S.months[id.slice(4)];
      dirty.delete(id);
      try {
        if (body) await store.put(id, copy(body));
        else await store.remove(id);
      } catch (err) {
        dirty.add(id);
        throw err;
      }
    }
    wait = retryMs;
    if (changed) onChange();
    setStatus('cloud');
  }

  return api;
}
