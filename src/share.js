/** What friends and the leaderboard are allowed to receive, derived from the local save. Pure, unit tested. */
import { activeOn, isDropped, recordedElsewhere, rootOf, shiftDay } from './rules.js';
import { ATTR_KEYS } from './attrs.js';
import { ITEMS } from './items.js';

/** Same rule as the database: letters, digits, single spaces, dot, dash, underscore. */
const NAME_RULE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,22}[A-Za-z0-9]$/;
export const cleanName = (name) => String(name || '').trim().replace(/\s+/g, ' ');
export const isValidName = (name) => NAME_RULE.test(name) && !name.includes('  ');

/** The server accepts a week back, so check-ins made offline still arrive. */
const DAYS_BACK = 6;
const KINDS = ['full', 'mini', 'resist', 'slip'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[A-Za-z0-9_-]{1,40}$/;

/**
 * Habits that are shared right now. Records of one lineage (see rules.js) count as one habit,
 * and the newest record decides. `habit.share` holds the date sharing was switched on.
 */
export function sharedHabits(habits) {
  const newest = new Map();
  for (const habit of habits) if (!isDropped(habit)) newest.set(rootOf(habit), habit);
  return [...newest]
    .filter(([key, habit]) => KEY.test(key) && typeof habit.share === 'string' && DATE.test(habit.share))
    .map(([key, habit]) => ({ key, habit }));
}

/** Everything the server should currently hold for this player. */
export function publication(core, months, today) {
  const cutoff = shiftDay(today, -DAYS_BACK);
  const shared = sharedHabits(core.habits);
  const activities = [];
  for (const { key, habit } of shared) {
    const records = core.habits.filter((h) => rootOf(h) === key);
    for (let day = habit.share > cutoff ? habit.share : cutoff; day <= today; day = shiftDay(day, 1)) {
      const log = months[day.slice(0, 7)]?.days?.[day];
      const record = log && records.find((r) => KINDS.includes(log[r.id]?.s));
      if (record) activities.push({ day, habit_key: key, habit_name: String(record.name).slice(0, 90), kind: log[record.id].s });
    }
  }
  /* only reviews written while the partner feature was on carry an id */
  const reviews = core.reviews
    .filter((r) => typeof r.rid === 'string' && /^[a-z0-9]{6,32}$/.test(r.rid) && r.d >= cutoff && r.d <= today)
    .map((r) => ({
      rid: r.rid,
      day: r.d,
      answers: Object.fromEntries(['q1', 'q2', 'q3', 'q4'].filter((q) => r[q]).map((q) => [q, String(r[q]).slice(0, 600)])),
    }));
  return { keys: shared.map((s) => s.key), activities, reviews, milestones: publicFeats(core, today) };
}

/* ---------- milestones: level ups, trophies, items and attribute ranks ---------- */

const FEATS_KEPT = 40;

/** Reads a milestone, also one from another player. Null for anything the app does not know. */
export function parseFeat(kind, ref) {
  const text = String(ref);
  if (kind === 'level') return /^[1-9]\d{0,2}$/.test(text) ? { kind, level: Number(text) } : null;
  if (kind === 'trophy') return /^[a-z0-9]{1,12}$/.test(text) ? { kind, id: text } : null;
  if (kind === 'item') {
    const item = ITEMS.find((i) => i.key === text);
    return item ? { kind, slot: item.slot, value: item.id } : null;
  }
  if (kind === 'rank') {
    const [attr, rank, extra] = text.split(':');
    return ATTR_KEYS.includes(attr) && /^[1-5]$/.test(rank) && extra === undefined ? { kind, attr, rank: Number(rank) } : null;
  }
  return null;
}

/** Notes new milestones in the save. `list` holds [kind, ref] pairs. Returns whether anything was added. */
export function addFeats(core, list, today, now = Date.now()) {
  const known = new Set(core.feats.map((f) => `${f.k} ${f.ref}`));
  const fresh = list.filter(([k, ref]) => parseFeat(k, ref) && !known.has(`${k} ${ref}`))
    .map(([k, ref]) => ({ k, ref: String(ref), d: today, at: now }));
  if (!fresh.length) return false;
  core.feats = [...core.feats, ...fresh].slice(-FEATS_KEPT);
  return true;
}

/** Only what happened after the player started sharing milestones, and only while that is switched on. */
export function publicFeats(core, today) {
  if (core.showFeats === false || !core.featsFrom || !Array.isArray(core.feats)) return [];
  const cutoff = shiftDay(today, -DAYS_BACK);
  return core.feats
    .filter((f) => f && f.at >= core.featsFrom && f.d >= cutoff && f.d <= today && parseFeat(f.k, f.ref))
    .map((f) => ({ kind: f.k, ref: f.ref, day: f.d }));
}

/* ---------- leaderboard: counts only, never names ---------- */

/** How a day went, for the leaderboard. A habit recorded under an earlier entry counts once. */
export function boardDay(habits, dayLog, day) {
  const counts = { quests: 0, full: 0, mini: 0, monsters: 0, slips: 0 };
  for (const habit of habits) {
    const entry = dayLog[habit.id];
    if (!entry && (!activeOn(habit, day) || recordedElsewhere(habits, dayLog, habit))) continue;
    if (habit.k === 'good') {
      counts.quests += 1;
      if (entry?.s === 'full') counts.full += 1;
      else if (entry?.s === 'mini') counts.mini += 1;
    } else if (habit.k === 'bad') {
      counts.monsters += 1;
      if (entry?.s === 'slip') counts.slips += 1;
    }
  }
  return counts;
}

/** The days the server still accepts: yesterday and today, from the player's first day on. */
export function boardDays(core, months, today) {
  return [shiftDay(today, -1), today]
    .filter((day) => !core.start || day >= core.start)
    .map((day) => ({ day, ...boardDay(core.habits, months[day.slice(0, 7)]?.days?.[day] || {}, day) }))
    .filter((d) => d.quests + d.monsters > 0 && d.quests <= 200 && d.monsters <= 200);
}
