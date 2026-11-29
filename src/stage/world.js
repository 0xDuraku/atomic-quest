/**
 * The game's window into the scene. The 3D engine is loaded on demand; where WebGL is missing,
 * a still picture of the characters is drawn instead.
 */
import { heroCanvas, foeCanvas } from './sprites.js';
import { MOODS, timeOf } from './mood.js';

const QUALITY_KEY = 'atomic-quest-gfx';
const readQuality = () => { try { const q = localStorage.getItem(QUALITY_KEY); return q === 'full' || q === 'light' ? q : 'auto'; } catch (e) { return 'auto'; } };

let engine = null, quality = readQuality(), slow = false;

/* the stand-in picture: sky, ground and the two characters */
function drawStill(canvas) {
  const box = canvas.parentElement, w = Math.max(1, Math.round(box.clientWidth / 3)), h = Math.max(1, Math.round(box.clientHeight / 3));
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d'), info = World.info(), mood = MOODS[timeOf(World.hour())];
  const sky = g.createLinearGradient(0, 0, 0, h);
  [0, 0.45, 0.65, 0.78].forEach((stop, i) => sky.addColorStop(stop, mood.sky[i]));
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const ground = Math.round(h * 0.76);
  g.fillStyle = '#1e4139'; g.fillRect(0, ground, w, h - ground);
  g.imageSmoothingEnabled = false;
  const free = w - World.cover() / 3;
  const place = (sprite, x, tall) => g.drawImage(sprite, Math.round(x - sprite.width * tall / sprite.height / 2), Math.round(ground - tall + 3), Math.round(sprite.width * tall / sprite.height), Math.round(tall));
  const tall = Math.min(68, h * 0.55);
  if (info.aura) {
    const x = free * 0.3, y = ground - tall * 0.5, glow = g.createRadialGradient(x, y, 0, x, y, tall * 0.75);
    glow.addColorStop(0, info.aura.color + 'aa'); glow.addColorStop(1, info.aura.color + '00');
    g.fillStyle = glow; g.fillRect(x - tall, y - tall, tall * 2, tall * 2);
  }
  place(heroCanvas(info.look, 0, info.tired ? 'tired' : ''), free * 0.3, tall);
  if (info.foe) place(foeCanvas(info.foe.type, info.foe.color), free * 0.72, tall * 1.05);
}
function standIn(canvas) {
  const flat = canvas.cloneNode();
  canvas.replaceWith(flat);
  flat.classList.add('still');
  drawStill(flat);
  new ResizeObserver(() => drawStill(flat)).observe(flat.parentElement);
  setInterval(() => drawStill(flat), 700);
}

export const World = {
  focus: null,
  training: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  /* the game replaces these */
  info: () => ({ level: 1, streak: 0, look: {}, foe: null }),
  cover: () => 0,
  onSlow: () => {},
  hour: () => new Date().getHours(),

  quality: () => quality,
  /** What is actually in use: the player's choice, or the light version on a slow device. */
  lite: () => quality === 'light' || (quality === 'auto' && slow),
  setQuality(next) {
    quality = next === 'light' ? 'light' : 'full';
    try { localStorage.setItem(QUALITY_KEY, quality); } catch (e) {}
    engine?.resize();
  },

  async init(canvas) {
    try {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 is not available');
      const { createEngine } = await import('./engine.js');
      engine = createEngine(canvas, {
        info: () => this.info(),
        cover: () => this.cover(),
        hour: () => this.hour(),
        reduced: this.reduced,
        training: () => this.training,
        quality: () => (this.lite() ? 'light' : quality),
        tooSlow: () => { slow = true; engine?.resize(); this.onSlow(); },
        flash() {
          const box = canvas.parentElement;
          box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
        },
      });
      canvas.parentElement.classList.add('live');
    } catch (error) {
      console.warn('3D scene unavailable:', error);
      standIn(canvas);
    }
  },
  play(name, options) { engine?.play(name, options); },
  resize() { engine?.resize(); },
  /** Where `who` ('hero' or 'foe') is, in percent of the scene. */
  spot(who) { return engine?.spot(who) || { x: who === 'foe' ? 68 : 30, y: 40 }; },
};
