/** Pure check-in rules, kept free of the DOM so they can be unit tested. */

/** XP that can count towards the character in a single day. Stops farming with throwaway habits. */
export const DAILY_XP_CAP = 150;

/** Changing a habit's rating creates a new record; `root` ties those records together. */
export const rootOf = (habit) => habit.root || habit.id;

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
 * Check-ins are final for the day. The one exception: "resisted" may still become "slipped",
 * so an honest entry is never blocked. It only ever removes XP.
 */
export function canRecord(habits, dayLog, habit, mode) {
  if (!MODES[habit.k]?.includes(mode) || recordedElsewhere(habits, dayLog, habit)) return false;
  const entry = dayLog[habit.id];
  return !entry || (entry.s === 'resist' && mode === 'slip');
}

export const cappedXp = (total) => Math.min(DAILY_XP_CAP, total);
