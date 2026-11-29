/**
 * The cosmetic inventory: what a character can look like and what unlocks each piece.
 * Pure, unit tested. Items are cosmetic only and stay unlocked once earned.
 *
 * A "look" is small enough to be shown to partners:
 * { skin, hair, shirt, g: gender, w: weapon, t: weapon tier, o: outfit, b: back, h: head }
 */

export const GENDERS = ['m', 'f'];
export const WEAPONS = ['sword', 'bow', 'staff'];
/** How many colours each of these offers (the colours themselves live with the sprites). */
export const COLOURS = { skin: 4, hair: 6, shirt: 7 };
/**
 * The sound of each weapon, the moment (in seconds) its attack reaches the monster, and the moment
 * the weapon skill unlocked by Wisdom starts.
 */
export const ATTACKS = {
  sword: { sound: 'attack', hit: 0.42, skillAt: 1.3 },
  bow: { sound: 'bow', hit: 0.72, skillAt: 1.35 },
  staff: { sound: 'magic', hit: 0.86, skillAt: 1.45 },
};

/** Inventory slots, in the order they are listed. `b` (back) and `h` (head) may stay empty. */
export const SLOTS = ['t', 'o', 'b', 'h'];
const OPTIONAL = ['b', 'h'];

/* slot, id, and what unlocks it (nothing: owned from the start); weakest first within a slot */
const CATALOGUE = [
  ['t', 1], ['t', 2, 'level', 7], ['t', 3, 'level', 15],
  ['o', 'leaf'], ['o', 'rags'], ['o', 'tunic', 'level', 3], ['o', 'leather', 'level', 5], ['o', 'iron', 'level', 10], ['o', 'knight', 'level', 20],
  ['b', 'cape', 'streak', 7], ['b', 'butterfly', 'perfect', 7], ['b', 'light', 'streak', 30],
  ['h', 'headband', 'done', 1], ['h', 'wizard', 'review', 1], ['h', 'crown', 'kills', 5],
];

export const keyOf = (slot, id) => slot + ':' + id;
export const ITEMS = CATALOGUE.map(([slot, id, stat, goal]) => ({ slot, id, stat, goal, key: keyOf(slot, id) }));
const BY_KEY = new Map(ITEMS.map((item) => [item.key, item]));
export const itemsIn = (slot) => ITEMS.filter((item) => item.slot === slot);
const idsIn = (slot) => itemsIn(slot).map((item) => item.id);

/** The numbers unlocks look at, taken from the computed progress and the save. */
export const statsOf = (progress, core) => ({
  level: progress.level,
  streak: progress.best,
  perfect: progress.perfectRun,
  done: progress.done,
  review: core.reviews.length,
  kills: progress.kills,
});

const reached = (item, stats) => !item.stat || (stats[item.stat] || 0) >= item.goal;

/** Keys of everything the player may wear: starting items, items earned now, and items earned before. */
export const unlocked = (stats, owned = []) => new Set([
  ...ITEMS.filter((item) => reached(item, stats)).map((item) => item.key),
  ...owned.filter((key) => BY_KEY.has(key)),
]);

/** Items earned through play that the save does not list yet. */
export const unlisted = (stats, owned = []) => ITEMS.filter((item) => item.stat && reached(item, stats) && !owned.includes(item.key));

/** A complete, valid look. Anything unknown (old saves, other players' data) falls back to the plain start. */
export function normalizeLook(raw) {
  const look = raw && typeof raw === 'object' ? raw : {};
  const colour = (part, fallback) => (Number.isInteger(look[part]) && look[part] >= 0 && look[part] < COLOURS[part] ? look[part] : fallback);
  const oneOf = (value, list, fallback) => (list.includes(value) ? value : fallback);
  return {
    skin: colour('skin', 1),
    hair: colour('hair', 0),
    shirt: colour('shirt', 0),
    g: oneOf(look.g, GENDERS, 'm'),
    w: oneOf(look.w, WEAPONS, 'sword'),
    t: oneOf(look.t, idsIn('t'), 1),
    o: oneOf(look.o, idsIn('o'), 'rags'),
    b: oneOf(look.b, idsIn('b'), ''),
    h: oneOf(look.h, idsIn('h'), ''),
  };
}

/** Whether `value` can be put in `slot` by a player who owns `have`. */
export const canWear = (have, slot, value) => (OPTIONAL.includes(slot) && value === '') || have.has(keyOf(slot, value));

/** The most advanced piece the player owns in every slot, keeping body and colours. */
export function bestLook(raw, have) {
  const look = normalizeLook(raw);
  for (const slot of SLOTS) {
    const best = itemsIn(slot).filter((item) => have.has(item.key)).pop();
    if (best) look[slot] = best.id;
  }
  return look;
}
