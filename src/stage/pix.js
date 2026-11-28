/** A tiny integer raster painter. Every sprite and texture in the game is drawn with it, no image files. */

let seed = 7;
/** Seeded randomness, so a sprite or a scene looks the same every time it is drawn. */
export const reseed = (value) => { seed = value; };
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const between = (a, b) => a + rnd() * (b - a);
export const pick = (list) => list[Math.floor(rnd() * list.length)];

export const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, k) => {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
};
/** Five shades of one colour, dark to light: shadows lean violet, highlights lean warm. */
export const ramp = (base) => [mix(base, '#0e0620', 0.72), mix(base, '#170c30', 0.5), mix(base, '#241546', 0.24), base, mix(base, '#fff0c4', 0.36)];

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  /* colour ramps go from dark to light; the light comes from the upper left */
  ball(cx, cy, rx, ry, shades, lx = -0.55, ly = -0.75) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v > 1) continue;
      const k = Math.max(0, Math.min(0.999, 0.52 + (u * lx + v * ly) * 0.62));
      this.set(x, y, shades[Math.floor(k * shades.length)]);
    }
  }
  poly(pts, shades, grain = 0) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let y = Math.floor(y0); y <= y1; y++) {
      const cuts = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], s = y + 0.5;
        if ((ay <= s && by > s) || (by <= s && ay > s)) cuts.push(ax + ((s - ay) / (by - ay)) * (bx - ax));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.round(cuts[i]); x < Math.round(cuts[i + 1]); x++) {
        const k = 1 - ((x - x0) / (x1 - x0 || 1) * 0.65 + (y - y0) / (y1 - y0 || 1) * 0.35) + (grain ? (rnd() - 0.5) * grain : 0);
        this.set(x, y, shades[Math.max(0, Math.min(shades.length - 1, Math.floor(k * shades.length)))]);
      }
    }
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
    for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), t, t, c);
  }
  outline(c) {
    const edge = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) === null && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) edge.push([x, y]);
    }
    edge.forEach(([x, y]) => this.set(x, y, c));
    return this;
  }
  canvas() {
    const cv = canvasOf(this.w, this.h), g = cv.getContext('2d'), img = g.createImageData(this.w, this.h);
    this.d.forEach((c, i) => { if (c) img.data.set([...rgb(c), 255], i * 4); });
    g.putImageData(img, 0, 0);
    return cv;
  }
}
