/** What partners are allowed to see, derived from the local save. Pure, unit tested. */
import { rootOf } from './rules.js';

/** Same rule as the database: letters, digits, single spaces, dot, dash, underscore. */
const NAME_RULE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,22}[A-Za-z0-9]$/;
export const cleanName = (name) => String(name || '').trim().replace(/\s+/g, ' ');
export const isValidName = (name) => NAME_RULE.test(name) && !name.includes('  ');

/** The server accepts a week back, so check-ins made offline still arrive. */
const DAYS_BACK = 6;
const KINDS = ['full', 'mini', 'resist', 'slip'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[A-Za-z0-9_-]{1,40}$/;

function shiftDay(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * Habits that are shared right now. Records of one lineage (see rules.js) count as one habit,
 * and the newest record decides. `habit.share` holds the date sharing was switched on.
 */
export function sharedHabits(habits) {
  const newest = new Map();
  for (const habit of habits) newest.set(rootOf(habit), habit);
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
  return { keys: shared.map((s) => s.key), activities, reviews };
}
