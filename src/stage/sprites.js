/** Characters, monsters and interface icons, all original designs drawn in code. */
import { Pix, ramp, mix, reseed, between, pick } from './pix.js';

export const SKINS = ['#ffd9b3', '#f2bd94', '#d1946a', '#9c6444'];
export const HAIRS = ['#2b2238', '#7a4a2e', '#e0a93e', '#c8465a', '#4f8ff7', '#e9e6f7'];
export const SHIRTS = ['#4f8ff7', '#e0556a', '#3fae72', '#8b5cf6', '#f08c38', '#4a4766'];
export const FOE_COLORS = ['#8a45c8', '#d0506e', '#2f9f7a', '#d68a2c', '#3a8fd0'];
export const FOE_TYPES = 4;

export const HERO_SIZE = [64, 68];
export const FOE_SIZE = [72, 72];

const INK = '#120a16';
const LEATHER = ['#271619', '#46271f', '#6e3f27', '#996036'];
const PANTS = ['#17152a', '#25243f', '#363a59', '#4a5274'];
const STEEL = ['#4b5670', '#8793ab', '#c3cee0', '#f2f7ff'];
const CRYSTAL = ['#17507f', '#2a93c8', '#78e0ff', '#eafdff'];
const RED = ['#430f24', '#6d1730', '#9c243c', '#c93a4a', '#ee6a5c'];

/** What the character wears is decided by level (see the `gear.*` messages). */
export const gearOf = (level) => ({ cape: level >= 5, crystal: level >= 10, crown: level >= 20 });

const cache = new Map();
const cached = (key, draw) => {
  if (!cache.has(key)) cache.set(key, draw());
  return cache.get(key);
};

/* ===== THE TRAVELLER ===== frame 0-3 breathes; pose 'ready' or 'strike' swings the sword */
function drawHero(look, gear, frame, pose, blink) {
  reseed(11);
  const p = new Pix(...HERO_SIZE), lift = pose ? 0 : [0, 0, 1, 1][frame], wave = pose ? 3 : [0, 1, 2, 1][frame];
  const lean = pose === 'strike' ? 4 : pose === 'ready' ? -2 : 0;
  const X = 20 + lean, Y = lift;
  const skinBase = SKINS[look.skin] || SKINS[1], shirtBase = SHIRTS[look.shirt] || SHIRTS[0];
  const skin = ramp(skinBase).slice(1), hair = ramp(HAIRS[look.hair] || HAIRS[0]), shirt = ramp(shirtBase);
  const mantle = shirt.map((c) => mix(c, '#0a0a1e', 0.34));
  const scarf = ramp(look.shirt === 4 ? '#2f9a96' : '#e08a24').slice(1);
  const blade = gear.crystal ? CRYSTAL : STEEL;

  /* a long red cape from level 5, a short mantle before that */
  if (gear.cape) {
    p.poly([[X + 5, 27 + Y], [X + 19, 27 + Y], [X + 20, 42 + Y], [X + 15, 57], [X + 9, 53], [X + 3 - wave, 62], [X - 6 - wave, 56 - wave], [X, 38 + Y]], RED, 0.16);
    p.line(X + 3, 34 + Y, X - 2 - wave, 56 - wave, RED[0]); p.line(X + 8, 36 + Y, X + 5, 55, RED[1]);
    p.line(X - 5 - wave, 56 - wave, X + 2 - wave, 61, '#e7b84e');
  } else {
    p.poly([[X + 5, 27 + Y], [X + 19, 27 + Y], [X + 15, 40 + Y], [X + 9, 37 + Y], [X + 2 - wave, 42 + Y], [X + 1, 33 + Y]], mantle, 0.16);
  }
  /* legs and boots */
  const stride = pose === 'strike' ? 4 : 0;
  p.poly([[X + 7 - stride, 46], [X + 13 - stride / 2, 46], [X + 11 - stride, 60], [X + 6 - stride, 60]], PANTS);
  p.poly([[X + 13, 46], [X + 19, 46], [X + 19 + stride, 60], [X + 14 + stride, 60]], PANTS);
  p.poly([[X + 4 - stride, 57], [X + 12 - stride, 57], [X + 13 - stride, 65], [X + 4 - stride, 65]], LEATHER);
  p.poly([[X + 14 + stride, 57], [X + 20 + stride, 57], [X + 24 + stride, 62], [X + 24 + stride, 65], [X + 14 + stride, 65]], LEATHER);
  p.rect(X + 4 - stride, 58, 8, 1, LEATHER[3]); p.rect(X + 14 + stride, 58, 6, 1, LEATHER[3]);
  /* tunic, belt, trim */
  p.poly([[X + 6, 28 + Y], [X + 19, 28 + Y], [X + 20, 42 + Y], [X + 22, 50], [X + 15, 48], [X + 5, 50], [X + 6, 41 + Y]], shirt, 0.12);
  p.line(X + 6, 49, X + 14, 47, '#e8d3a0'); p.line(X + 15, 47, X + 21, 49, '#e8d3a0');
  p.rect(X + 6, 40 + Y, 14, 3, LEATHER[1]); p.rect(X + 6, 40 + Y, 14, 1, LEATHER[3]); p.rect(X + 14, 40 + Y, 3, 3, '#e7b84e'); p.set(X + 15, 41 + Y, LEATHER[0]);
  p.line(X + 12, 30 + Y, X + 12, 39 + Y, shirt[0]); p.set(X + 14, 33 + Y, '#ffe08a'); p.set(X + 14, 36 + Y, '#ffe08a');
  /* satchel with a journal */
  p.line(X + 18, 29 + Y, X + 5, 41 + Y, LEATHER[2], 2);
  p.poly([[X + 1, 41 + Y], [X + 9, 41 + Y], [X + 10, 49 + Y], [X + 2, 49 + Y]], LEATHER);
  p.rect(X + 2, 42 + Y, 7, 2, LEATHER[3]); p.rect(X + 3, 39 + Y, 5, 2, '#d8c9a0'); p.set(X + 5, 45 + Y, '#e7b84e');
  /* head */
  p.ball(X + 14, 18 + Y, 9.2, 9.6, skin, -0.35, -0.6);
  if (blink) { p.rect(X + 16, 20 + Y, 3, 1, INK); p.rect(X + 21, 20 + Y, 2, 1, INK); }
  else { p.rect(X + 17, 18 + Y, 2, 3, INK); p.rect(X + 22, 18 + Y, 1, 3, INK); p.set(X + 17, 18 + Y, '#fff4e0'); }
  p.set(X + 20, 23 + Y, skin[1]); p.set(X + 16, 22 + Y, mix(skinBase, '#d8506a', 0.4));
  p.ball(X + 12, 12 + Y, 11, 7.6, hair.slice(0, 5));
  p.ball(X + 7, 18 + Y, 5.4, 7.5, hair.slice(0, 5));
  p.poly([[X + 13, 9 + Y], [X + 24, 11 + Y], [X + 25, 17 + Y], [X + 21, 14 + Y], [X + 19, 17 + Y], [X + 16, 13 + Y], [X + 13, 17 + Y]], hair.slice(0, 5), 0.2);
  p.line(X + 9, 7 + Y, X + 16, 6 + Y, hair[4]); p.line(X + 4, 11 + Y, X + 7, 8 + Y, hair[4]);
  p.line(X + 3, 19 + Y, X - wave, 23 + Y, hair[2], 2);
  if (gear.crown) {
    const gold = ['#8a5a14', '#c98a1e', '#f2bd3a', '#ffe68a'];
    p.poly([[X + 7, 4 + Y], [X + 19, 4 + Y], [X + 19, 8 + Y], [X + 7, 8 + Y]], gold);
    [[7, 0], [12, -1], [17, 0]].forEach(([x, y]) => p.poly([[X + x, 4 + Y], [X + x + 1.5, y + Y], [X + x + 3, 4 + Y]], gold));
    p.rect(X + 12, 5 + Y, 2, 2, '#e0405a'); p.set(X + 8, 6 + Y, '#6fd6ff'); p.set(X + 17, 6 + Y, '#6fd6ff'); p.set(X + 13, Y, '#fff7d0');
  }
  /* scarf with a loose tail */
  p.poly([[X + 5, 25 + Y], [X + 20, 25 + Y], [X + 21, 29 + Y], [X + 14, 31 + Y], [X + 6, 29 + Y]], scarf);
  p.poly([[X + 6, 26 + Y], [X - 4 - wave, 27 + wave], [X - 10 - wave, 33 + wave / 2], [X - 3 - wave, 31 + wave], [X + 6, 30 + Y]], scarf, 0.2);
  p.line(X + 7, 27 + Y, X + 19, 27 + Y, scarf[3]);
  /* sword and sword arm */
  const hand = pose === 'strike' ? [X + 29, 34] : pose === 'ready' ? [X + 5, 22] : [X + 22, 40 + Y];
  const tip = pose === 'strike' ? [X + 43, 40] : pose === 'ready' ? [X - 12, 6] : [X + 36, 54 + Y];
  p.line(hand[0], hand[1], tip[0], tip[1], blade[2], 2);
  p.line(hand[0] + 1, hand[1] - 1, tip[0], tip[1] - 1, blade[3]);
  if (gear.crystal) p.line(hand[0], hand[1] + 2, tip[0] - 1, tip[1] + 1, blade[1]);
  const gx = Math.sign(tip[0] - hand[0]), gy = Math.sign(tip[1] - hand[1]);
  p.line(hand[0] + gx * 3 - gy * 3, hand[1] + gy * 3 + gx * 3, hand[0] + gx * 3 + gy * 3, hand[1] + gy * 3 - gx * 3, '#e7b84e', 2);
  const mx = (X + 17 + hand[0]) / 2, my = (31 + Y + hand[1]) / 2 + 1;
  p.line(X + 16, 30 + Y, mx, my, shirt[2], 5); p.line(mx, my, hand[0] - 2, hand[1] - 2, shirt[3], 4);
  p.ball(hand[0], hand[1], 2.6, 2.6, skin);
  /* shoulder clasp */
  p.ball(X + 17, 30 + Y, 3.6, 3.2, mantle); p.set(X + 16, 29 + Y, '#ffe08a'); p.set(X + 17, 29 + Y, '#e7b84e');
  return p.outline(INK).canvas();
}

export function heroCanvas(look, level, frame = 0, pose = '', blink = false) {
  const gear = gearOf(level), key = ['h', look.skin, look.hair, look.shirt, +gear.cape, +gear.crystal, +gear.crown, frame, pose, +blink].join('.');
  return cached(key, () => drawHero(look, gear, frame, pose, blink));
}

/* ===== MONSTERS ===== */
const bobOf = (frame) => [0, 1, 2, 1][frame];

/* a smoke creature with one glowing screen for an eye */
function shade(p, body, frame, color) {
  const bob = bobOf(frame), cold = color === 2 || color === 4;
  const screen = cold ? ['#9e5a1e', '#d9922c', '#ffd77a'] : ['#1e7f9e', '#35b9c9', '#7df0e6'];
  for (let i = 0; i < 6; i++) {
    const x = 17 + i * 8, len = 12 + (i % 3) * 4, s = Math.sin((frame + i) * 1.6) * 3;
    p.poly([[x - 5, 47 + bob], [x + 5, 47 + bob], [x + 1 + s, 49 + len + bob], [x - 1 + s, 49 + len + bob]], body.slice(0, 4), 0.2);
  }
  p.ball(36, 38 + bob, 24, 20, body);
  p.ball(18, 33 + bob, 9, 10, body); p.ball(55, 35 + bob, 10, 11, body); p.ball(37, 22 + bob, 14, 10, body);
  const horn = ['#4a3a55', '#7b667f', '#c4aeb4'];
  p.poly([[22, 22 + bob], [11, 5 + bob], [29, 17 + bob]], horn);
  p.poly([[44, 16 + bob], [58, 3 + bob], [52, 22 + bob]], horn);
  p.poly([[19, 25 + bob], [41, 27 + bob], [39, 47 + bob], [18, 45 + bob]], ['#0a0614']);
  p.poly([[21, 28 + bob], [38, 29 + bob], [37, 44 + bob], [20, 43 + bob]], screen);
  for (let row = 0; row < 4; row++) p.rect(23, 30 + ((row * 4 + frame) % 14) + bob, 4 + ((row * 5) % 9), 1, '#f3fffc');
  p.ball(30, 36 + bob, 3.4, 3.4, ['#101028', '#101028']); p.set(31, 34 + bob, '#ffffff');
  for (let i = 0; i < 7; i++) p.poly([[26 + i * 4, 51 + bob], [30 + i * 4, 51 + bob], [28 + i * 4, 55 + bob + (i % 2)]], ['#d8c7e8', '#fff3ff']);
  p.line(26, 50 + bob, 54, 50 + bob, '#0a0614');
  for (let i = 0; i < 26; i++) p.set(between(15, 58), between(18, 52) + bob, pick([body[4], mix(body[4], '#ffffff', 0.3)]));
}

/* a heavy ooze that squashes and stretches, with feelers and bubbles inside */
function ooze(p, body, frame) {
  const s = [0, 2, 3, 1][frame], cy = 46 + s / 2;
  /* feelers */
  for (const side of [-1, 1]) {
    const x = 36 + side * (13 + s / 2), top = 12 + s * 2 + side * (frame % 2);
    p.line(36 + side * 9, cy - 16, x + side * 5, top, body[2], 2);
    p.ball(x + side * 6, top, 4.5, 4.5, ['#2a93c8', '#78e0ff', '#eafdff']);
  }
  p.ball(36, 62, 31 + s, 7, body.slice(0, 4));
  p.ball(36, cy, 26 + s, 22 - s, body);
  p.ball(36, cy - 9 + s, 20, 16 - s / 2, body);
  p.ball(13, 58, 8, 7, body); p.ball(61, 59, 8, 6, body);
  /* shine and bubbles */
  p.ball(24, cy - 13, 6, 3.5, [body[4], '#fff4e0', '#ffffff'], -0.2, -0.4); p.rect(18, cy - 5, 2, 3, '#fff4e0');
  for (const [x, y, r] of [[19, cy + 9, 2.5], [54, cy - 3, 3], [50, cy + 11, 2], [27, cy + 14 - s, 1.5]]) { p.ball(x, y, r, r, [body[3], body[4], mix(body[4], '#ffffff', 0.4)]); p.set(x - 1, y - 1, '#ffffff'); }
  /* face */
  for (const x of [27, 43]) { p.ball(x + 1, cy - 5, 5, 6, ['#d9d0ea', '#ffffff']); p.ball(x + 3, cy - 4, 2.6, 3.4, [INK, INK]); p.set(x + 2, cy - 6, '#ffffff'); }
  p.line(21, cy - 13, 31, cy - 10, body[0], 2); p.line(41, cy - 10, 51, cy - 13, body[0], 2);
  p.poly([[27, cy + 4], [49, cy + 4], [44, cy + 11], [33, cy + 11]], ['#1a0716', '#3a0d22']);
  for (const x of [29, 36, 43]) p.poly([[x, cy + 4], [x + 4, cy + 4], [x + 2, cy + 8]], ['#fff3ff', '#d8c7e8']);
}

/* a hooded wraith carrying a lantern */
function wraith(p, body, frame) {
  const bob = bobOf(frame) * 2, sway = [-2, 0, 2, 0][frame];
  p.poly([[22, 28 + bob], [50, 28 + bob], [58, 56 + bob], [52 + sway, 69], [47, 58 + bob], [41 + sway, 70], [34, 59 + bob], [27 + sway, 68], [23, 57 + bob], [14 + sway, 63]], body.slice(0, 4), 0.22);
  p.ball(36, 33 + bob, 19, 12, body.slice(0, 4));
  p.ball(36, 19 + bob, 15, 16, body);
  p.poly([[26, 9 + bob], [36, 0 + bob], [47, 9 + bob]], body);
  p.ball(34, 23 + bob, 10, 11, ['#05030c', '#05030c', '#0d0718']);
  for (const x of [28, 37]) { p.ball(x + 1, 21 + bob, 3, 2.2, ['#ffb02a', '#ffe066', '#fffbd0']); p.set(x + 2, 21 + bob, '#7a2a08'); }
  p.line(28, 29 + bob, 40, 29 + bob, '#2a1a3a'); for (const x of [30, 33, 36, 39]) p.set(x, 30 + bob, '#e8ddf2');
  p.line(36, 34 + bob, 36, 52 + bob, body[0]); p.line(25, 36 + bob, 21, 55 + bob, body[0]); p.line(47, 36 + bob, 51, 53 + bob, body[4]);
  /* bony hand and lantern */
  const bone = ['#8a7a86', '#c9bcc4', '#f4ecf0'];
  p.line(22, 36 + bob, 10, 38 + bob, body[2], 5); p.line(11, 39 + bob, 7, 40 + bob, bone[1], 2);
  for (const d of [-2, 1, 4]) p.line(8, 40 + bob + d / 2, 4, 40 + bob + d, bone[2]);
  p.line(6, 42 + bob, 6 + sway / 2, 48 + bob, '#7b667f');
  p.poly([[1 + sway, 48 + bob], [12 + sway, 48 + bob], [11 + sway, 59 + bob], [2 + sway, 59 + bob]], ['#241a30', '#3d2f4a']);
  p.ball(6.5 + sway, 53.5 + bob, 4, 4.5, ['#d9571c', '#ff9d2e', '#ffe27a', '#fffbd6']);
  p.rect(1 + sway, 47 + bob, 12, 2, '#7b667f'); p.rect(2 + sway, 59 + bob, 10, 2, '#7b667f');
  /* the other hand reaches forward */
  p.line(50, 36 + bob, 61, 42 + bob, body[1], 5);
  for (const d of [-3, 0, 3]) p.line(61, 43 + bob, 67, 45 + bob + d, bone[1]);
}

/* a round winged imp */
function bat(p, body, frame) {
  const flap = [-9, -2, 7, -2][frame], bob = [2, 0, -2, 0][frame];
  const skin = body.slice(0, 4);
  for (const side of [-1, 1]) {
    const x = (d) => 36 + side * d;
    p.poly([[x(10), 32 + bob], [x(24), 14 + bob + flap], [x(35), 12 + bob + flap], [x(31), 28 + bob + flap / 2], [x(34), 40 + bob + flap / 3], [x(25), 37 + bob], [x(23), 49 + bob], [x(16), 42 + bob], [x(11), 46 + bob]], skin, 0.12);
    p.line(x(11), 33 + bob, x(24), 15 + bob + flap, body[4], 1); p.line(x(24), 15 + bob + flap, x(34), 40 + bob + flap / 3, body[0]); p.line(x(23), 16 + bob + flap, x(23), 48 + bob, body[0]);
    p.poly([[x(6), 24 + bob], [x(17), 6 + bob], [x(17), 28 + bob]], body);
    p.poly([[x(9), 23 + bob], [x(15), 12 + bob], [x(14), 25 + bob]], ['#8a3050', '#c85a72']);
  }
  p.ball(36, 37 + bob, 16, 17, body);
  p.ball(36, 45 + bob, 9, 8, [body[2], body[3], body[4]]);
  for (const x of [28, 40]) { p.ball(x + 2, 32 + bob, 4.5, 5, ['#d9571c', '#ffb52e', '#ffe98a']); p.rect(x + 2, 30 + bob, 2, 5, INK); p.set(x, 30 + bob, '#ffffff'); }
  p.line(26, 25 + bob, 34, 28 + bob, INK, 2); p.line(39, 28 + bob, 46, 25 + bob, INK, 2);
  p.poly([[28, 41 + bob], [45, 41 + bob], [41, 47 + bob], [32, 47 + bob]], ['#1a0716', '#3a0d22']);
  for (const x of [30, 39]) p.poly([[x, 41 + bob], [x + 4, 41 + bob], [x + 2, 47 + bob]], ['#fff3ff', '#d8c7e8']);
  for (const x of [29, 40]) p.poly([[x, 52 + bob], [x + 4, 52 + bob], [x + 3, 58 + bob], [x, 57 + bob]], skin);
  for (let i = 0; i < 40; i++) { const x = between(22, 50), y = between(22, 52) + bob; if (p.get(x, y) === body[2]) p.set(x, y, body[3]); }
}

const MONSTERS = [shade, ooze, wraith, bat];

export function foeCanvas(type, color, frame = 0) {
  return cached(['f', type, color, frame].join('.'), () => {
    reseed(91);
    const p = new Pix(...FOE_SIZE);
    MONSTERS[type % FOE_TYPES](p, ramp(FOE_COLORS[color % FOE_COLORS.length]), frame, color);
    return p.outline('#07030f').canvas();
  });
}

/* ===== INTERFACE ICONS ===== 20 by 20 */
const GOLD = ['#7a4a12', '#b8781c', '#e8ac34', '#ffdb74', '#fff3c4'];
const BLUE = ['#122a66', '#1f4ca8', '#3b7fe0', '#78b6ff'];
const GREEN = ['#12402c', '#1f7044', '#3fa860', '#8fdc88'];
const ROSE = ['#5a1030', '#9c2140', '#dc4458', '#ff8a86'];
const PAPER = ['#a8885a', '#d8bc88', '#f4e2b8', '#fff6dc'];

const ICONS = {
  sword(p) { p.line(7, 11, 16, 2, STEEL[2], 2); p.line(8, 11, 17, 2, STEEL[3]); p.line(7, 10, 15, 2, STEEL[1]); p.line(4, 9, 10, 15, GOLD[2], 2); p.line(3, 16, 6, 13, LEATHER[3], 2); p.ball(3, 17, 2, 2, GOLD); },
  scroll(p) { p.poly([[4, 3], [16, 3], [16, 17], [4, 17]], PAPER); p.ball(10, 3, 7.5, 2.2, PAPER); p.ball(10, 17, 7.5, 2.2, PAPER); for (const y of [7, 10, 13]) p.rect(6, y, y === 10 ? 6 : 8, 1, LEATHER[2]); },
  hero(p) { p.ball(10, 8, 6.5, 6.5, STEEL); p.rect(6, 8, 8, 4, INK); p.rect(7, 9, 2, 2, '#ffd77a'); p.rect(11, 9, 2, 2, '#ffd77a'); p.poly([[3, 14], [17, 14], [18, 19], [2, 19]], BLUE); p.rect(9, 1, 2, 4, ROSE[2]); p.rect(9, 15, 2, 2, GOLD[3]); },
  trophy(p) { p.poly([[5, 2], [15, 2], [14, 9], [11, 12], [9, 12], [6, 9]], GOLD); p.line(5, 3, 2, 5, GOLD[2]); p.line(2, 5, 5, 8, GOLD[2]); p.line(15, 3, 17, 5, GOLD[2]); p.line(17, 5, 14, 8, GOLD[2]); p.rect(9, 12, 2, 3, GOLD[1]); p.poly([[6, 15], [14, 15], [15, 18], [5, 18]], LEATHER); p.rect(7, 4, 1, 4, GOLD[4]); },
  book(p) { p.poly([[4, 2], [16, 2], [16, 18], [4, 18]], ROSE); p.rect(6, 2, 1, 16, ROSE[0]); p.rect(15, 3, 2, 14, PAPER[2]); p.rect(8, 6, 6, 1, GOLD[3]); p.rect(8, 13, 6, 1, GOLD[3]); p.ball(11, 9.5, 2, 2, GOLD); },
  coin(p) { p.ball(10, 10, 8, 8, GOLD); p.ball(10, 10, 5, 5, [GOLD[3], GOLD[2], GOLD[1]]); p.poly([[10, 6], [13, 10], [10, 14], [7, 10]], GOLD); },
  flame(p) { p.ball(10, 13, 6.5, 5.5, ['#9c2410', '#dc4a18', '#ff8a22']); p.poly([[4, 13], [9, 1], [12, 7], [14, 4], [16.5, 13]], ['#ff9a28', '#e8561c', '#c8341a']); p.ball(10, 14, 3.5, 4, ['#ffb42e', '#ffd85e', '#fff2b8']); p.poly([[8, 13], [10, 7], [12, 13]], ['#ffd85e', '#ffc23c']); },
  star(p) { p.poly([[10, 1], [12.6, 7], [19, 7.6], [14.2, 11.8], [16, 18.5], [10, 15], [4, 18.5], [5.8, 11.8], [1, 7.6], [7.4, 7]], GOLD); p.rect(9, 6, 2, 3, GOLD[4]); },
  shield(p) { p.poly([[3, 3], [10, 1], [17, 3], [16, 12], [10, 19], [4, 12]], GOLD); p.poly([[5, 5], [10, 3.5], [15, 5], [14, 11], [10, 16], [6, 11]], BLUE); p.poly([[10, 6], [12, 9], [10, 13], [8, 9]], GOLD); },
  heart(p) { p.ball(6.5, 7.5, 4.8, 4.8, ROSE); p.ball(13.5, 7.5, 4.8, 4.8, ROSE); p.poly([[2, 9], [18, 9], [10, 18]], [ROSE[2], ROSE[1], ROSE[0]]); p.rect(4, 5, 2, 2, '#ffd0cc'); },
  crown(p) { p.poly([[2, 5], [6, 9], [10, 2], [14, 9], [18, 5], [16, 16], [4, 16]], GOLD); p.rect(4, 14, 12, 3, GOLD[1]); p.ball(10, 11, 2, 2, ROSE); p.set(6, 12, BLUE[3]); p.set(14, 12, BLUE[3]); },
  bolt(p) { p.poly([[11, 1], [4, 11], [9, 11], [7, 19], [16, 7], [11, 7], [14, 1]], GOLD); },
  leaf(p) { p.poly([[17, 2], [18, 9], [13, 15], [6, 16], [4, 10], [9, 4]], GREEN); p.line(3, 18, 14, 6, GREEN[3]); p.line(9, 12, 14, 12, GREEN[0]); p.line(10, 11, 9, 7, GREEN[0]); },
  sound(p) { p.poly([[2, 7], [6, 7], [11, 2], [11, 18], [6, 13], [2, 13]], PAPER); p.line(13, 7, 14, 10, GOLD[3]); p.line(14, 10, 13, 13, GOLD[3]); p.line(15, 4, 18, 10, GOLD[3]); p.line(18, 10, 15, 16, GOLD[3]); },
  mute(p) { p.poly([[2, 7], [6, 7], [11, 2], [11, 18], [6, 13], [2, 13]], PAPER); p.line(13, 7, 18, 12, ROSE[2], 2); p.line(18, 7, 13, 12, ROSE[2], 2); },
  party(p) { p.ball(6.5, 7, 4, 4, ramp(SKINS[1]).slice(1)); p.ball(14, 8, 3.6, 3.6, ramp(SKINS[2]).slice(1)); p.ball(6.5, 4.5, 4.2, 2.6, LEATHER); p.ball(14, 5.8, 3.8, 2.4, ['#4a2410', '#9a5a1e', '#d89030']); p.poly([[1, 12], [12, 12], [12, 19], [1, 19]], BLUE); p.poly([[11, 13], [19, 13], [19, 19], [11, 19]], GREEN); },
  clock(p) { p.ball(10, 10, 8.5, 8.5, GOLD); p.ball(10, 10, 6, 6, ['#9fb4d8', '#d4e2f8', '#ffffff']); p.line(10, 10, 10, 5, INK); p.line(10, 10, 13, 12, INK); p.set(10, 10, ROSE[2]); },
};

const iconSprite = (name) => cached('i.' + name, () => {
  reseed(5);
  const p = new Pix(20, 20);
  (ICONS[name] || ICONS.star)(p);
  return p.outline(INK).canvas();
});

function stamp(canvas, source) {
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d').drawImage(source, 0, 0);
}
export const iconCanvas = (canvas, name) => stamp(canvas, iconSprite(name));
export const paintHero = (canvas, look, level) => stamp(canvas, heroCanvas(look, level));
export const paintFoe = (canvas, type, color) => stamp(canvas, foeCanvas(type, color));
