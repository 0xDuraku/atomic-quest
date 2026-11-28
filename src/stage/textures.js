/** Scenery textures, all painted in code. */
import { Pix, canvasOf, between, pick, rnd, reseed } from './pix.js';

const LEATHER = ['#271619', '#46271f', '#6e3f27', '#996036'];

/* ---- scenery ---- */
export const PINE = [['#07151d', '#0c2429', '#123a35', '#1d5540', '#2f7348'], ['#081320', '#0d2234', '#143647', '#1e4f55', '#2c6a5e'], ['#101a18', '#1a2d20', '#284527', '#3e6330', '#5e843a'], ['#0a1230', '#12234a', '#1c3a66', '#2a5c80', '#4a8fa0']];
export function pine(v) {
  reseed(101 + v);
  const p = new Pix(72, 112), shades = PINE[v % PINE.length];
  p.poly([[32, 88], [40, 88], [42, 111], [30, 111]], LEATHER);
  for (let tier = 0; tier < 6; tier++) {
    const top = 2 + tier * 14, bottom = top + 28, half = 11 + tier * 4.6, pts = [[36, top]];
    for (let i = 0; i <= 6; i++) pts.push([36 + half - (i * half) / 3, bottom + (i % 2 ? -5 : between(0, 3))]);
    p.poly(pts, shades, 0.35);
    for (let i = 0; i < half * 2.4; i++) {
      const x = 36 + between(-half, half) * 0.85, y = between(top + 12, bottom - 2);
      if (p.get(x | 0, y | 0)) p.rect(x, y, 2, 1, pick(x < 36 ? [shades[3], shades[4]] : [shades[0], shades[1]]));
    }
  }
  return p.outline('#050b12').canvas();
}
export function bush(v) {
  reseed(202 + v);
  const p = new Pix(48, 32), shades = PINE[v % PINE.length];
  [[14, 21, 12, 10], [33, 22, 13, 9], [24, 15, 13, 11]].forEach(([x, y, rx, ry]) => p.ball(x, y, rx, ry, shades));
  for (let i = 0; i < 70; i++) { const x = between(3, 45) | 0, y = between(5, 29) | 0; if (p.get(x, y)) p.rect(x, y, 2, 1, pick([shades[4], shades[3], shades[1]])); }
  return p.outline('#050b12').canvas();
}
export function tuft(v, flower) {
  reseed(303 + v);
  const p = new Pix(24, 18);
  for (let i = 0; i < 12; i++) { const x = between(5, 18); p.line(x, 17, x + between(-5, 5), between(4, 12), pick(['#1c4a37', '#2d6a43', '#448b4a', '#6aa850'])); }
  if (flower) for (let i = 0; i < 4; i++) { const x = between(5, 18), y = between(3, 10); p.rect(x, y, 2, 2, flower); p.set(x, y, '#fff3c8'); }
  return p.canvas();
}
export function mushrooms(caps = ['#176c78', '#2fb2b0', '#7ef2da', '#dcfff2']) {
  reseed(404);
  const p = new Pix(28, 22);
  [[8, 13, 6], [18, 9, 8], [23, 16, 4]].forEach(([x, y, r]) => { p.rect(x - 1, y, 3, 20 - y, '#cfe8e0'); p.ball(x, y, r, r * 0.65, caps); });
  return p.outline('#06222a').canvas();
}
export function noiseTile(w, h, colours, painter, seed = 505) {
  reseed(seed);
  const cv = canvasOf(w, h), g = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = pick(colours); g.fillRect(x, y, 1, 1); }
  painter?.(g);
  return cv;
}
export const stoneTile = () => noiseTile(64, 64, ['#3b3d55', '#40425b', '#363850'], (g) => {
  for (let row = 0; row < 5; row++) {
    const y = row * 13;
    g.fillStyle = '#1b1c2d'; g.fillRect(0, y, 64, 2);
    for (let x = (row % 2) * 9 - 18; x < 64; x += between(15, 23) | 0) {
      g.fillRect(x, y, 2, 13); g.fillStyle = '#61637e'; g.fillRect(x + 2, y + 2, 11, 1);
      g.fillStyle = '#2a2b40'; g.fillRect(x + 3, y + 10, 10, 2); g.fillStyle = '#1b1c2d';
    }
  }
  for (let i = 0; i < 50; i++) { g.fillStyle = pick(['#29503f', '#356046', '#525470']); g.fillRect(between(0, 62), between(0, 62), 2, 1); }
});
export const woodTile = () => noiseTile(32, 32, ['#5a3322', '#633a26', '#552f20'], (g) => {
  for (let x = 0; x < 32; x += 8) { g.fillStyle = '#2b160f'; g.fillRect(x, 0, 1, 32); g.fillStyle = '#8a5634'; g.fillRect(x + 1, 0, 1, 32); }
  for (let i = 0; i < 22; i++) { g.fillStyle = pick(['#3b1f14', '#7a4a2d']); g.fillRect(between(0, 30), between(0, 28), 1, between(2, 6)); }
});
export const clothTile = () => noiseTile(64, 64, ['#b97f55', '#c0875a', '#b0784f'], (g) => {
  for (let x = 0; x < 64; x += 16) { g.fillStyle = '#8e4a3c'; g.fillRect(x, 0, 6, 64); g.fillStyle = '#e0ac72'; g.fillRect(x + 7, 0, 1, 64); g.fillStyle = '#764034'; g.fillRect(x + 5, 0, 1, 64); }
  g.fillStyle = '#6d6a7c'; g.fillRect(22, 36, 11, 10); g.fillStyle = '#e8d6ac';
  for (let i = 22; i < 33; i += 3) { g.fillRect(i, 35, 1, 2); g.fillRect(i, 45, 1, 2); }
});

export function glowTexture(inner, outer) {
  const cv = canvasOf(64, 64), g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return cv;
}
export function flameFrame(f) {
  const p = new Pix(32, 48); reseed(400 + f * 13);
  const tongue = (cx, base, height, half, ramp) => {
    for (let y = 0; y < height; y++) {
      const k = y / height, w = half * Math.sin(Math.PI * (0.18 + 0.82 * (1 - k) * 0.82)) * (1 - k * 0.55);
      const sway = Math.sin(k * 5 + f * 1.05 + cx) * 3.2 * k;
      for (let x = -w; x <= w; x++) p.set(cx + x + sway + (rnd() - 0.5), base - y, ramp[Math.abs(x) > w * 0.62 ? 0 : 1]);
    }
  };
  tongue(16, 46, 38 + (f % 3) * 3, 12, ['#b8261c', '#e8561c']);
  tongue(10, 46, 22 + ((f + 1) % 3) * 4, 6, ['#e8561c', '#ff8a22']);
  tongue(22, 46, 24 + ((f + 2) % 3) * 4, 6, ['#e8561c', '#ff8a22']);
  tongue(16, 46, 26 + (f % 2) * 4, 8, ['#ff8a22', '#ffc23c']);
  tongue(16, 46, 15 + (f % 3) * 2, 5, ['#ffd85e', '#fff2b8']);
  return p.canvas();
}

/* ---- buildings and cloth ---- */
export const plasterTile = () => noiseTile(64, 64, ['#cdb897', '#c4ae8d', '#d6c2a0'], (g) => {
  g.fillStyle = '#4a2a1c';
  [0, 30, 61].forEach((y) => g.fillRect(0, y, 64, 3)); [0, 20, 42, 61].forEach((x) => g.fillRect(x, 0, 3, 64));
  for (let i = 0; i < 28; i++) { g.fillRect(3 + i, 58 - i, 2, 2); g.fillRect(60 - i, 28 - i, 2, 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = pick(['#a89272', '#e2d0b0']); g.fillRect(between(0, 62), between(0, 62), 2, 1); }
}, 606);
export const roofTile = (base, dark, light) => noiseTile(64, 64, [base], (g) => {
  for (let row = 0; row < 8; row++) for (let x = (row % 2) * 5 - 10; x < 64; x += 10) {
    g.fillStyle = dark; g.fillRect(x, row * 8 + 6, 10, 2); g.fillRect(x, row * 8, 1, 8);
    g.fillStyle = light; g.fillRect(x + 2, row * 8 + 1, 6, 1);
  }
}, 707);
export function windowPane() {
  const cv = canvasOf(24, 28), g = cv.getContext('2d');
  g.fillStyle = '#3a2016'; g.fillRect(0, 0, 24, 28);
  g.fillStyle = '#ffcf6a'; g.fillRect(3, 3, 18, 22);
  g.fillStyle = '#fff0b8'; g.fillRect(4, 4, 7, 9);
  g.fillStyle = '#3a2016'; g.fillRect(11, 3, 2, 22); g.fillRect(3, 13, 18, 2);
  return cv;
}
/* a round leafy tree for the village */
export function oak(v) {
  reseed(808 + v);
  const p = new Pix(80, 100), shades = [['#0f241c', '#1c3f28', '#2e6034', '#4a8640', '#78ac4e'], ['#2a1830', '#53284a', '#8a3c58', '#c05c66', '#ec9080']][v % 2];
  p.poly([[35, 60], [45, 60], [49, 99], [31, 99]], LEATHER);
  p.line(40, 70, 26, 56, LEATHER[1], 3); p.line(41, 68, 56, 54, LEATHER[2], 3);
  [[40, 30, 27, 24], [20, 46, 18, 15], [60, 46, 18, 15], [40, 52, 22, 15], [27, 24, 15, 13], [55, 25, 15, 13]].forEach(([x, y, rx, ry]) => p.ball(x, y, rx, ry, shades));
  for (let i = 0; i < 420; i++) { const x = between(3, 77) | 0, y = between(5, 68) | 0; if (p.get(x, y)) p.rect(x, y, 2, 2, pick(x + y < 80 ? [shades[4], shades[3]] : [shades[0], shades[1], shades[2]])); }
  return p.outline('#0a0d16').canvas();
}
export function banner() {
  reseed(909);
  const p = new Pix(32, 56), red = ['#4a0e22', '#7c182e', '#b02a3a', '#dc4a48'];
  p.poly([[2, 3], [30, 3], [30, 52], [16, 42], [2, 52]], red, 0.12);
  p.rect(0, 0, 32, 4, '#c98a1e'); p.rect(0, 0, 32, 1, '#ffe08a');
  p.poly([[16, 10], [23, 22], [16, 34], [9, 22]], ['#a8701a', '#e2a834', '#ffdc74']);
  p.poly([[16, 16], [20, 22], [16, 28], [12, 22]], red);
  return p.outline('#1a0610').canvas();
}
export function cloudPuff(v) {
  reseed(1000 + v);
  const p = new Pix(96, 40), shades = ['#8f93c4', '#b7bbe0', '#dfe2f6', '#ffffff'];
  for (let i = 0; i < 9; i++) p.ball(between(18, 78), between(20, 30), between(10, 20), between(7, 13), shades);
  return p.canvas();
}
export function floatingRock(v) {
  reseed(1100 + v);
  const p = new Pix(80, 72), rock = ['#1c1730', '#322a4c', '#4c426a', '#6e6490'];
  p.poly([[6, 22], [74, 22], [60, 40], [52, 38], [46, 62], [38, 70], [30, 48], [20, 44]], rock, 0.4);
  p.ball(40, 22, 36, 9, ['#143a30', '#235a3c', '#3c8248', '#6aa854']);
  for (let i = 0; i < 6; i++) { const x = between(14, 66), h = between(6, 15); p.poly([[x, 20 - h], [x + 5, 21], [x - 5, 21]], PINE[0]); }
  return p.outline('#0a0814').canvas();
}

/* ---- sky ---- */
export function skyTexture(mood) {
  reseed(5);
  const cv = canvasOf(640, 256), g = cv.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 256);
  [0, 0.5, 0.78, 1].forEach((stop, i) => sky.addColorStop(stop, mood.sky[i]));
  g.fillStyle = sky; g.fillRect(0, 0, 640, 256);
  for (let i = 0; i < mood.stars; i++) { g.fillStyle = `rgba(235,238,255,${between(0.2, 1)})`; const s = rnd() > 0.96 ? 2 : 1; g.fillRect(between(0, 640) | 0, between(0, 190) | 0, s, s); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${mood.cloud},${mood.stars > 200 ? 0.1 : 0.2})`; g.fillRect(between(-60, 640), between(110, 215), between(60, 190), between(2, 6)); }
  return cv;
}
export function orb(kind) {
  reseed(12);
  const p = new Pix(40, 40);
  if (kind === 'moon') {
    p.ball(20, 20, 18, 18, ['#c9c3dc', '#e7e0ea', '#fbf3e2', '#fffaf0']);
    [[13, 14, 4], [26, 23, 5], [17, 28, 3], [27, 11, 2]].forEach(([x, y, r]) => p.ball(x, y, r, r, ['#bdb5d2', '#d3cbe0'], 0.5, 0.7));
  } else p.ball(20, 20, 18, 18, ['#ffd27a', '#ffe6a0', '#fff4c8', '#fffdf0']);
  return p.canvas();
}
export function ridge(colour, edge, jag, base, seed) {
  reseed(seed);
  const cv = canvasOf(512, 128), g = cv.getContext('2d'); let y = base;
  for (let x = 0; x < 512; x += 2) {
    y = Math.max(8, Math.min(112, y + between(-jag, jag) + (base - y) * 0.025));
    g.fillStyle = colour; g.fillRect(x, y, 2, 128 - y); g.fillStyle = edge; g.fillRect(x, y, 2, 2);
  }
  return cv;
}

/* ---- ground ---- one 40 by 40 unit plane per place */
const SIZE = 1024, WORLD = 40;
const at = (x, z) => [(x / WORLD + 0.5) * SIZE, (z / WORLD + 0.5) * SIZE];
function speckle(g, shades) {
  for (let y = 0; y < SIZE; y += 2) for (let x = 0; x < SIZE; x += 2) {
    const n = Math.sin(x * 0.021) + Math.cos(y * 0.027) + Math.sin((x + y) * 0.011) + rnd() * 1.7;
    g.fillStyle = shades[n > 1.8 ? 0 : n > 0.6 ? 1 : n > -0.5 ? 2 : 3];
    g.fillRect(x, y, 2, 2);
  }
}
function blades(g, colours, count) {
  for (let i = 0; i < count; i++) { const x = between(0, SIZE) | 0, y = between(0, SIZE) | 0; g.fillStyle = pick(colours); g.fillRect(x, y, 1, between(2, 6)); g.fillRect(x + 2, y + 1, 1, between(1, 4)); }
}
function patch(g, x, z, rx, rz, rim, colours) {
  const [px, py] = at(x, z), a = rx / WORLD * SIZE, b = rz / WORLD * SIZE;
  for (let j = -b - 8; j < b + 8; j += 2) for (let i = -a - 8; i < a + 8; i += 2) {
    const d = (i * i) / (a * a) + (j * j) / (b * b) + (rnd() - 0.5) * 0.28;
    if (d < 1) { g.fillStyle = d > 0.82 ? rim : pick(colours); g.fillRect(px + i, py + j, 2, 2); }
  }
}
function dots(g, colours, count, [x0, x1, z0, z1]) {
  for (let i = 0; i < count; i++) { const [px, py] = at(between(x0, x1), between(z0, z1)); g.fillStyle = pick(colours); g.fillRect(px, py, 2, 2); }
}
function pebbles(g, count) {
  for (let i = 0; i < count; i++) {
    const [px, py] = at(between(-5, 5), between(-1, 11)), w = between(2, 5) | 0;
    g.fillStyle = '#33281f'; g.fillRect(px, py + 2, w + 1, w); g.fillStyle = pick(['#7c685a', '#6b5a50', '#857468']);
    g.fillRect(px + 1, py, w - 1, w); g.fillRect(px, py + 1, w + 1, w - 2);
  }
}
/* irregular paving stones inside an area given as a test function */
function paving(g, inside, colours, mortar, [w, h]) {
  let row = 0;
  for (let y = 0; y < SIZE; y += h, row++) for (let x = -(row % 2) * (w / 2) - between(0, 6); x < SIZE;) {
    const wide = Math.round(w * between(0.75, 1.3)), wx = ((x + wide / 2) / SIZE - 0.5) * WORLD, wz = ((y + h / 2) / SIZE - 0.5) * WORLD;
    if (inside(wx, wz)) {
      g.fillStyle = mortar; g.fillRect(x, y, wide, h);
      g.fillStyle = pick(colours); g.fillRect(x + 2, y + 2, wide - 3, h - 3);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 3, y + 2, wide - 6, 2);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 3, y + h - 4, wide - 5, 2);
      if (rnd() > 0.8) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + between(4, wide - 8), y + between(4, h - 8), 4, 2); }
    }
    x += wide;
  }
}
const GROUNDS = {
  camp(g) {
    speckle(g, ['#2c5b45', '#244e40', '#1e4139', '#193632']); blades(g, ['#3d7550', '#4f8a56', '#142c2b'], 5200);
    const dirt = (x, z, rx, rz) => patch(g, x, z, rx, rz, '#3a4031', ['#5b4536', '#665040', '#524034', '#5f4a3a']);
    dirt(-1.4, 0.7, 4.6, 2.9);
    for (let i = 0; i <= 14; i++) dirt(0.5 + i * 0.28 + Math.sin(i * 0.6) * 0.5, 1.6 + i * 0.75, 1.5, 0.9);
    dirt(3.6, 0.9, 2.4, 1.5); pebbles(g, 90); dots(g, ['#d9c36a', '#c98fc0', '#8fc4e8', '#e8e2c8'], 260, [-13, 13, -8, 10]);
  },
  village(g) {
    speckle(g, ['#3a6a48', '#315c40', '#294e3a', '#224232']); blades(g, ['#4d8652', '#62a058', '#1a3428'], 3600);
    const inside = (x, z) => (x / 7.4) ** 2 + ((z + 0.4) / 4.4) ** 2 < 1 + (rnd() - 0.5) * 0.18 || (Math.abs(x - 1 - Math.sin(z * 0.4)) < 2.1 && z > 0) || (Math.abs(z + 3.2) < 0.9 && Math.abs(x) < 13);
    paving(g, inside, ['#80707a', '#8e7e80', '#71636e', '#948486'], '#3a2e36', [18, 13]);
    dots(g, ['#e9cf6c', '#e890b0', '#e8e2c8'], 240, [-13, 13, -8, 10]);
  },
  forest(g) {
    speckle(g, ['#1f5258', '#1a444e', '#143642', '#0f2a36']); blades(g, ['#2f7c70', '#47a088', '#0c202c'], 5600);
    const path = (x, z, rx, rz) => patch(g, x, z, rx, rz, '#252c40', ['#3a3550', '#433c58', '#34304a']);
    path(-1.2, 0.8, 4.4, 2.6);
    for (let i = 0; i <= 14; i++) path(0.5 - i * 0.12 + Math.sin(i * 0.5) * 0.8, 1.6 + i * 0.75, 1.4, 0.9);
    path(3.6, 0.9, 2.4, 1.4);
    dots(g, ['#7ef2da', '#b690ff', '#dcfff2', '#6fd6ff'], 420, [-13, 13, -9, 10]);
  },
  fortress(g) {
    speckle(g, ['#5c5878', '#54506e', '#4a4664', '#423e5a']);
    paving(g, () => true, ['#6c6890', '#76729a', '#625e84', '#7e7aa0'], '#2a2640', [40, 30]);
    const [x0, y0] = at(-5.8, -0.55), [x1, y1] = at(6.2, 2.15);
    g.fillStyle = '#6d1730'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let i = 0; i < 900; i++) { g.fillStyle = pick(['#7e1c36', '#5c1228', '#861f3a']); g.fillRect(between(x0, x1), between(y0, y1), 3, 2); }
    g.fillStyle = '#e2a834'; [y0 + 4, y1 - 9].forEach((y) => g.fillRect(x0, y, x1 - x0, 4)); [x0 + 4, x1 - 9].forEach((x) => g.fillRect(x, y0, 4, y1 - y0));
    for (let x = x0 + 26; x < x1 - 20; x += 26) { g.fillRect(x, y0 + 12, 6, 2); g.fillRect(x, y1 - 15, 6, 2); }
  },
};
export function groundTexture(place) {
  reseed(33);
  const cv = canvasOf(SIZE, SIZE);
  GROUNDS[place](cv.getContext('2d'));
  return cv;
}
