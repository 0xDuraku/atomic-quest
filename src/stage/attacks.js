/**
 * One attack per weapon: a leap and a slash, a charged arrow and its volley, or a spell.
 * Stronger weapons look grander. Wisdom adds a weapon skill after the attack, and Focus a critical hit.
 */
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

/* a four-pointed glint */
function starArt() {
  const p = new Pix(64, 64);
  p.poly([[32, 0], [35, 29], [64, 32], [35, 35], [32, 64], [29, 35], [0, 32], [29, 29]], ['#ffffff', '#ffffff']);
  p.ball(32, 32, 7, 7, ['#ffffff', '#ffffff']);
  return p.canvas();
}
/* the great sword of the sword skill, point down */
function bladeArt() {
  const p = new Pix(32, 80);
  p.poly([[10, 20], [22, 20], [22, 66], [16, 80], [10, 66]], ['#8fb4d8', '#dcecff']);
  p.rect(15, 22, 2, 50, '#ffffff');
  p.rect(3, 15, 26, 5, '#ffd25e'); p.rect(3, 19, 26, 1, '#b07a20'); p.rect(13, 5, 6, 10, '#8a5a2c');
  p.ball(16, 4, 4, 4, ['#d9571c', '#ffb52e', '#ffe98a']);
  return p.canvas();
}
/* a straight cut, thickest in the middle */
function cutArt() {
  const p = new Pix(96, 12);
  p.poly([[0, 6], [48, 0], [96, 6], [48, 12]], ['#b4cce0', '#ffffff']);
  p.line(4, 6, 92, 6, '#ffffff', 2);
  return p.canvas();
}
/* a burning rock */
function meteorArt() {
  const p = new Pix(32, 32);
  p.ball(16, 16, 14, 14, ['#6a2c20', '#a8482a', '#e07a30', '#ffc860']);
  for (const [x, y, x2, y2] of [[7, 12, 16, 17], [16, 17, 25, 13], [16, 17, 14, 27], [12, 5, 17, 10]]) p.line(x, y, x2, y2, '#fff0b0');
  return p.canvas();
}

/**
 * `stage` lends the engine's tools: home positions, textures (actors), timed(), effect(), additive(),
 * spawn(), burst() and shake().
 */
export function createAttacks({ home, actors, timed, effect, additive, spawn, burst, shake }) {
  const art = {
    slash: slashArt(), arrow: arrowArt(), circle: circleArt(), star: starArt(), blade: bladeArt(), cut: cutArt(), meteor: meteorArt(),
    orb: glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
  };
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

  /* ---- short-lived pieces that attacks and skills are made of ---- */
  const later = (delay, fn) => timed(delay, () => {}, { done: fn });
  /* shows `mesh` after `delay`, animates it for `length` seconds (u goes from 0 to 1), then removes it */
  function temp(mesh, length, step, delay = 0, end) {
    mesh.visible = false;
    timed(delay + length, (k) => {
      const t = k * (delay + length) - delay;
      if (t < 0) return;
      mesh.visible = true;
      step(Math.min(1, t / length), mesh);
    }, { done: () => { discard(mesh); end?.(); } });
  }
  /* an expanding ring, facing the camera or lying on the ground */
  function shockwave(at, colour, radius, { delay = 0, length = 0.4, flat = false } = {}) {
    /* a ring facing the camera is drawn over the ground, so that it stays whole */
    const mesh = effect(new THREE.RingGeometry(0.9, 1, 48), additive({ color: new THREE.Color(...colour), fog: false, depthTest: flat }), at.x, at.y, at.z);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    temp(mesh, length, (u) => { mesh.scale.setScalar(0.15 + ease(u) * radius); mesh.material.opacity = (1 - u) ** 1.4; }, delay);
  }
  function glint(at, colour, size, { delay = 0, length = 0.3, turn = 0 } = {}) {
    const mesh = picture(art.star, colour, size, size, at);
    temp(mesh, length, (u) => { mesh.scale.setScalar(0.3 + ease(u) * 0.8); mesh.rotation.z = turn + u * 0.7; mesh.material.opacity = 1 - u * u; }, delay);
  }
  /* a column of light on the ground */
  function column(x, colour, radius, { delay = 0, length = 0.55, strength = 0.5 } = {}) {
    const mesh = effect(new THREE.CylinderGeometry(radius, radius, 6, 24, 1, true), additive({ map: actors.tex(actors.beam()), color: new THREE.Color(...colour), fog: false }), x, 3, home.foe.z);
    temp(mesh, length, (u) => { mesh.material.opacity = (1 - u) * strength; mesh.scale.set(1 - u * 0.5, 1, 1 - u * 0.5); }, delay);
  }
  /* the moment something lands on the monster */
  function bang(delay, at, colour, power) {
    glint(at, colour, 1.6 + power * 1.4, { delay });
    shockwave(at, colour, 0.8 + power, { delay });
    later(delay, () => { burst(at.x, at.y, at.z, colour, Math.round(14 + power * 20), 2.4 + power); shake(0.05 + power * 0.09); });
  }
  /* something that flies from `from` to `to`, turned the way it travels, with a tail of light */
  function missile(picture_, colour, from, to, { delay = 0, length, arc = 0, w, h, tail = 0, sparks = 1, spin = 0, solid = false, hit } = {}) {
    /* `solid` keeps the picture's own shading instead of letting it glow like light */
    const head = picture(picture_, colour, w, h, from, solid ? { blending: THREE.NormalBlending } : undefined);
    if (solid) head.renderOrder = 2;
    const glow = tail ? picture(art.orb, colour, tail, h * 0.8, from, { opacity: 0.85 }) : null;
    if (glow) glow.visible = false;
    temp(head, length, (u) => {
      const before = head.position.clone();
      head.position.lerpVectors(from, to, u);
      head.position.y += Math.sin(u * Math.PI) * arc;
      const angle = Math.atan2(to.y - from.y + Math.cos(u * Math.PI) * Math.PI * arc, to.x - from.x);
      head.rotation.z = spin ? u * spin : angle;
      if (glow) {
        glow.visible = true; glow.rotation.z = angle;
        glow.position.set(head.position.x - Math.cos(angle) * tail * 0.45, head.position.y - Math.sin(angle) * tail * 0.45, head.position.z - 0.02);
        glow.material.opacity = 0.85 * Math.min(1, u * 4);
      }
      for (let i = 0; i < sparks; i++) spark(head.position.clone().lerp(before, Math.random()), colour, 0.05, 0.3);
    }, delay, () => { if (glow) discard(glow); hit?.(to); });
  }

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

  /* the bow gathers light, looses a great arrow with a long tail, and a volley follows it down */
  function bow(tier, colour) {
    const hit = ATTACKS.bow.hit, loose = 0.53, length = 1.35, tip = onHero(61, 29), to = target();
    /* a ring of runes stands in front of the arrow and tightens while the bow is drawn */
    const rune = picture(art.circle, colour, 1.6 + tier * 0.3, 1.6 + tier * 0.3, tip, { opacity: 0 });
    const orb = picture(art.orb, colour, 1, 1, tip, { opacity: 0 });
    rune.rotation.y = 1;
    glint(tip, colour, 1.5 + tier * 0.4, { delay: 0.38, length: 0.2 });
    timed(length, (k, p) => {
      const t = k * length;
      if (t < loose) {
        const u = t / loose;
        p.heroPose = 'ready'; p.heroX -= ease(u) * 0.22;
        rune.position.set(tip.x - ease(u) * 0.22, tip.y, tip.z); orb.position.copy(rune.position);
        rune.material.opacity = Math.min(1, u * 1.6); rune.rotation.z = t * 6; rune.scale.setScalar(1.4 - ease(u) * 0.7);
        orb.material.opacity = u; orb.scale.setScalar(0.15 + u * (0.55 + tier * 0.15));
        if (Math.random() < 0.35 + tier * 0.2) {
          const a = Math.random() * Math.PI * 2;
          spawn({ kind: 'spark', x: orb.position.x + Math.cos(a) * 0.9, y: tip.y + Math.sin(a) * 0.9, z: tip.z, vx: -Math.cos(a) * 3, vy: -Math.sin(a) * 3, life: 0.28, size: 0.05, c: colour });
        }
      } else {
        const u = (t - loose) / (length - loose);
        rune.visible = orb.visible = false;
        p.heroPose = u < 0.55 ? 'strike' : '';
        p.heroX -= (1 - u) ** 3 * 0.5; /* the shot pushes the archer back */
        if (t >= hit) recoil(p, (t - hit) / (length - hit), 0.7 + tier * 0.15);
      }
    }, { kind: 'fight', done: () => { discard(rune); discard(orb); } });

    shockwave(tip, colour, 0.8 + tier * 0.2, { delay: loose, length: 0.25 });
    missile(art.arrow, colour, tip, to, { delay: loose, length: hit - loose, w: 2 + tier * 0.3, h: 0.66 + tier * 0.1, tail: 3 + tier * 0.7, sparks: 3 + tier * 2 });
    /* the great arrow lands */
    bang(hit, to, colour, 0.8 + tier * 0.4);
    glint(to, [2.6, 2.6, 2.6], 1.4 + tier * 0.4, { delay: hit, length: 0.18, turn: Math.PI / 4 });
    shockwave(new THREE.Vector3(home.foe.x, 0.07, home.foe.z + 0.1), colour, 1.2 + tier * 0.3, { delay: hit, flat: true });
    /* then more arrows arc down on the monster, one thud after another (timed to the sound) */
    [0.86, 0.98, 0.92, 1.04].slice(0, tier + 1).forEach((land, i) => {
      const leave = loose + 0.03 + i * 0.03;
      const end = new THREE.Vector3(to.x + [0.3, -0.15, 0.6, 0.1][i], to.y + [0.45, -0.5, -0.1, 0.8][i], to.z + 0.05);
      missile(art.arrow, colour, tip, end, {
        delay: leave, length: land - leave, arc: 2 + (i % 2) * 0.8, w: 1 + tier * 0.1, h: 0.33 + tier * 0.03, tail: 1.2, sparks: 1,
        hit: (at) => { glint(at, colour, 1.1 + tier * 0.2, { length: 0.18 }); burst(at.x, at.y, at.z, colour, 8 + tier * 5, 2.2); shake(0.05); },
      });
    });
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

  /* Focus: a golden burst on top of whatever just hit */
  function critical(delay) {
    const gold = [3.6, 2.5, 0.6], at = target();
    glint(at, gold, 4.2, { delay, length: 0.45 });
    glint(at, gold, 2.8, { delay: delay + 0.06, length: 0.35, turn: Math.PI / 4 });
    shockwave(at, gold, 2.5, { delay, length: 0.5 });
    shockwave(new THREE.Vector3(home.foe.x, 0.08, home.foe.z + 0.1), gold, 2.4, { delay: delay + 0.05, length: 0.5, flat: true });
    later(delay, () => { burst(at.x, at.y, at.z, gold, 60, 5); shake(0.36); });
  }

  /* ===== SKILLS (unlocked by Wisdom) ===== times count from the start of the skill */
  const IMPACT = 0.38, SECOND = 0.6, THIRD = 0.76, SKILL_LENGTH = 1.3;
  /* power gathers under the hero, who holds the pose while the monster takes the hits */
  function skillStance(start, colour, hits) {
    const rune = effect(new THREE.PlaneGeometry(3, 3), additive({ map: actors.tex(art.circle), color: new THREE.Color(...colour), fog: false }), home.hero.x, 0.08, home.hero.z + 0.1);
    rune.rotation.x = -Math.PI / 2;
    temp(rune, 0.8, (u) => { rune.rotation.z = u * 4; rune.scale.setScalar(0.4 + ease(u) * 0.7); rune.material.opacity = Math.sin(u * Math.PI); }, start);
    later(start, () => {
      for (let i = 0; i < 30; i++) spawn({ kind: 'spark', x: home.hero.x + (Math.random() - 0.5) * 1.8, y: Math.random() * 0.8, z: home.hero.z + 0.2, vy: 1.5 + Math.random() * 2.5, life: 0.4 + Math.random() * 0.5, size: 0.06, c: colour });
    });
    timed(start + SKILL_LENGTH, (k, p) => {
      const t = k * (start + SKILL_LENGTH) - start;
      if (t < 0) return;
      if (t < IMPACT) { p.heroPose = 'ready'; p.heroY += Math.sin((t / IMPACT) * Math.PI) * 0.35; }
      else if (t < THIRD + 0.12) p.heroPose = 'strike';
      for (const at of hits) if (t >= at && t < at + 0.22) recoil(p, (t - at) / 0.22, 0.8);
    }, { kind: 'fight' });
  }
  /* a huge cut across the monster */
  function bigCut(delay, colour, size, from, turn) {
    const mesh = picture(art.slash, colour, size, size, new THREE.Vector3(home.foe.x - 0.15, 1.55, home.foe.z + 0.55));
    temp(mesh, 0.4, (u) => { mesh.rotation.z = from + ease(u) * turn; mesh.scale.setScalar(0.6 + ease(u) * 0.6); mesh.material.opacity = 1 - u * u; }, delay);
  }
  /* one stroke of the Cross Slash: it shoots across the monster and stays for a moment */
  function straightCut(delay, colour, angle) {
    const mesh = picture(art.cut, colour, 6, 0.75, new THREE.Vector3(home.foe.x - 0.15, 1.55, home.foe.z + 0.6));
    mesh.rotation.z = angle;
    temp(mesh, 0.55, (u) => { mesh.scale.set(ease(Math.min(1, u * 5)), 1 - u * u * 0.7, 1); mesh.material.opacity = Math.min(1, (1 - u) * 2.2); }, delay);
  }
  const feet = () => new THREE.Vector3(home.foe.x, 0.08, home.foe.z + 0.1);

  const SKILLS = {
    /* Cross Slash, then Heaven Blade: a sword of light falls from the sky */
    sword(level, start, colour) {
      skillStance(start, colour, level === 2 ? [IMPACT, SECOND, THIRD] : [IMPACT, SECOND]);
      const at = target();
      if (level === 1) {
        straightCut(start + IMPACT - 0.06, colour, 0.72);
        straightCut(start + IMPACT + 0.08, colour, -0.72);
        bang(start + IMPACT, at, colour, 0.9);
        bang(start + SECOND, at, colour, 1.2);
        shockwave(feet(), colour, 2.2, { delay: start + SECOND, flat: true });
      } else {
        const tint = colour.map((c) => 0.55 + c * 0.35);
        const blade = picture(art.blade, tint, 2.2, 5.5, new THREE.Vector3(home.foe.x - 0.1, 9, home.foe.z + 0.55), { blending: THREE.NormalBlending });
        blade.renderOrder = 2;
        const halo = picture(art.orb, colour, 2.4, 6.5, blade.position, { opacity: 0 });
        halo.visible = false;
        temp(blade, 0.85, (u) => {
          const t = u * 0.85, drop = Math.min(1, Math.max(0, (t - 0.14) / (IMPACT - 0.14)));
          blade.position.y = lerp(7.2, 2.6, drop * drop) + (drop ? 0 : Math.sin(t * 40) * 0.04);
          blade.material.opacity = Math.min(1, t * 9) * Math.min(1, (0.85 - t) * 4);
          halo.visible = true; halo.position.set(blade.position.x, blade.position.y, blade.position.z - 0.05);
          halo.material.opacity = blade.material.opacity * 0.2;
          if (Math.random() < 0.8) spark(blade.position.clone().setY(blade.position.y + (Math.random() - 0.3) * 4), colour, 0.06, 0.4);
        }, start, () => discard(halo));
        bang(start + IMPACT, at, colour, 2);
        column(home.foe.x, colour, 1.2, { delay: start + IMPACT, length: 0.4, strength: 0.22 });
        shockwave(feet(), colour, 3.4, { delay: start + IMPACT, length: 0.55, flat: true });
        bigCut(start + SECOND, colour, 5, 0.6, -1.6);
        bang(start + SECOND, at, colour, 1);
        bigCut(start + THIRD, colour, 5.4, -2.5, 1.7);
        bang(start + THIRD, at, colour, 1.2);
      }
    },
    /* Arrow Rain, then Arrow Storm: more arrows and one giant arrow at the end */
    bow(level, start, colour) {
      skillStance(start, colour, [IMPACT, SECOND, THIRD]);
      const tip = onHero(60, 24);
      for (let i = 0; i < 3 + level * 2; i++) {
        missile(art.arrow, colour, tip, new THREE.Vector3(tip.x + 1.6 + i * 0.35, 8.5, tip.z), { delay: start + 0.04 + i * 0.025, length: 0.22, w: 1.1, h: 0.36, tail: 1.6 });
      }
      const count = level === 2 ? 26 : 13;
      for (let i = 0; i < count; i++) {
        /* spread over the monster, evenly in time */
        const land = IMPACT - 0.06 + (i / count) * 0.5, x = home.foe.x - 1.2 + ((i * 7) % count) / count * 2.2;
        const end = new THREE.Vector3(x, 0.35 + ((i * 5) % 7) * 0.22, home.foe.z + 0.3 + (i % 3) * 0.12);
        missile(art.arrow, colour, new THREE.Vector3(end.x - 2.1, end.y + 5.2, end.z), end, {
          delay: start + land - 0.22, length: 0.22, w: 1.05, h: 0.35, tail: level === 2 ? 1.5 : 1, sparks: 0,
          hit: (at) => burst(at.x, at.y, at.z, colour, 5, 1.8),
        });
      }
      const at = target();
      bang(start + IMPACT, at, colour, 0.9);
      bang(start + SECOND, at, colour, 0.9);
      if (level === 1) bang(start + THIRD, at, colour, 1.1);
      else {
        const sky = picture(art.circle, colour, 4.6, 4.6, new THREE.Vector3(home.foe.x - 1.7, 4.6, home.foe.z - 0.1));
        sky.rotation.x = 1.15;
        temp(sky, 0.95, (u) => { sky.rotation.z = u * 5; sky.material.opacity = Math.min(1, u * 5) * (1 - u ** 3); }, start);
        missile(art.arrow, colour, new THREE.Vector3(at.x - 2.8, 7, at.z + 0.1), at, { delay: start + THIRD - 0.24, length: 0.24, w: 4.2, h: 1.4, tail: 5, sparks: 5 });
        bang(start + THIRD, at, colour, 2);
        column(home.foe.x, colour, 1.1, { delay: start + THIRD, length: 0.45 });
        shockwave(feet(), colour, 3.4, { delay: start + THIRD, length: 0.5, flat: true });
      }
    },
    /* Meteor, then Meteor Shower */
    staff(level, start, colour) {
      const hits = level === 2 ? [IMPACT, SECOND, THIRD] : [IMPACT];
      skillStance(start, colour, hits);
      hits.forEach((land, i) => {
        const size = level === 1 ? 2.1 : [1.5, 1.4, 2.2][i], at = new THREE.Vector3(home.foe.x - 0.2 + [0, 0.5, -0.1][i], [1.4, 1.1, 1.3][i], home.foe.z + 0.45);
        const flight = Math.min(land, 0.42), from = new THREE.Vector3(at.x - [3.6, 2.2, 4.4][i], 6.2, at.z);
        missile(art.meteor, [1.5, 1.25, 1.1], from, at, { delay: start + land - flight, length: flight, w: size, h: size, spin: -7, solid: true });
        /* the burning tail has the colour of the staff */
        missile(art.orb, colour.map((c) => c * 0.6), from.clone().setZ(at.z - 0.04), at.clone().setZ(at.z - 0.04), { delay: start + land - flight, length: flight, w: size * 1.2, h: size * 0.9, tail: size * 2, sparks: 4 });
        bang(start + land, at, colour, i === hits.length - 1 ? 2 : 1.1);
        column(at.x, colour, 0.5 + size * 0.25, { delay: start + land, length: 0.4, strength: 0.26 });
        shockwave(feet(), colour, 1.4 + size, { delay: start + land, length: 0.5, flat: true });
      });
    },
  };

  const moves = { sword, bow, staff };
  /** `look` must be complete (see normalizeLook). `skill` is 0, 1 or 2. */
  return (look, { skill = 0, crit = false } = {}) => {
    const colour = GLOW[look.w][look.t - 1];
    moves[look.w](look.t, colour);
    if (crit) critical(ATTACKS[look.w].hit);
    if (skill) SKILLS[look.w](skill, ATTACKS[look.w].skillAt, colour);
  };
}
