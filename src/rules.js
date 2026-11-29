/** Pure game rules, kept free of the DOM so they can be unit tested. */

/*
 * The daily list
 * Every day has its own list of quests and monsters. Adding, deleting, re-rating or changing the
 * difficulty of a habit takes effect on the next day, so today's list cannot be inflated.
 * Because of that there is no fixed daily limit: the day is worth whatever is on its list.
 * The player's very first day is the exception, otherwise there would be nothing to do.
 *
 * Fields on a habit:
 *   created   day the record was made
 *   from      first day it is on the list (records made before this rule have none: `created`)
 *   archived  day it was deleted or replaced
 *   until     last day it is on the list (records without it left the list on `archived`)
 *   past      earlier difficulty levels: [{ until, diff }], oldest first
 */

/** Check-ins carry this version. Older ones keep the daily limits that applied when they were made. */
export const ENTRY_VERSION = 2;
export const LEGACY_XP_CAP = 150;
export const LEGACY_GOLD_CAP = LEGACY_XP_CAP / 2;

export function shiftDay(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Changing a habit's rating creates a new record; `root` ties those records together. */
export const rootOf = (habit) => habit.root || habit.id;

export const startOf = (habit) => habit.from || habit.created;

/** Was removed or replaced before it ever reached the list. */
export const isDropped = (habit) => !!habit.until && habit.until < startOf(habit);

/** Is this habit on the list of that day? */
export function activeOn(habit, day) {
  if (startOf(habit) > day) return false;
  if (!habit.archived) return true;
  return habit.until ? day <= habit.until : day < habit.archived;
}

/** The day on which a change to the list takes effect. `firstDay` is when the player started. */
export const effectiveDay = (firstDay, today) => (firstDay === today ? today : shiftDay(today, 1));

export function addHabit(habits, fields, { id, today, start }) {
  const habit = { ...fields, id, created: today, from: start };
  habits.push(habit);
  return habit;
}

export function removeHabit(habit, { today, start }) {
  habit.archived = today;
  if (start === today) delete habit.until;
  else habit.until = today;
}

export const diffOn = (habit, day) => habit.past?.find((p) => day <= p.until)?.diff ?? habit.diff;

export function setDifficulty(habit, diff, { today, start }) {
  if (start === today || startOf(habit) > today) {
    habit.diff = diff;
    return;
  }
  const current = diffOn(habit, today);
  const past = (habit.past || []).filter((p) => p.until < today);
  if (diff !== current) past.push({ until: today, diff: current });
  habit.past = past.slice(-12);
  habit.diff = diff;
}

/**
 * Saves edits to a habit and returns the record that now represents it.
 * `fields` may hold any editable field, including a new rating (`k`) or difficulty (`diff`).
 * `hasHistory` says whether the habit has check-ins, which then stay on the old record.
 */
export function editHabit(habits, habit, fields, { id, today, start, hasHistory }) {
  const { k = habit.k, diff = habit.diff, ...rest } = fields;
  const firstDay = start === today;

  if (k === habit.k) {
    Object.assign(habit, rest);
    if (diff !== habit.diff) setDifficulty(habit, diff, { today, start });
    return habit;
  }

  /* changed back before the new rating ever took effect: bring the earlier record back */
  if (!firstDay && startOf(habit) > today) {
    const earlier = habits.find((h) => h !== habit && rootOf(h) === rootOf(habit) && h.k === k && h.until === today);
    if (earlier) {
      delete earlier.archived;
      delete earlier.until;
      Object.assign(earlier, rest);
      if (diff !== earlier.diff) setDifficulty(earlier, diff, { today, start });
      removeHabit(habit, { today, start });
      return earlier;
    }
  }

  const waiting = !firstDay && startOf(habit) > today;
  if (waiting || (firstDay && !hasHistory)) {
    Object.assign(habit, rest, { k, diff, from: waiting ? startOf(habit) : start });
    return habit;
  }

  const next = { ...habit, ...rest, k, diff, root: rootOf(habit) };
  delete next.archived;
  delete next.until;
  delete next.past;
  removeHabit(habit, { today, start });
  return addHabit(habits, next, { id, today, start });
}

const normalize = (name) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Was this habit already checked in on this day through another record?
 * That is: before its rating changed, or before it was deleted and created again under the same name.
 * Two habits that are both still active stay independent, even with the same name.
 */
export function recordedElsewhere(habits, dayLog, habit) {
  return habits.some((other) => other.id !== habit.id && dayLog[other.id]
    && (rootOf(other) === rootOf(habit) || (other.archived && normalize(other.name) === normalize(habit.name))));
}

const MODES = { good: ['full', 'mini'], bad: ['resist', 'slip'] };

/**
 * Only habits on that day's list can be checked in, and check-ins are final. The one exception:
 * "resisted" may still become "slipped", so an honest entry is never blocked. It only ever removes XP.
 */
export function canRecord(habits, dayLog, habit, mode, day) {
  if (!MODES[habit.k]?.includes(mode) || !activeOn(habit, day) || recordedElsewhere(habits, dayLog, habit)) return false;
  const entry = dayLog[habit.id];
  return !entry || (entry.s === 'resist' && mode === 'slip');
}

export const entryXp = (entry) => Math.max(0, Math.min(100, +entry?.xp || 0));

/** Bonus gold written on a check-in (see attrs.js), never more than half of its coins again. */
export const entryBonus = (entry) => (entry?.v === ENTRY_VERSION ? Math.max(0, Math.min(Math.ceil(Math.floor(entryXp(entry) / 2) / 2), Math.floor(+entry.g) || 0)) : 0);

/** XP and gold earned by one day's check-ins. */
export function dayReward(entries) {
  let xp = 0, gold = 0, oldXp = 0, oldGold = 0;
  for (const entry of entries) {
    const value = entryXp(entry), coins = Math.floor(value / 2);
    if (entry.v === ENTRY_VERSION) { xp += value; gold += coins + entryBonus(entry); } else { oldXp += value; oldGold += coins; }
  }
  return { xp: xp + Math.min(LEGACY_XP_CAP, oldXp), gold: gold + Math.min(LEGACY_GOLD_CAP, oldGold) };
}

/**
 * The most a day can be worth: every quest completed in full and every monster resisted.
 * `worth(habit)` is the XP of that best check-in, `extra(coins)` the bonus gold it would get.
 */
export function dayMaximum(habits, dayLog, day, worth, extra = () => 0) {
  let xp = 0, gold = 0;
  for (const habit of habits) {
    const entry = dayLog[habit.id];
    if (!MODES[habit.k] || (!entry && (!activeOn(habit, day) || recordedElsewhere(habits, dayLog, habit)))) continue;
    const settled = entry && (entry.s === 'full' || entry.s === 'resist');
    const best = settled ? entryXp(entry) : worth(habit), coins = Math.floor(best / 2);
    xp += best;
    gold += coins + (settled ? entryBonus(entry) : extra(coins));
  }
  return { xp, gold };
}

/* The mini version: the smallest step that still counts as showing up (the Two-Minute Rule). */
export const MINI_TYPES = ['act', 'qty', 'time'];
const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min ? Math.min(max, n) : fallback;
};

export function miniFields(habit) {
  return {
    miniType: MINI_TYPES.includes(habit.miniType) ? habit.miniType : 'act',
    miniQty: clampInt(habit.miniQty, 1, 9999, 1),
    miniUnit: String(habit.miniUnit || '').slice(0, 24),
    miniMin: clampInt(habit.miniMin, 1, 30, 2),
  };
}

/** Whether the player has actually defined a mini version. */
export function hasMini(habit) {
  if (habit.miniType === 'time') return true;
  if (habit.miniType === 'qty') return !!String(habit.miniUnit || '').trim();
  return !!habit.two;
}

/** The target in words. `minutes(n)` formats a duration in the interface language. */
export function miniText(habit, minutes) {
  if (!hasMini(habit)) return '';
  if (habit.miniType === 'qty') return `${miniFields(habit).miniQty} ${habit.miniUnit.trim()}`;
  if (habit.miniType === 'time') return [habit.two, minutes(miniFields(habit).miniMin)].filter(Boolean).join(' · ');
  return habit.two;
}
