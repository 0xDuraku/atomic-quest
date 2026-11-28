/** One attack per weapon: a leap and a slash, an arrow, or a spell. Stronger weapons look grander. */
import * as THREE from 'three';
import { discard } from './kit.js';
import { Pix } from './pix.js';
import { HERO_SIZE } from './hero.js';
import { glowTexture } from './textures.js';
import { ATTACKS } from '../items.js';

const ease = (k) => 1 - (1 - k) ** 3;
const lerp = THREE.MathUtils.lerp;
const HERO_HEIGHT = 2.5;

/* colour of each weapon tier (wood, iron, crystal), brighter than white so that it blooms */
const GLOW = {
  sword: [[1.5, 1.05, 0.6], [1.5, 2.1, 3], [0.45, 2.3, 3]],
  bow: [[2.4, 1.9, 1.1], [2, 2.5, 3.2], [0.8, 3.1, 3.8]],
  staff: [[1.4, 2.9, 0.8], [0.8, 1.8, 3.6], [2.7, 1.2, 3.7]],
};

function slashArt() {
  const p = new Pix(64, 64);
  for (let a = -1.9; a < 1.2; a += 0.012) {
    const w = Math.sin((a + 1.9) / 3.1 * Math.PI) * 7;
    for (let r = 28 - w; r < 28; r += 0.6) p.set(30 + Math.cos(a) * r, 32 + Math.sin(a) * r, r > 25 ? '#ffffff' : '#b4cce0');
  }
  return p.canvas();
}
function arrowArt() {
  const p = new Pix(28, 9);
  p.line(2, 4, 21, 4, '#d8c9a0');
  p.poly([[19, 0], [28, 4.5], [19, 9]], ['#c3cee0', '#ffffff']);
  p.line(1, 1, 5, 4, '#ff8a86'); p.line(1, 7, 5, 4, '#ff8a86'); p.line(4, 1, 8, 4, '#ff8a86'); p.line(4, 7, 8, 4, '#ff8a86');
  return p.canvas();
}
/* a ring of runes seen from above */
function circleArt() {
  const p = new Pix(96, 96), c = 48;
  const ring = (r, step = 0.01) => { for (let a = 0; a < Math.PI * 2; a += step) p.rect(c + Math.cos(a) * r, c + Math.sin(a) * r, 2, 2, '#ffffff'); };
  ring(45); ring(39); ring(18);
  for (let i = 0; i < 3; i++) {
    const at = (k) => [c + Math.cos((k / 3) * Math.PI * 2 + i * 0.52) * 38, c + Math.sin((k / 3) * Math.PI * 2 + i * 0.52) * 38];
    if (i < 2) for (let k = 0; k < 3; k++) p.line(...at(k), ...at(k + 1), '#d0d8ff');
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; p.rect(c + Math.cos(a) * 42 - 1, c + Math.sin(a) * 42 - 1, 3, i % 2 ? 3 : 2, '#ffffff'); }
  return p.canvas();
}

/**
 * `stage` lends the engine's tools: home positions, textures (actors), timed(), effect(), additive(),
 * spawn(), burst() and shake().
 */
export function createAttacks({ home, actors, timed, effect, additive, spawn, burst, shake }) {
  const art = { slash: slashArt(), arrow: arrowArt(), circle: circleArt(), orb: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)') };
  const unit = HERO_HEIGHT / HERO_SIZE[1];
  /* where a pixel of the hero's picture is in the world */
  const onHero = (x, y) => new THREE.Vector3(home.hero.x + (x - HERO_SIZE[0] / 2) * unit, (HERO_SIZE[1] - y) * unit, home.hero.z + 0.1);
  const target = () => new THREE.Vector3(home.foe.x - 0.45, 1.45, home.foe.z + 0.4);
  const picture = (canvas, colour, w, h, at, extra) => effect(new THREE.PlaneGeometry(w, h),
    additive({ map: actors.tex(canvas), color: new THREE.Color(...colour), fog: false, ...extra }), at.x, at.y, at.z);
  const spark = (at, colour, size = 0.06, life = 0.4) => spawn({
    kind: 'spark', x: at.x + (Math.random() - 0.5) * 0.25, y: at.y + (Math.random() - 0.5) * 0.25, z: at.z, vy: (Math.random() - 0.5) * 0.4, life, size, c: colour,
  });
  const recoil = (pose, u, strength = 1) => { pose.foeX += (Math.sin(u * 38) * 0.18 * (1 - u) + (1 - u) * 0.3) * strength; pose.foeGlow += (1 - u) * 2.6; };

  /* leap to the monster, cut, leap back */
  function sword(tier, colour) {
    const to = home.foe.x - 2.1, hit = ATTACKS.sword.hit;
    let cuts = null;
    timed(1.35, (k, p) => {
      const t = k * 1.35;
      if (t < 0.2) p.heroPose = 'ready';
      else if (t < hit) { const u = (t - 0.2) / (hit - 0.2); p.heroPose = 'ready'; p.heroX = lerp(home.hero.x, to, ease(u)); p.heroY += Math.sin(u * Math.PI) * 0.7; }
      else if (t < 0.95) {
        const u = (t - hit) / (0.95 - hit), at = new THREE.Vector3(home.foe.x - 0.4, 1.5, home.foe.z + 0.5);
        if (!cuts) {
          cuts = Array.from({ length: tier === 3 ? 2 : 1 }, () => picture(art.slash, colour, 3.4, 3.4, at));
          burst(at.x + 0.1, at.y, at.z - 0.1, colour, 25 + tier * 20, 3.2 + tier * 0.6);
          shake(0.14 + tier * 0.05);
        }
        p.heroPose = 'strike'; p.heroX = to;
        cuts.forEach((cut, i) => {
          const late = Math.max(0, u - i * 0.22);
          cut.material.opacity = i && u < 0.22 ? 0 : 1 - late;
          cut.rotation.z = i ? -2.1 + ease(late) * 1.3 : 0.5 - ease(late) * 1.3;
          cut.scale.setScalar((0.55 + tier * 0.18) + late * 0.4);
        });
        recoil(p, u, 0.7 + tier * 0.15);
      } else {
        const u = (t - 0.95) / 0.4;
        cuts?.forEach((cut) => { cut.visible = false; });
        p.heroX = lerp(to, home.hero.x, ease(u)); p.heroY += Math.sin(u * Math.PI) * 0.5;
      }
    }, { kind: 'fight', done: () => cuts?.forEach(discard) });
  }

  /* draw, release, and the arrow flies; the crystal bow looses three */
  function bow(tier, colour) {
    const hit = ATTACKS.bow.hit, loose = 0.45, from = onHero(56, 29), arrows = [];
    let struck = false;
    timed(1.35, (k, p) => {
      const t = k * 1.35;
      if (t < loose) {
        p.heroPose = 'ready';
        if (Math.random() < 0.15 + tier * 0.2) spark(onHero(61, 29), colour, 0.05, 0.3);
      } else if (t < hit) {
        const u = (t - loose) / (hit - loose), to = target();
        p.heroPose = 'strike';
        if (!arrows.length) {
          const spread = tier === 3 ? [0, 0.75, -0.55] : [0];
          for (const lift of spread) arrows.push({ lift, mesh: picture(art.arrow, colour, 1.15 + tier * 0.12, 0.37 + tier * 0.04, from) });
        }
        for (const arrow of arrows) {
          const before = arrow.mesh.position.clone();
          arrow.mesh.position.lerpVectors(from, to, u);
          arrow.mesh.position.y += Math.sin(u * Math.PI) * (arrow.lift + 0.12);
          arrow.mesh.rotation.z = Math.atan2(arrow.mesh.position.y - before.y, Math.max(0.01, arrow.mesh.position.x - before.x));
          for (let i = 0; i < tier + 1; i++) spark(arrow.mesh.position.clone().lerp(before, Math.random()), colour, 0.045 + tier * 0.008, 0.25 + tier * 0.08);
        }
      } else {
        const u = (t - hit) / (1.35 - hit), to = target();
        if (!struck) { struck = true; arrows.forEach((a) => { a.mesh.visible = false; }); burst(to.x, to.y, to.z, colour, 20 + tier * 22, 3 + tier * 0.7); shake(0.1 + tier * 0.05); }
        p.heroPose = u < 0.35 ? 'strike' : '';
        recoil(p, u, 0.5 + tier * 0.2);
      }
    }, { kind: 'fight', done: () => arrows.forEach((a) => discard(a.mesh)) });
  }

  /* a circle of runes under the monster, a gathering orb, then the spell lands */
  function staff(tier, colour) {
    const hit = ATTACKS.staff.hit, cast = 0.6, length = 1.6, size = 2.2 + tier * 0.5;
    const circle = effect(new THREE.PlaneGeometry(size, size), additive({ map: actors.tex(art.circle), color: new THREE.Color(...colour), opacity: 0, fog: false }), home.foe.x, 0.07, home.foe.z + 0.1);
    circle.rotation.x = -Math.PI / 2;
    const orb = picture(art.orb, colour, 1, 1, onHero(49, 9), { opacity: 0 });
    let pillar = null;
    timed(length, (k, p) => {
      const t = k * length;
      circle.rotation.z = t * 2.4;
      circle.material.opacity = Math.min(1, t * 3) * Math.min(1, (length - t) * 2.5);
      circle.scale.setScalar(0.4 + ease(Math.min(1, t / cast)) * 0.6);
      if (t < cast) {
        const u = t / cast, at = onHero(49, 9);
        p.heroPose = 'ready'; p.heroY += u * 0.12;
        orb.position.copy(at); orb.material.opacity = u; orb.scale.setScalar(0.3 + u * (0.6 + tier * 0.25));
        if (Math.random() < 0.3 + tier * 0.2) {
          const a = Math.random() * Math.PI * 2;
          spawn({ kind: 'spark', x: at.x + Math.cos(a) * 0.7, y: at.y + Math.sin(a) * 0.7, z: at.z, vx: -Math.cos(a) * 2, vy: -Math.sin(a) * 2, life: 0.32, size: 0.05, c: colour });
        }
      } else if (t < hit) {
        const u = (t - cast) / (hit - cast), to = target();
        p.heroPose = 'strike';
        orb.position.lerpVectors(onHero(52, 26), to, u * u);
        orb.position.y += Math.sin(u * Math.PI) * 0.9;
        for (let i = 0; i < tier + 2; i++) spark(orb.position, colour, 0.06, 0.35);
      } else {
        const u = (t - hit) / (length - hit);
        if (!pillar) {
          orb.position.copy(target());
          pillar = effect(new THREE.CylinderGeometry(size * 0.32, size * 0.32, 5.5, 24, 1, true), additive({ map: actors.tex(actors.beam()), color: new THREE.Color(...colour), fog: false }), home.foe.x, 2.75, home.foe.z);
          burst(home.foe.x - 0.2, 1.3, home.foe.z + 0.4, colour, 30 + tier * 25, 3 + tier * 0.8);
          if (tier === 3) for (let i = 0; i < 24; i++) spawn({ kind: 'spark', x: home.foe.x + (Math.random() - 0.5) * 2.4, y: 3.4 + Math.random() * 1.2, z: home.foe.z + 0.4, vy: -4 - Math.random() * 2, life: 0.7, size: 0.1, c: colour });
          shake(0.12 + tier * 0.06);
        }
        p.heroPose = u < 0.3 ? 'strike' : '';
        orb.scale.setScalar(1 + u * (2 + tier)); orb.material.opacity = Math.max(0, 1 - u * 2.2);
        pillar.material.opacity = (1 - u) * (0.35 + tier * 0.1); pillar.scale.set(1 - u * 0.5, 1, 1 - u * 0.5);
        recoil(p, u, 0.4 + tier * 0.2);
      }
    }, { kind: 'fight', done: () => { [circle, orb, pillar].forEach((m) => m && discard(m)); } });
  }

  const moves = { sword, bow, staff };
  /** `look` must be complete (see normalizeLook). */
  return (look) => moves[look.w](look.t, GLOW[look.w][look.t - 1]);
}
