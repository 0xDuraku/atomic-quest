/**
 * What the five attributes do. Pure, unit tested.
 *
 * An attribute grows with the XP of the quests that train it, and its rank (E to S) sets one effect.
 * Anything that depends on luck or on a rank is decided at check-in time and written on that entry,
 * so later rank ups never rewrite history:
 *   c: 1   critical hit, the monster loses 2 HP instead of 1
 *   sh: 1  the Spirit shield caught this slip: no HP lost and the monster does not heal
 *   g: n   bonus gold from Craft
 */
import { shiftDay } from './rules.js';

export const ATTR_KEYS = ['vit', 'ilm', 'fok', 'jiw', 'kar'];
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
/** Attribute XP at which each rank starts. */
export const RANK_XP = [0, 100, 300, 700, 1500, 3000];

/** The effect of every attribute, one value per rank. */
export const PERKS = {
  vit: [100, 115, 130, 150, 175, 200], /* maximum HP */
  ilm: [0, 0, 1, 1, 2, 2], /*            weapon skill level */
  fok: [0, 10, 15, 20, 25, 35], /*       critical hit chance, % */
  jiw: [0, 1, 1, 1, 2, 2], /*            shielded slips per 7 days */
  kar: [0, 10, 20, 30, 40, 50], /*       bonus gold, % */
};

export const SLIP_DAMAGE = 12;
export const MIN_HP = 10;
/** Below this share of the maximum HP the character looks worn out. */
export const TIRED_BELOW = 0.55;
export const SHIELD_DAYS = 7;

export function rankOf(xp) {
  let rank = 0;
  while (rank + 1 < RANK_XP.length && xp >= RANK_XP[rank + 1]) rank += 1;
  return rank;
}

/** Share of the way from this rank to the next one (1 at the highest rank). */
export function rankProgress(xp) {
  const rank = rankOf(xp);
  return rank === RANKS.length - 1 ? 1 : (xp - RANK_XP[rank]) / (RANK_XP[rank + 1] - RANK_XP[rank]);
}

/** The next rank that actually improves this attribute's effect, or null. */
export function nextUpgrade(key, xp) {
  const now = rankOf(xp);
  const rank = PERKS[key].findIndex((value, i) => i > now && value !== PERKS[key][now]);
  return rank < 0 ? null : { rank, left: RANK_XP[rank] - xp, value: PERKS[key][rank] };
}

/** All effects at once, from the XP of each attribute. */
export function perksOf(attr) {
  const value = (key) => PERKS[key][rankOf(attr[key] || 0)];
  return { maxHp: value('vit'), skill: value('ilm'), crit: value('fok'), shields: value('jiw'), gold: value('kar') };
}

/** The strongest attribute colours the aura, from rank D. A tie goes to the first in the list. */
export function auraOf(attr) {
  let key = ATTR_KEYS[0];
  for (const next of ATTR_KEYS) if ((attr[next] || 0) > (attr[key] || 0)) key = next;
  const rank = rankOf(attr[key] || 0);
  return rank ? { key, rank } : null;
}

export const goldBonus = (coins, percent) => Math.ceil((coins * percent) / 100);

/**
 * Shields already spent around `day`. Looking both ways keeps a check-in for yesterday
 * from slipping an extra shield into a week that already used its own.
 */
export function shieldsUsed(logOf, day) {
  let used = 0;
  for (let i = 1 - SHIELD_DAYS; i < SHIELD_DAYS; i++) {
    used += Object.values(logOf(shiftDay(day, i)) || {}).filter((entry) => entry?.s === 'slip' && entry.sh).length;
  }
  return used;
}

/** What a new check-in gets on top of its XP. `random` returns a number from 0 up to 1. */
export function checkInExtras(mode, xp, perks, { used = 0, random = Math.random } = {}) {
  if (mode === 'slip') return used < perks.shields ? { sh: 1 } : {};
  const extra = {};
  if (mode === 'resist' && random() * 100 < perks.crit) extra.c = 1;
  const gold = goldBonus(Math.floor(xp / 2), perks.gold);
  if (gold) extra.g = gold;
  return extra;
}

/** Health after the unshielded slips of the last week. */
export function health(maxHp, slips) {
  const hp = Math.max(MIN_HP, maxHp - slips * SLIP_DAMAGE);
  return { hp, tired: hp < maxHp * TIRED_BELOW };
}

/** One check-in against a monster: returns its new HP and whether it fell. */
export function strike(hp, entry, max) {
  if (entry.s === 'resist') {
    const left = hp - (entry.c ? 2 : 1);
    return left <= 0 ? { hp: max, killed: true } : { hp: left, killed: false };
  }
  return { hp: entry.s === 'slip' && !entry.sh ? Math.min(max, hp + 2) : hp, killed: false };
}
