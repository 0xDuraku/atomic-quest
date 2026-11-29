/**
 * The player's character, drawn in layers: back item, quiver, hair, legs, clothes, head, head item,
 * then the weapon with the arms that hold it. 64 by 68 pixels, facing right.
 * Frames 0-3 breathe; pose 'ready' prepares an attack and 'strike' releases it.
 * Pose 'tired' is the idle stance at low HP: slumped, heavy-eyed and sweating.
 */
import { Pix, ramp, mix, reseed, between } from './pix.js';

export const SKINS = ['#ffd9b3', '#f2bd94', '#d1946a', '#9c6444'];
export const HAIRS = ['#2b2238', '#7a4a2e', '#e0a93e', '#c8465a', '#4f8ff7', '#e9e6f7'];
/** Fabric colours. The first one means "as made": green leaves, brown rags and blue cloth on the other outfits. */
export const SHIRTS = ['#4f8ff7', '#e0556a', '#3fae72', '#8b5cf6', '#f08c38', '#4a4766', '#4f8ff7'];

export const HERO_SIZE = [64, 68];

export const INK = '#120a16';
export const LEATHER = ['#271619', '#46271f', '#6e3f27', '#996036'];
export const STEEL = ['#4b5670', '#8793ab', '#c3cee0', '#f2f7ff'];
const PANTS = ['#17152a', '#25243f', '#363a59', '#4a5274'];
const CRYSTAL = ['#17507f', '#2a93c8', '#78e0ff', '#eafdff'];
const RED = ['#430f24', '#6d1730', '#9c243c', '#c93a4a', '#ee6a5c'];
const TRIM = ['#8a5a14', '#c98a1e', '#f2bd3a', '#ffe68a'];
const LEAF = ['#123320', '#1f5a2e', '#2f8238', '#5fae44', '#a2da66'];
const SACK = ['#2a1d18', '#473126', '#69492f', '#8d6a45'];
const MAIL = ['#242a3e', '#394360', '#566180', '#7b86a6'];
const WHITE = ['#5f6884', '#97a3bc', '#d3dcea', '#ffffff'];
const WOOD = ['#35200f', '#5e3b1e', '#8a5c30', '#bd8d52'];

/* ===== BEHIND THE BODY ===== */
function cape(p, X, Y, wave) {
  p.poly([[X + 5, 27 + Y], [X + 19, 27 + Y], [X + 20, 42 + Y], [X + 15, 57], [X + 9, 53], [X + 3 - wave, 62], [X - 6 - wave, 56 - wave], [X, 38 + Y]], RED, 0.16);
  p.line(X + 3, 34 + Y, X - 2 - wave, 56 - wave, RED[0]); p.line(X + 8, 36 + Y, X + 5, 55, RED[1]);
  p.line(X - 5 - wave, 56 - wave, X + 2 - wave, 61, '#e7b84e');
}
function butterfly(p, X, Y, wave) {
  const pink = ['#4a1260', '#8a2a98', '#d252c4', '#ff9ade'], teal = ['#12386e', '#1f6cae', '#3ac2d8', '#a4f4ee'];
  const f = wave;
  p.poly([[X + 9, 32 + Y], [X + 3, 17 + Y], [X - 5 + f, 6 - f / 2], [X - 15 + f, 5], [X - 19 + f, 12], [X - 16 + f, 23 + Y], [X - 8, 30 + Y], [X + 2, 34 + Y]], pink, 0.08);
  p.poly([[X + 8, 35 + Y], [X - 4, 34 + Y], [X - 14 + f, 38], [X - 15 + f, 46 + f / 2], [X - 9, 52], [X - 2, 49], [X + 5, 43 + Y]], teal, 0.08);
  for (const [x, y] of [[-17 + f, 11], [-14 + f, 21], [-6 + f, 7]]) p.line(X + 7, 32 + Y, X + x, y + Y, pink[0]);
  for (const [x, y] of [[-13 + f, 40], [-8, 50]]) p.line(X + 6, 36 + Y, X + x, y, teal[0]);
  for (const [x, y, r] of [[-13 + f, 10, 2.5], [-8 + f, 18, 1.8], [-10, 43, 2.2]]) p.ball(X + x, y + Y, r, r, ['#ffd9f2', '#ffffff']);
  for (const [x, y] of [[-17 + f, 15], [-2 + f, 10], [-13 + f, 47]]) p.rect(X + x, y + Y, 2, 2, '#ffe98a');
}
function lightWings(p, X, Y, wave) {
  const gold = ['#b87a1e', '#eeb94a', '#ffe39a', '#fffbe6'];
  const at = (x, y, lift = 0) => [X + x + (lift ? wave : wave / 2), y + Y - (lift ? wave : 0)];
  const tips = [at(-18, 3, 1), at(-20, 13, 1), at(-19, 23), at(-16, 32), at(-12, 40), at(-4, 46)];
  /* the outline of the wing: smooth along the top, one scallop per long feather below */
  const edge = [at(9, 25), at(2, 15), at(-8, 6, 1), tips[0], at(-13, 11, 1), tips[1], at(-12, 19), tips[2], at(-10, 28), tips[3], at(-7, 35), tips[4], at(-1, 39), tips[5], at(5, 40), at(9, 35)];
  p.poly(edge, gold, 0.05);
  for (const [x, y] of tips) { p.line(X + 7, 30 + Y, x + 2, y, gold[3]); p.line(X + 7, 32 + Y, x + 3, y + 2, gold[1]); }
  /* the short feathers near the shoulder */
  p.poly([at(9, 25), at(2, 17), at(-7, 11, 1), at(-5, 18), at(-9, 21), at(-3, 25), at(-6, 30), at(2, 32), at(9, 34)], ['#f4d070', '#ffeeb8', '#fff8dc', '#ffffff']);
  for (const [x, y] of [[-7, 21], [-4, 30], [-5, 12]]) p.line(X + 6, 29 + Y, X + x + 2, y + Y, gold[1]);
}
const BACK = { cape, butterfly, light: lightWings };

function quiver(p, X, Y, tier) {
  const head = tier === 3 ? CRYSTAL[2] : '#e8e0d0';
  for (const [x, y] of [[0, 20], [3, 19], [-3, 23]]) { p.line(X + x, y + Y, X + x + 3, 28 + Y, WOOD[3]); p.rect(X + x - 1, y + Y, 3, 3, head); p.set(X + x, y - 1 + Y, '#c93a4a'); }
  p.poly([[X - 1, 27 + Y], [X + 5, 25 + Y], [X + 11, 43 + Y], [X + 5, 45 + Y]], LEATHER);
  p.line(X, 29 + Y, X + 5, 27 + Y, '#e7b84e'); p.line(X + 4, 42 + Y, X + 9, 40 + Y, LEATHER[3]);
}

/* ===== BODY SHAPE ===== shoulders, waist and hem, as offsets from X */
const SHAPES = { m: { sl: 6, sr: 19, wl: 6, wr: 20, hl: 5, hr: 22 }, f: { sl: 7, sr: 18, wl: 8, wr: 18, hl: 4, hr: 22 } };
const torso = (s, X, Y, hem = 49) => [[X + s.sl, 28 + Y], [X + s.sr, 28 + Y], [X + s.wr, 41 + Y], [X + s.hr, hem], [X + 15, hem - 2], [X + s.hl, hem], [X + s.wl, 41 + Y]];
const belt = (p, s, X, Y, colour, buckle) => { p.rect(X + s.wl, 40 + Y, s.wr - s.wl, 3, colour[1]); p.rect(X + s.wl, 40 + Y, s.wr - s.wl, 1, colour[3]); p.rect(X + 14, 40 + Y, 3, 3, buckle); p.set(X + 15, 41 + Y, colour[0]); };

/* ===== LEGS ===== */
function legShape(p, X, stride, upper, lower) {
  p.poly([[X + 7 - stride, 46], [X + 13 - stride / 2, 46], [X + 11 - stride, 60], [X + 6 - stride, 60]], upper);
  p.poly([[X + 13, 46], [X + 19, 46], [X + 19 + stride, 60], [X + 14 + stride, 60]], upper);
  if (lower) {
    p.poly([[X + 6.5 - stride, 53], [X + 12 - stride, 53], [X + 11 - stride, 60], [X + 6 - stride, 60]], lower);
    p.poly([[X + 13.5 + stride / 2, 53], [X + 19 + stride / 2, 53], [X + 19 + stride, 60], [X + 14 + stride, 60]], lower);
  }
}
function feet(p, X, stride, shades, top = 57) {
  p.poly([[X + 4 - stride, top], [X + 12 - stride, top], [X + 13 - stride, 65], [X + 4 - stride, 65]], shades);
  p.poly([[X + 14 + stride, top], [X + 20 + stride, top], [X + 24 + stride, 62], [X + 24 + stride, 65], [X + 14 + stride, 65]], shades);
}
function bareFeet(p, X, stride, skin) {
  p.poly([[X + 5 - stride, 59], [X + 11 - stride, 59], [X + 13 - stride, 65], [X + 5 - stride, 65]], skin);
  p.poly([[X + 14 + stride, 59], [X + 19 + stride, 59], [X + 23 + stride, 63], [X + 23 + stride, 65], [X + 14 + stride, 65]], skin);
  p.set(X + 11 - stride, 64, skin[0]); p.set(X + 21 + stride, 64, skin[0]);
}
const boots = (p, X, stride) => { feet(p, X, stride, LEATHER); p.rect(X + 4 - stride, 58, 8, 1, LEATHER[3]); p.rect(X + 14 + stride, 58, 6, 1, LEATHER[3]); };

/* leaves and sacking keep their own colour until the player picks a fabric colour */
const leavesOf = (look) => (look.shirt ? ramp(SHIRTS[look.shirt]) : LEAF);
const sackOf = (look) => (look.shirt ? ramp(mix(SHIRTS[look.shirt], SACK[2], 0.26)).slice(0, 4) : SACK);

/* a single leaf with its midrib, pointing from (x, y) towards (tx, ty) */
function leaf(p, x, y, tx, ty, w, tone, shades = LEAF) {
  const mx = (x + tx) / 2, my = (y + ty) / 2, len = Math.hypot(tx - x, ty - y) || 1, nx = (-(ty - y) / len) * w, ny = ((tx - x) / len) * w;
  p.poly([[x, y], [mx + nx, my + ny], [tx, ty], [mx - nx, my - ny]], shades.slice(tone, tone + 3));
  p.line(x, y, tx, ty, shades[Math.min(4, tone + 3)]);
}

/* ===== OUTFITS ===== each has legs(), body(), and says how its arms and shoulder look */
const OUTFITS = {
  leaf: {
    legs(p, X, stride, c) { legShape(p, X, stride, c.skin); bareFeet(p, X, stride, c.skin); },
    body(p, s, X, Y, c) {
      p.poly(torso(s, X, Y, 47), c.skin);
      p.poly([[X + s.sl, 30 + Y], [X + (c.female ? s.sr : 14), 30 + Y], [X + s.wr, 37 + Y], [X + s.wr, 45 + Y], [X + s.wl, 45 + Y], [X + s.wl, 33 + Y]], c.leaves.slice(0, 4), 0.2);
      for (const [x, y, dx, tone] of [[8, 29, -2, 2], [12, 31, 1, 1], [17, c.female ? 29 : 34, 3, 2], [9, 35, -3, 1], [15, 36, 2, 2]]) leaf(p, X + x, y + Y, X + x + dx, y + 9 + Y, 3, tone, c.leaves);
      for (const [x, y, dx] of [[7, 41, -4], [10, 42, -2], [13, 41, 0], [16, 42, 2], [19, 41, 4]]) leaf(p, X + x, y + Y, X + x + dx, 53 + (x % 3), 3.2, x % 2 ? 1 : 2, c.leaves);
      p.line(X + s.wl, 41 + Y, X + s.wr, 41 + Y, '#6e4a24'); p.line(X + s.wl, 42 + Y, X + s.wr, 42 + Y, '#9a7038');
      p.ball(X + 15, 42 + Y, 1.6, 1.6, ['#d9571c', '#ffb52e', '#ffe98a']);
    },
    arm: (c) => ({ upper: c.skin[2], fore: c.skin[3] }),
    shoulder(p, X, Y, c) { leaf(p, X + 14, 30 + Y, X + 22, 33 + Y, 3, 1, c.leaves); },
  },
  rags: {
    legs(p, X, stride, c) {
      legShape(p, X, stride, c.skin);
      p.poly([[X + 7 - stride, 46], [X + 13 - stride / 2, 46], [X + 12 - stride, 55], [X + 10 - stride, 53], [X + 8 - stride, 56], [X + 6.5 - stride, 53]], c.sack, 0.25);
      p.poly([[X + 13, 46], [X + 19, 46], [X + 19 + stride / 2, 53], [X + 17 + stride / 2, 56], [X + 15 + stride / 2, 52], [X + 13.5, 54]], c.sack, 0.25);
      bareFeet(p, X, stride, c.skin);
    },
    body(p, s, X, Y, c) {
      p.poly([[X + s.sl, 28 + Y], [X + s.sr, 28 + Y], [X + s.wr, 41 + Y], [X + s.hr, 51], [X + 18, 47], [X + 15, 50], [X + 12, 46], [X + 9, 51], [X + 7, 47], [X + s.hl, 50], [X + s.wl, 41 + Y]], c.sack, 0.3);
      p.poly([[X + 11, 28 + Y], [X + 17, 28 + Y], [X + 14, 33 + Y]], c.skin);
      p.rect(X + 7, 33 + Y, 4, 4, '#8a7a4a'); p.rect(X + 15, 44, 4, 3, '#4f5a6e');
      for (const [x, y] of [[7, 32], [10, 37], [15, 43], [19, 46]]) p.set(X + x, y + Y, '#d8c9a0');
      p.line(X + s.wl, 41 + Y, X + s.wr, 41 + Y, '#c9ac72'); p.line(X + 15, 42 + Y, X + 16, 47 + Y, '#c9ac72'); p.line(X + 13, 42 + Y, X + 12, 45 + Y, '#a88a52');
    },
    arm: (c) => ({ upper: c.sack[2], fore: c.skin[3] }),
    shoulder(p, X, Y, c) { p.ball(X + 17, 30 + Y, 3, 2.8, c.sack); p.set(X + 15, 32 + Y, c.sack[0]); p.set(X + 18, 33 + Y, c.sack[2]); },
  },
  tunic: {
    legs(p, X, stride) { legShape(p, X, stride, PANTS); boots(p, X, stride); },
    body(p, s, X, Y, c) {
      p.poly(torso(s, X, Y, 50), c.shirt, 0.12);
      p.line(X + s.hl + 1, 49, X + 14, 47, '#e8d3a0'); p.line(X + 15, 47, X + s.hr - 1, 49, '#e8d3a0');
      belt(p, s, X, Y, LEATHER, '#e7b84e');
      p.line(X + 12, 30 + Y, X + 12, 39 + Y, c.shirt[0]); p.set(X + 14, 33 + Y, '#ffe08a'); p.set(X + 14, 36 + Y, '#ffe08a');
    },
    arm: (c) => ({ upper: c.shirt[2], fore: c.shirt[3] }),
    shoulder(p, X, Y, c) { p.ball(X + 17, 30 + Y, 3.6, 3.2, c.mantle); p.set(X + 16, 29 + Y, '#ffe08a'); p.set(X + 17, 29 + Y, '#e7b84e'); },
    scarf: true, satchel: true, mantle: true,
  },
  leather: {
    legs(p, X, stride) {
      legShape(p, X, stride, PANTS); feet(p, X, stride, LEATHER, 53);
      for (const y of [54, 59]) { p.rect(X + 5 - stride, y, 7, 1, LEATHER[3]); p.rect(X + 14 + stride, y, 7, 1, LEATHER[3]); p.set(X + 8 - stride, y, '#c9ccd8'); p.set(X + 17 + stride, y, '#c9ccd8'); }
    },
    body(p, s, X, Y, c) {
      p.poly(torso(s, X, Y, 50), c.shirt, 0.12);
      const hide = ['#3a1d14', '#64341d', '#925227', '#c27a3a'];
      p.poly([[X + s.sl, 28 + Y], [X + s.sr, 28 + Y], [X + s.wr, 41 + Y], [X + s.wl, 41 + Y]], hide);
      for (const [x, y] of [[s.wl, 42], [11, 42], [16, 42]]) p.poly([[X + x, y + Y], [X + x + 5, y + Y], [X + x + 4, 47 + Y], [X + x + 1, 48 + Y]], hide);
      p.line(X + s.sl + 1, 29 + Y, X + s.wr - 1, 39 + Y, LEATHER[0], 2);
      p.line(X + 12, 29 + Y, X + 15, 33 + Y, hide[3]); p.line(X + 18, 29 + Y, X + 15, 33 + Y, hide[3]);
      for (const [x, y] of [[9, 36], [13, 36], [17, 31], [17, 37]]) p.set(X + x, y + Y, '#ffe08a');
      belt(p, s, X, Y, LEATHER, '#c9ccd8');
    },
    arm: (c) => ({ upper: c.shirt[2], fore: '#925227', cuff: '#c27a3a' }),
    shoulder(p, X, Y) { p.ball(X + 17, 30 + Y, 4.4, 3.8, ['#3a1d14', '#64341d', '#925227', '#c27a3a']); p.line(X + 14, 32 + Y, X + 20, 32 + Y, LEATHER[0]); p.set(X + 17, 28 + Y, '#ffe08a'); },
    scarf: true, satchel: true, mantle: true,
  },
  iron: {
    legs(p, X, stride) {
      legShape(p, X, stride, MAIL, STEEL); feet(p, X, stride, STEEL, 59);
      p.ball(X + 9 - stride, 53, 2.8, 2.2, STEEL); p.ball(X + 17 + stride / 2, 53, 2.8, 2.2, STEEL);
    },
    body(p, s, X, Y, c) {
      p.poly(torso(s, X, Y, 49), MAIL);
      for (let y = 43; y < 49; y += 2) for (let x = s.wl + (y % 4 ? 1 : 2); x < s.hr - 1; x += 3) p.set(X + x, y + Y, MAIL[3]);
      p.poly([[X + s.sl, 28 + Y], [X + s.sr, 28 + Y], [X + s.wr, 36 + Y], [X + s.wr - 2, 41 + Y], [X + s.wl + 1, 41 + Y], [X + s.wl, 36 + Y]], STEEL);
      p.line(X + 13, 29 + Y, X + 13, 39 + Y, STEEL[0]); p.line(X + s.sl + 1, 29 + Y, X + 11, 29 + Y, STEEL[3]); p.line(X + s.sl + 1, 35 + Y, X + 11, 37 + Y, STEEL[3]);
      p.poly([[X + 11, 42 + Y], [X + 18, 42 + Y], [X + 17, 50], [X + 14, 52], [X + 12, 50]], c.shirt);
      p.line(X + 12, 49, X + 17, 49, '#e8d3a0');
      belt(p, s, X, Y, LEATHER, '#c9ccd8');
    },
    arm: () => ({ upper: MAIL[2], fore: STEEL[2], cuff: STEEL[3] }),
    shoulder(p, X, Y) { p.ball(X + 17, 30 + Y, 5, 4.2, STEEL); p.line(X + 13, 32 + Y, X + 21, 32 + Y, STEEL[0]); p.set(X + 17, 29 + Y, '#ffffff'); p.set(X + 15, 31 + Y, STEEL[0]); },
    mantle: true, collar: STEEL,
  },
  knight: {
    legs(p, X, stride) {
      legShape(p, X, stride, WHITE); feet(p, X, stride, WHITE, 58);
      for (const x of [X + 9 - stride, X + 17 + stride / 2]) { p.ball(x, 53, 3, 2.4, TRIM); p.set(x, 52, '#fff7d0'); }
      p.rect(X + 4 - stride, 58, 8, 1, TRIM[2]); p.rect(X + 14 + stride, 58, 7, 1, TRIM[2]);
    },
    body(p, s, X, Y, c) {
      p.poly(torso(s, X, Y, 48), WHITE);
      p.line(X + s.hl + 1, 47, X + 14, 45, TRIM[2]); p.line(X + 15, 45, X + s.hr - 1, 47, TRIM[2]);
      p.poly([[X + s.sl - 1, 28 + Y], [X + s.sr + 1, 28 + Y], [X + s.wr, 37 + Y], [X + s.wr - 2, 41 + Y], [X + s.wl + 1, 41 + Y], [X + s.wl, 36 + Y]], WHITE);
      p.line(X + s.sl, 28 + Y, X + s.wl + 1, 40 + Y, TRIM[2]); p.line(X + s.sr, 28 + Y, X + s.wr - 2, 40 + Y, TRIM[1]);
      p.poly([[X + 13, 30 + Y], [X + 17, 34 + Y], [X + 13, 38 + Y], [X + 9, 34 + Y]], TRIM);
      p.ball(X + 13, 34 + Y, 2.2, 2.2, [c.shirt[2], c.shirt[3], c.shirt[4]]); p.set(X + 12, 33 + Y, '#ffffff');
      p.poly([[X + 10, 42 + Y], [X + 19, 42 + Y], [X + 18, 54], [X + 15, 58], [X + 11, 54]], c.shirt, 0.08);
      p.line(X + 10, 43 + Y, X + 11, 53, TRIM[2]); p.line(X + 18, 43 + Y, X + 17, 53, TRIM[2]); p.line(X + 11, 54, X + 15, 57, TRIM[3]); p.line(X + 15, 57, X + 17, 54, TRIM[3]);
      p.poly([[X + 14, 45], [X + 17, 49], [X + 14, 53], [X + 11, 49]], TRIM); p.rect(X + 13, 48, 2, 2, '#fff7d0');
      belt(p, s, X, Y, TRIM, '#fff7d0');
    },
    arm: () => ({ upper: WHITE[1], fore: WHITE[2], cuff: TRIM[2] }),
    shoulder(p, X, Y) {
      p.poly([[X + 14, 29 + Y], [X + 11, 22 + Y], [X + 18, 26 + Y]], TRIM);
      p.ball(X + 17, 30 + Y, 6, 4.8, WHITE); p.line(X + 12, 33 + Y, X + 22, 33 + Y, TRIM[2]); p.line(X + 12, 34 + Y, X + 22, 34 + Y, TRIM[0]); p.ball(X + 17, 29 + Y, 1.8, 1.8, TRIM);
    },
    mantle: true, collar: TRIM,
  },
};

/* ===== HEAD ===== */
function longHair(p, X, Y, wave, hair) {
  p.poly([[X + 6, 9 + Y], [X + 14, 20 + Y], [X + 11, 29 + Y], [X + 11, 37 + Y], [X + 6, 45 + Y], [X + 6, 39 + Y], [X + 1 - wave, 45], [X - wave / 2, 34 + Y], [X + 1, 24 + Y], [X + 1, 14 + Y]], hair.slice(0, 4), 0.2);
  p.line(X + 4, 24 + Y, X + 2 - wave / 2, 38 + Y, hair[3]); p.line(X + 7, 28 + Y, X + 7, 37 + Y, hair[0]);
}
function head(p, X, Y, wave, c, blink, tired) {
  const { skin, hair, female } = c;
  p.ball(X + 14, 18 + Y, female ? 8.8 : 9.2, 9.6, [skin[1], skin[2], skin[2], skin[3]], 0.12, -0.7);
  if (tired && !blink) {
    /* heavy lids, a shadow under the eyes */
    p.rect(X + 16, 19 + Y, 3, 1, INK); p.rect(X + 21, 19 + Y, 2, 1, INK); p.rect(X + 17, 20 + Y, 2, 1, INK); p.set(X + 22, 20 + Y, INK);
    p.rect(X + 16, 21 + Y, 3, 1, mix(c.skinBase, '#4a2a6a', 0.45)); p.rect(X + 21, 21 + Y, 2, 1, mix(c.skinBase, '#4a2a6a', 0.45));
  } else if (blink) { p.rect(X + 16, 20 + Y, 3, 1, INK); p.rect(X + 21, 20 + Y, 2, 1, INK); }
  else {
    p.rect(X + 17, 18 + Y, 2, 3, INK); p.rect(X + 22, 18 + Y, 1, 3, INK); p.set(X + 17, 18 + Y, '#fff4e0');
    if (female) { p.set(X + 16, 17 + Y, INK); p.set(X + 23, 17 + Y, INK); }
  }
  if (tired) { p.rect(X + 19, 24 + Y, 2, 2, '#3a1020'); p.set(X + 18, 25 + Y, skin[0]); }
  else if (female) p.rect(X + 19, 24 + Y, 2, 1, mix(c.skinBase, '#c0304a', 0.62));
  else p.set(X + 20, 23 + Y, skin[1]);
  p.set(X + 16, 22 + Y, mix(c.skinBase, '#d8506a', female ? 0.55 : 0.4));
  p.ball(X + 12, 12 + Y, 11, 7.6, hair.slice(0, 5));
  p.ball(X + 7, 18 + Y, 5.4, 7.5, hair.slice(0, 5));
  if (female) {
    p.poly([[X + 12, 9 + Y], [X + 23, 11 + Y], [X + 25, 17 + Y], [X + 22, 15 + Y], [X + 20, 16 + Y], [X + 18, 13 + Y], [X + 13, 16 + Y]], hair.slice(0, 5), 0.2);
    p.poly([[X + 9, 14 + Y], [X + 15, 15 + Y], [X + 13, 23 + Y], [X + 15, 30 + Y], [X + 9, 25 + Y]], hair.slice(0, 5), 0.2);
    p.ball(X + 7, 10 + Y, 2.4, 2.4, ['#9c2140', '#e0556a', '#ffb0b8']); p.set(X + 7, 10 + Y, '#ffe98a');
  } else {
    p.poly([[X + 13, 9 + Y], [X + 24, 11 + Y], [X + 25, 17 + Y], [X + 21, 14 + Y], [X + 19, 17 + Y], [X + 16, 13 + Y], [X + 13, 17 + Y]], hair.slice(0, 5), 0.2);
    p.line(X + 3, 19 + Y, X - wave, 23 + Y, hair[2], 2);
  }
  p.line(X + 9, 7 + Y, X + 16, 6 + Y, hair[4]); p.line(X + 4, 11 + Y, X + 7, 8 + Y, hair[4]);
}

const HEADGEAR = {
  headband(p, X, Y, wave) {
    const cloth = ['#6d1730', '#a8243c', '#dc4458', '#ff8a86'];
    p.line(X + 4, 12 + Y, X + 14, 9 + Y, cloth[2], 2); p.line(X + 14, 9 + Y, X + 23, 12 + Y, cloth[2], 2); p.line(X + 5, 12 + Y, X + 14, 9 + Y, cloth[3]);
    p.poly([[X + 5, 12 + Y], [X - 4 - wave, 12 + wave], [X - 8 - wave, 16 + wave / 2], [X - 1, 15 + Y], [X + 5, 15 + Y]], cloth);
    p.line(X + 3, 15 + Y, X - 3 - wave, 21 + wave, cloth[1], 2);
    p.ball(X + 5, 13 + Y, 2, 2, cloth);
  },
  wizard(p, X, Y, wave) {
    const felt = ['#171036', '#2a1f60', '#443494', '#6a58c8'];
    p.poly([[X + 5, 11 + Y], [X + 23, 11 + Y], [X + 18, 4 + Y], [X + 13, 0], [X + 6, 0], [X - 1 - wave, 3 + wave / 2], [X + 7, 4 + Y]], felt);
    p.ball(X + 14, 12 + Y, 14, 2.8, felt);
    p.line(X + 6, 9 + Y, X + 22, 9 + Y, TRIM[2], 2); p.rect(X + 15, 8 + Y, 4, 4, TRIM[3]); p.rect(X + 16, 9 + Y, 2, 2, '#e0405a');
    p.set(X + 12, 4 + Y, '#ffe98a'); p.rect(X + 11, 5 + Y, 3, 1, '#ffe98a'); p.set(X + 12, 6 + Y, '#ffe98a'); p.set(X + 6, 2 + Y, '#9fe8ff');
  },
  crown(p, X, Y) {
    p.poly([[X + 7, 4 + Y], [X + 19, 4 + Y], [X + 19, 8 + Y], [X + 7, 8 + Y]], TRIM);
    [[7, 0], [12, -1], [17, 0]].forEach(([x, y]) => p.poly([[X + x, 4 + Y], [X + x + 1.5, y + Y], [X + x + 3, 4 + Y]], TRIM));
    p.rect(X + 12, 5 + Y, 2, 2, '#e0405a'); p.set(X + 8, 6 + Y, '#6fd6ff'); p.set(X + 17, 6 + Y, '#6fd6ff'); p.set(X + 13, Y, '#fff7d0');
  },
};

function scarfOf(p, X, Y, wave, c) {
  const scarf = ramp(c.look.shirt === 4 ? '#2f9a96' : '#e08a24').slice(1);
  p.poly([[X + 5, 25 + Y], [X + 20, 25 + Y], [X + 21, 29 + Y], [X + 14, 31 + Y], [X + 6, 29 + Y]], scarf);
  p.poly([[X + 6, 26 + Y], [X - 4 - wave, 27 + wave], [X - 10 - wave, 33 + wave / 2], [X - 3 - wave, 31 + wave], [X + 6, 30 + Y]], scarf, 0.2);
  p.line(X + 7, 27 + Y, X + 19, 27 + Y, scarf[3]);
}
function satchel(p, X, Y) {
  p.line(X + 18, 29 + Y, X + 5, 41 + Y, LEATHER[2], 2);
  p.poly([[X + 1, 41 + Y], [X + 9, 41 + Y], [X + 10, 49 + Y], [X + 2, 49 + Y]], LEATHER);
  p.rect(X + 2, 42 + Y, 7, 2, LEATHER[3]); p.rect(X + 3, 39 + Y, 5, 2, '#d8c9a0'); p.set(X + 5, 45 + Y, '#e7b84e');
}

/* a drop of sweat running down beside the face */
function sweat(p, X, Y, frame) {
  const x = X + 26, y = 9 + Y + frame * 2;
  p.poly([[x + 1, y - 1], [x + 4, y + 4], [x - 1, y + 4]], ['#6fb8ff', '#bfe4ff']);
  p.ball(x + 1.5, y + 4.5, 2.2, 2, ['#3a7ad0', '#78b8ff', '#e4f4ff']);
}

/* ===== WEAPONS AND ARMS ===== */
function arm(p, from, hand, look, skin, bend = 1) {
  const mx = (from[0] + hand[0]) / 2, my = (from[1] + hand[1]) / 2 + bend;
  p.line(from[0], from[1], mx, my, look.upper, 5); p.line(mx, my, hand[0] - 2, hand[1] - 2, look.fore, 4);
  if (look.cuff) p.line(hand[0] - 4, hand[1] - 2, hand[0] - 2, hand[1], look.cuff, 3);
  p.ball(hand[0], hand[1], 2.6, 2.6, skin);
}
const sparkle = (p, x, y, colour = '#ffffff') => { p.set(x, y, '#ffffff'); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.set(x + dx, y + dy, colour); };

function sword(p, c, X, Y, pose) {
  const tier = c.look.t, blade = [null, WOOD, STEEL, CRYSTAL][tier];
  const hand = pose === 'strike' ? [X + 24, 34] : pose === 'ready' ? [X + 5, 22] : [X + 22, 40 + Y];
  const tip = pose === 'strike' ? [X + 37, 40] : pose === 'ready' ? [X - 12, 6] : [X + 36, 54 + Y];
  const gx = Math.sign(tip[0] - hand[0]), gy = Math.sign(tip[1] - hand[1]);
  p.line(hand[0], hand[1], tip[0], tip[1], blade[2], 2);
  p.line(hand[0] + 1, hand[1] - 1, tip[0], tip[1] - 1, blade[3]);
  if (tier === 1) { p.line(hand[0], hand[1] + 2, tip[0] - 2, tip[1] + 1, blade[1]); p.rect(Math.round((hand[0] + tip[0]) / 2), Math.round((hand[1] + tip[1]) / 2) + 1, 2, 1, blade[0]); }
  if (tier === 3) {
    p.line(hand[0], hand[1] + 2, tip[0] - 1, tip[1] + 1, blade[1]);
    for (const k of [0.45, 0.78, 1.04]) sparkle(p, Math.round(hand[0] + (tip[0] - hand[0]) * k), Math.round(hand[1] + (tip[1] - hand[1]) * k) - 3, '#78e0ff');
  }
  const guard = tier === 1 ? '#c9ac72' : '#e7b84e';
  p.line(hand[0] + gx * 3 - gy * 3, hand[1] + gy * 3 + gx * 3, hand[0] + gx * 3 + gy * 3, hand[1] + gy * 3 - gx * 3, guard, tier === 1 ? 1 : 2);
  if (tier === 3) p.ball(hand[0] + gx * 3, hand[1] + gy * 3, 2, 2, ['#9c2140', '#ff6a8a', '#ffd0dc']);
  arm(p, [X + 16, 30 + Y], hand, c.arm, c.skin);
}

function bow(p, c, X, Y, pose) {
  const tier = c.look.t, limb = [null, WOOD, STEEL, CRYSTAL][tier];
  const grip = pose === 'ready' ? [X + 31, 29] : pose === 'strike' ? [X + 32, 30] : [X + 25, 39 + Y];
  const [gx, gy] = grip, span = pose ? 18 : 17;
  const points = [[-6, -span], [-1, -span + 5], [2, -7], [1, 0], [2, 7], [-1, span - 5], [-6, span]].map(([x, y]) => [gx + x, gy + y]);
  const top = points[0], bottom = points.at(-1), nock = pose === 'ready' ? [X + 14, 28] : null;
  const string = tier === 3 ? '#c9f8ff' : '#e8e0d0';
  if (nock) { p.line(top[0], top[1], nock[0], nock[1], string); p.line(nock[0], nock[1], bottom[0], bottom[1], string); }
  else p.line(top[0], top[1], bottom[0], bottom[1], string);
  for (let i = 1; i < points.length; i++) p.line(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], limb[2], 2);
  for (let i = 1; i < 4; i++) p.line(points[i - 1][0] + 1, points[i - 1][1], points[i][0] + 1, points[i][1], limb[3]);
  p.rect(gx, gy - 3, 3, 7, tier === 1 ? '#c9ac72' : '#46271f'); p.rect(gx, gy - 3, 3, 1, '#e7b84e');
  if (tier > 1) for (const [x, y] of [top, bottom]) p.ball(x + 1, y + 1, 2, 2, tier === 3 ? CRYSTAL : TRIM);
  if (tier === 3) { sparkle(p, gx + 6, gy - 11, '#78e0ff'); sparkle(p, gx + 5, gy + 12, '#78e0ff'); }
  if (nock) {
    p.line(nock[0], nock[1], gx + 9, gy - 1, WOOD[3]);
    const tipColour = [null, '#c9ccd8', '#f2f7ff', '#78e0ff'][tier];
    p.poly([[gx + 8, gy - 4], [gx + 13, gy - 0.5], [gx + 8, gy + 2]], [tipColour, tipColour]);
    p.line(nock[0], nock[1] - 2, nock[0] + 3, nock[1], '#c93a4a'); p.line(nock[0], nock[1] + 1, nock[0] + 3, nock[1], '#c93a4a');
    /* the drawing hand comes back to the cheek, the other arm holds the bow out */
    arm(p, [X + 8, 31 + Y], [nock[0] + 1, nock[1] + 1], c.arm, c.skin, 3);
  } else if (pose === 'strike') arm(p, [X + 8, 31 + Y], [X + 8, 24], c.arm, c.skin, 4);
  arm(p, [X + 16, 30 + Y], [gx + 1, gy + 1], c.arm, c.skin);
}

function staff(p, c, X, Y, pose) {
  const tier = c.look.t;
  const hand = pose === 'ready' ? [X + 23, 25] : pose === 'strike' ? [X + 24, 33] : [X + 24, 38 + Y];
  const foot = pose === 'ready' ? [X + 17, 46] : pose === 'strike' ? [X + 15, 41] : [X + 23, 62];
  const head = pose === 'ready' ? [X + 30, 9] : pose === 'strike' ? [X + 33, 26] : [X + 25, 15 + Y];
  const [hx, hy] = head, wood = [null, WOOD, STEEL, ['#1c1440', '#38287a', '#5a46ac', '#9a86e8']][tier];
  p.line(foot[0], foot[1], hx, hy + 3, wood[2], 2); p.line(foot[0] + 1, foot[1], hx + 1, hy + 3, wood[1]);
  if (tier === 1) {
    p.line(hx, hy + 4, hx - 3, hy, wood[2], 2); p.line(hx - 3, hy, hx - 1, hy - 4, wood[2], 2); p.line(hx - 1, hy - 4, hx + 3, hy - 4, wood[3], 2);
    p.ball(hx + 1, hy, 2.6, 2.6, ['#1f5a2e', '#62b84e', '#d8f8a0']);
    leaf(p, hx - 3, hy + 3, hx - 8, hy + 1, 2, 2);
  } else if (tier === 2) {
    for (let a = 0; a < Math.PI * 2; a += 0.18) if (!(a > 4.4 && a < 5.0)) p.rect(Math.round(hx + Math.cos(a) * 5), Math.round(hy + Math.sin(a) * 5), 2, 2, a > 2.4 && a < 5.4 ? TRIM[3] : TRIM[1]);
    p.ball(hx + 1, hy + 1, 3, 3, ['#12307a', '#2a6ae0', '#8ac8ff', '#ffffff']);
  } else {
    p.line(hx - 4, hy + 6, hx - 6, hy, TRIM[2], 2); p.line(hx + 5, hy + 5, hx + 7, hy - 1, TRIM[2], 2);
    p.poly([[hx + 1, hy - 8], [hx + 6, hy - 1], [hx + 1, hy + 6], [hx - 4, hy - 1]], ['#6a1f9a', '#b45ae8', '#e8b0ff', '#ffffff']);
    p.line(hx + 1, hy - 7, hx + 1, hy + 5, '#ffffff');
    for (const [x, y] of [[-8, -5], [9, 4]]) p.poly([[hx + x, hy + y - 3], [hx + x + 2, hy + y], [hx + x, hy + y + 3], [hx + x - 2, hy + y]], CRYSTAL);
  }
  if (pose) {
    const glow = [null, '#a6e66a', '#8ac8ff', '#e8b0ff'][tier];
    for (let i = 0; i < 3 + tier * 2; i++) sparkle(p, Math.round(between(hx - 9, hx + 10)), Math.round(between(hy - 9, hy + 8)), glow);
  }
  arm(p, [X + 16, 30 + Y], hand, c.arm, c.skin);
  if (pose === 'ready') arm(p, [X + 9, 31 + Y], [X + 19, 38], c.arm, c.skin, 3);
}
const HELD = { sword, bow, staff };

/** `look` must be complete (see normalizeLook in ../items.js). */
export function drawHero(look, frame = 0, stance = '', blink = false) {
  reseed(11);
  const tired = stance === 'tired', pose = tired ? '' : stance;
  const p = new Pix(...HERO_SIZE), lift = pose ? 0 : [0, 0, 1, 1][frame] + (tired ? 1 : 0), wave = pose ? 3 : tired ? 0 : [0, 1, 2, 1][frame];
  const lean = look.w === 'sword' ? (pose === 'strike' ? 4 : pose === 'ready' ? -2 : 0) : pose ? -1 : 0;
  const X = 20 + lean, Y = lift, female = look.g === 'f';
  /* when tired the head hangs forward and the weapon sags */
  const HX = X + (tired ? 2 : 0), HY = Y + (tired ? 2 : 0);
  const outfit = OUTFITS[look.o], shape = SHAPES[look.g];
  const skinBase = SKINS[look.skin], shirt = ramp(SHIRTS[look.shirt]);
  const c = { look, female, skinBase, skin: ramp(skinBase).slice(1), hair: ramp(HAIRS[look.hair]), shirt, mantle: shirt.map((s) => mix(s, '#0a0a1e', 0.34)), leaves: leavesOf(look), sack: sackOf(look) };
  c.arm = outfit.arm(c);

  /* a short mantle where nothing else covers the back */
  if (outfit.mantle && look.b !== 'cape') p.poly([[X + 5, 27 + Y], [X + 19, 27 + Y], [X + 15, 40 + Y], [X + 9, 37 + Y], [X + 2 - wave, 42 + Y], [X + 1, 33 + Y]], c.mantle, 0.16);
  BACK[look.b]?.(p, X, Y, wave);
  if (look.w === 'bow') quiver(p, X, Y, look.t);
  if (female) longHair(p, HX, HY, wave, c.hair);
  outfit.legs(p, X, pose === 'strike' && look.w === 'sword' ? 4 : pose ? 2 : 0, c);
  outfit.body(p, shape, X, Y, c);
  if (outfit.satchel) satchel(p, X, Y);
  head(p, HX, HY, wave, c, blink, tired);
  HEADGEAR[look.h]?.(p, HX, HY, wave);
  if (outfit.scarf) scarfOf(p, X, Y, wave, c);
  if (outfit.collar) { p.poly([[X + 6, 26 + Y], [X + 19, 26 + Y], [X + 17, 30 + Y], [X + 8, 30 + Y]], outfit.collar); p.line(X + 8, 27 + Y, X + 17, 27 + Y, outfit.collar[3]); }
  /* the shoulder piece sits on top of the weapon arm */
  HELD[look.w](p, c, X, Y + (tired ? 1 : 0), pose);
  outfit.shoulder(p, X, Y, c);
  if (tired) sweat(p, HX, HY, frame);
  return p.outline(INK).canvas();
}
