/** The living 3D scene: camera, characters, actions and particles. Loaded only when WebGL is available. */
import * as THREE from 'three';
import { createKit, discard, KEY } from './kit.js';
import { createPost } from './post.js';
import { buildPlace } from './places.js';
import { heroCanvas, foeCanvas, FOE_COLORS } from './sprites.js';
import { normalizeLook } from '../items.js';
import { MOODS, placeOf, timeOf } from './mood.js';
import { createAttacks } from './attacks.js';

const HOME = { hero: new THREE.Vector3(-3.15, 0, 1.25), foe: new THREE.Vector3(3.5, 0, 0.75) };
const VIEW = new THREE.Vector3(0, 0.255, 1).normalize();
const MAX_PARTICLES = 420;
const ease = (k) => 1 - (1 - k) ** 3;
const lerp = THREE.MathUtils.lerp;

/**
 * host: info() what to show, cover() pixels hidden on the right, flash() red flash,
 * reduced, training(), quality() 'auto' | 'full' | 'light', hour(), tooSlow()
 */
export function createEngine(canvas, host) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x232a5c, 24, 62);
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 140);
  const post = createPost(renderer);

  /* ---- the place around the characters, rebuilt when the level or the time of day changes ---- */
  const placeGroup = new THREE.Group(), actorGroup = new THREE.Group();
  scene.add(placeGroup, actorGroup);
  let mood = MOODS.night, kit = null, place = null, shownPlace = '';
  const actors = createKit(actorGroup, mood);

  const hero = actors.billboard(heroCanvas(), 2.5, HOME.hero.x, HOME.hero.z, { glow: 0.3 });
  const foe = actors.billboard(foeCanvas(0, 0), 2.75, HOME.foe.x, HOME.foe.z, { y: 0.12, glow: 0.5 });
  const heroShadow = actors.blob(HOME.hero.x, HOME.hero.z, 0.85, 0.36);
  const foeShadow = actors.blob(HOME.foe.x, HOME.foe.z, 1.25, 0.5, 0.6);
  const foeHalo = actors.halo(0x7b3fd6, 3.8, HOME.foe.x, 1.35, HOME.foe.z - 0.2, 0.3);
  /* the aura of the strongest attribute: a glow behind the hero, and from rank B a ring on the ground */
  const auraGlow = actors.halo(0xffffff, 3, HOME.hero.x, 1.3, HOME.hero.z - 0.25, 0);
  const auraRing = actors.add(new THREE.Mesh(new THREE.RingGeometry(0.93, 1.07, 40),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), HOME.hero.x, 0.06, HOME.hero.z);
  auraRing.rotation.x = -Math.PI / 2;
  auraGlow.visible = auraRing.visible = false;
  const spirit = actors.halo(0xffe9a6, 0.62, 0, 0, 0, 1), spiritCore = actors.halo(0xffffff, 0.2, 0, 0, 0, 1);
  const spiritLight = actors.add(new THREE.PointLight(0xffe2a0, 2.2, 4.5, 1.6));
  foe.visible = foeShadow.visible = foeHalo.visible = false;

  function sizeShadows() {
    const on = !light;
    placeGroup.traverse((o) => { if (o.isLight && o.shadow && o.userData.casts === undefined) o.userData.casts = o.castShadow; if (o.userData.casts) o.castShadow = on; });
  }
  function build(placeId, time) {
    kit?.dispose();
    mood = MOODS[time];
    kit = createKit(placeGroup, mood);
    place = buildPlace(placeId, time, kit);
    shownPlace = placeId + '/' + time;
    scene.fog.color.setHex(mood.fog);
    hero.material.emissiveIntensity = 0.1 + 0.2 * mood.glow;
    spirit.material.opacity = 0.35 + 0.65 * mood.halo; spiritCore.material.opacity = 1;
    sizeShadows();
    resetParticles();
  }

  /* ---- particles ---- */
  const geometry = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX_PARTICLES * 3), col = new Float32Array(MAX_PARTICLES * 4), size = new Float32Array(MAX_PARTICLES);
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(col, 4));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const dust = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 500 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 vTint; uniform float scale; void main(){ vTint=tint; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=max(1.,size*scale/-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec4 vTint; void main(){ gl_FragColor=vec4(vTint.rgb, vTint.a); }',
  });
  const points = new THREE.Points(geometry, dust);
  points.frustumCulled = false; scene.add(points);
  const parts = [];
  const spawn = (o) => { if (parts.length < MAX_PARTICLES) parts.push({ age: 0, vx: 0, vy: 0, vz: 0, g: 0, ...o }); };
  const R = Math.random;
  function ember() {
    const from = place.embers[Math.floor(R() * place.embers.length)];
    const c = place.spark ? [place.spark[0], place.spark[1] * (0.8 + R() * 0.4), place.spark[2]] : [3.2, 1.2 + R() * 0.9, 0.25];
    spawn({ kind: 'ember', x: from.x + (R() - 0.5) * 0.5, y: from.y, z: from.z + (R() - 0.5) * 0.3, vx: (R() - 0.5) * 0.3, vy: 0.8 + R(), life: 1.4 + R() * 1.6, size: 0.05, c });
  }
  const mote = (fly) => spawn({
    kind: fly ? 'fly' : 'mote', x: -10 + R() * 20, y: 0.3 + R() * (fly ? 2.2 : 5), z: -7 + R() * 13, seed: R() * 9, life: 6 + R() * 8,
    size: fly ? 0.075 : 0.035, c: fly ? place.fly : place.mote, age: R() * 4,
  });
  function resetParticles() {
    parts.length = 0;
    if (place.fly) for (let i = 0; i < mood.fireflies; i++) mote(true);
    for (let i = 0; i < mood.motes; i++) mote(false);
  }
  function burst(x, y, z, colour, n, speed) {
    for (let i = 0; i < (host.reduced ? 8 : n); i++) {
      const a = R() * Math.PI * 2, u = R();
      spawn({ kind: 'spark', x, y, z, vx: Math.cos(a) * speed * u, vy: (R() - 0.2) * speed, vz: Math.sin(a) * speed * u * 0.5, g: -4, life: 0.5 + R() * 0.8, size: 0.06 + R() * 0.06, c: colour });
    }
  }

  /* ---- what is shown ---- */
  let info = host.info(), shownFoe = null;
  const foeKey = (f) => (f ? [f.id, f.type, f.color].join() : '');
  function showFoe(next, announce) {
    if (announce && shownFoe) burst(HOME.foe.x, 1.5, HOME.foe.z + 0.3, [1.8, 1.2, 2.8], 45, 3.5);
    shownFoe = next;
    foe.visible = foeShadow.visible = foeHalo.visible = !!next;
    if (!next) return;
    foeHalo.material.color.set(FOE_COLORS[next.color]);
    if (announce) actions.push({ kind: 'arrive', t: 0, duration: 0.5, step: (k, p) => { p.foeScale = 0.2 + ease(k) * 0.8; p.foeGlow = (1 - k) * 2; } });
  }

  /* ---- actions: each one nudges the pose of the current frame ---- */
  const actions = [];
  let shake = 0;
  const fighting = () => actions.some((a) => a.kind === 'fight');
  const timed = (duration, step, extra = {}) => actions.push({ t: 0, duration, step, ...extra });
  const effect = (geo, material, x, y, z) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); scene.add(m); return m; };
  const additive = (extra) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...extra });

  function train() {
    const pillar = effect(new THREE.CylinderGeometry(0.8, 0.8, 6, 24, 1, true), additive({ map: actors.tex(actors.beam()), color: new THREE.Color(1.9, 1.3, 0.5) }), HOME.hero.x, 3, HOME.hero.z);
    burst(HOME.hero.x, 1.1, HOME.hero.z + 0.2, [3, 2.1, 0.7], 55, 3);
    timed(0.9, (k, p) => {
      p.heroY += Math.sin(Math.min(1, k * 2) * Math.PI) * 0.55;
      pillar.material.opacity = Math.sin(k * Math.PI) * (light ? 0.45 : 0.65); pillar.scale.set(1 - k * 0.5, 1, 1 - k * 0.5);
    }, { done: () => discard(pillar) });
  }
  function hurt() {
    const to = HOME.hero.x + 1.9;
    let hit = false;
    timed(1.1, (k, p) => {
      const t = k * 1.1;
      if (t < 0.3) p.foeX = lerp(HOME.foe.x, HOME.foe.x + 0.6, ease(t / 0.3));
      else if (t < 0.52) p.foeX = lerp(HOME.foe.x + 0.6, to, ((t - 0.3) / 0.22) ** 2);
      else {
        const u = (t - 0.52) / 0.58;
        if (!hit) { hit = true; host.flash(); shake = 0.35; burst(HOME.hero.x + 0.4, 1.3, HOME.hero.z + 0.3, [2, 0.5, 2.6], 45, 3.5); }
        p.heroX -= Math.sin(u * Math.PI) * 0.7; p.heroBlink = true;
        p.foeX = lerp(to, HOME.foe.x, ease(u));
      }
    }, { kind: 'fight' });
  }
  function levelUp() {
    const ring = effect(new THREE.RingGeometry(0.85, 1, 48), additive({ color: new THREE.Color(3, 2.1, 0.8) }), HOME.hero.x, 0.08, HOME.hero.z);
    ring.rotation.x = -Math.PI / 2;
    burst(HOME.hero.x, 1.4, HOME.hero.z, [3, 2.2, 0.8], 90, 4);
    /* a pillar of light, a second ring that follows the first, and a kick of the screen */
    const pillar = effect(new THREE.CylinderGeometry(0.7, 0.7, 7, 24, 1, true), additive({ map: actors.tex(actors.beam()), color: new THREE.Color(2.2, 1.6, 0.6) }), HOME.hero.x, 3.5, HOME.hero.z);
    const ring2 = effect(new THREE.RingGeometry(0.85, 1, 48), additive({ color: new THREE.Color(1.6, 2.2, 3) }), HOME.hero.x, 0.1, HOME.hero.z);
    ring2.rotation.x = -Math.PI / 2; ring2.material.opacity = 0;
    if (!host.reduced) { host.flash(); shake = Math.max(shake, 0.3); }
    let wave = 0;
    timed(1.8, (k, p) => {
      p.heroY += Math.abs(Math.sin(k * Math.PI * 3)) * 0.4 * (1 - k);
      ring.scale.setScalar(0.3 + ease(k) * 4); ring.material.opacity = 1 - k;
      pillar.material.opacity = Math.sin(Math.min(1, k * 1.6) * Math.PI) * (light ? 0.5 : 0.75); pillar.scale.set(1 + k * 0.6, 1, 1 + k * 0.6);
      const k2 = Math.max(0, (k - 0.25) / 0.75); ring2.scale.setScalar(0.3 + ease(k2) * 5.5); ring2.material.opacity = k2 > 0 ? 1 - k2 : 0;
      if (k * 5 > wave + 1) { wave += 1; burst(-6 + R() * 12, 2.5 + R() * 2, -2 + R() * 2, [[3, 2.2, 0.8], [1.2, 2.4, 3], [3, 0.9, 1.2], [1.2, 2.8, 1.2]][wave % 4], 36, 3.5); }
    }, { done: () => { discard(ring); discard(ring2); discard(pillar); } });
  }
  /* the Spirit shield: the monster lunges, hits a wall of light and is thrown back */
  function guard() {
    const at = HOME.hero.x + 1.1, colour = new THREE.Color(0.75, 0.35, 1.9);
    const wall = effect(new THREE.CircleGeometry(1.4, 6), additive({ color: colour, opacity: 0, fog: false }), at, 1.35, HOME.hero.z + 0.3);
    const rim = effect(new THREE.RingGeometry(1.29, 1.42, 6), additive({ color: new THREE.Color(1.8, 1.15, 3.2), opacity: 0, fog: false }), at, 1.35, HOME.hero.z + 0.31);
    wall.rotation.y = rim.rotation.y = 0.6;
    let hit = false;
    timed(1.2, (k, p) => {
      const t = k * 1.2, show = Math.min(1, t * 9) * Math.min(1, (1.2 - t) * 2.6);
      let flare = 0;
      p.heroPose = t < 0.8 ? 'ready' : '';
      if (t < 0.24) p.foeX = lerp(HOME.foe.x, at + 0.9, (t / 0.24) ** 2);
      else {
        const u = Math.min(1, (t - 0.24) / 0.65);
        if (!hit) { hit = true; shake = 0.24; burst(at + 0.35, 1.4, HOME.hero.z + 0.5, [2.2, 1.3, 3.6], 45, 3.8); }
        p.foeX = lerp(at + 0.9, HOME.foe.x, ease(u)); p.foeY = Math.sin(u * Math.PI) * 0.5; p.foeGlow += (1 - u) * 1.6;
        flare = (1 - u) ** 2;
      }
      wall.material.opacity = show * (0.07 + flare * 0.22); rim.material.opacity = show;
      const grow = 0.7 + Math.min(1, t * 7) * 0.3 + flare * 0.18;
      wall.scale.setScalar(grow); rim.scale.setScalar(grow);
    }, { kind: 'fight', done: () => { discard(wall); discard(rim); } });
  }
  const attacks = createAttacks({
    home: HOME, actors, timed, effect, additive, spawn, burst,
    shake: (amount) => { shake = Math.max(shake, amount); },
  });
  /* the attack follows the weapon in the hero's hand */
  const attack = (options) => attacks(normalizeLook(info.look), options);
  const PLAYS = { train, attack, hurt, guard, level: levelUp };
  function play(name, options) {
    if (!place) return;
    info = host.info();
    /* the monster being fought is the one on screen, even if another one was shown before */
    if (['attack', 'hurt', 'guard'].includes(name) && info.foe && info.foe.id !== shownFoe?.id) showFoe(info.foe, false);
    PLAYS[name]?.(options);
  }

  /* ---- camera and size ---- */
  const target = new THREE.Vector3(0, 1.6, -1.2);
  let distance = 21, pointer = 0, light = host.quality() === 'light', width = 0;
  function resize() {
    const box = canvas.parentElement;
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    width = w;
    light = host.quality() === 'light';
    const ratio = light ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const cover = Math.min(host.cover(), w * 0.6);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const near = THREE.MathUtils.clamp(lerp(14.6, 20.5, (h - 260) / 460), 14.6, 20.5);
    distance = Math.max(near, (cover ? 6.1 : 5.5) / (tan * camera.aspect * (1 - cover / w)));
    /* on a tall wide screen the windows cover the lower part, so the scene sits a little higher */
    target.y = cover ? 1.45 : lerp(1.65, 2.1, THREE.MathUtils.clamp((h - 300) / 300, 0, 1));
    if (cover) camera.setViewOffset(w, h, cover / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    scene.fog.near = distance + 4; scene.fog.far = distance + 42;
    dust.uniforms.scale.value = h * ratio / (2 * tan);
    post.resize(Math.round(w * ratio), Math.round(h * ratio), !light);
    if (place) sizeShadows();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas.parentElement);
  addEventListener('resize', resize);
  canvas.parentElement.addEventListener('pointermove', (e) => { pointer = (e.offsetX / (width || 1) - 0.5) * 2; });
  canvas.parentElement.addEventListener('pointerleave', () => { pointer = 0; });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

  /* ---- loop ---- */
  const coarse = matchMedia('(pointer: coarse)').matches;
  /* nothing is drawn while the scene is scrolled out of sight */
  let onScreen = true;
  new IntersectionObserver((entries) => { onScreen = entries.at(-1).isIntersecting; }).observe(canvas);
  let lastHeroY = 0, landing = 0;
  let time = 0, last = 0, looked = 0, emberDue = 0, slowFrames = 0, frames = 0;
  function tick(now) {
    if (!onScreen) { last = 0; return; }
    const step = 1000 / (host.reduced ? 20 : coarse ? 32 : 60);
    if (now - last < step - 5 || !canvas.clientWidth) return;
    const real = last ? now - last : step;
    last = now;
    const dt = Math.min(0.05, real / 1000);
    time += dt;

    looked -= dt;
    if (looked <= 0 || !place) {
      looked = 0.25;
      info = host.info();
      const wanted = placeOf(info.level) + '/' + timeOf(host.hour());
      /* a new place waits until the celebration is over */
      if (!place || (wanted !== shownPlace && !actions.length)) { const [p, t] = wanted.split('/'); build(p, t); resize(); }
      if (!fighting() && foeKey(info.foe) !== foeKey(shownFoe)) showFoe(info.foe, !!shownFoe);
      /* weak devices get the light version, once, unless the player chose */
      if (!light && host.quality() === 'auto' && frames > 30) {
        if (slowFrames / frames > 0.6) host.tooSlow();
        frames = slowFrames = 0;
      }
    }
    if (time > 3 && !document.hidden) { frames += 1; if (real > Math.max(55, step * 1.5)) slowFrames += 1; }

    /* pose */
    const pose = { heroX: HOME.hero.x, heroY: 0, foeX: HOME.foe.x, foeY: 0, foeGlow: 0, foeScale: 1, heroPose: '', heroBlink: time % 3.4 < 0.14 };
    for (let i = actions.length - 1; i >= 0; i--) {
      const a = actions[i];
      a.t += dt;
      const k = Math.min(1, a.t / a.duration);
      a.step(k, pose);
      if (k === 1) { actions.splice(i, 1); a.done?.(); }
    }
    if (host.training() && !actions.length) {
      const swing = (time * 1.5) % 1;
      pose.heroPose = swing < 0.45 ? 'ready' : swing < 0.75 ? 'strike' : '';
    }
    /* at low HP the idle character slumps and breathes slowly */
    const tired = info.tired && !pose.heroPose;
    const beat = Math.floor(time * (tired ? 2.1 : 3.4)) % 4;
    actors.frameOf(hero, heroCanvas(info.look, pose.heroPose ? 0 : beat, pose.heroPose || (tired ? 'tired' : ''), !pose.heroPose && pose.heroBlink));
    hero.position.set(pose.heroX, pose.heroY, HOME.hero.z);
    /* life between the four frames: breathing, a stretch on the way up and a squash on landing (anchored at the feet) */
    if (host.reduced) hero.scale.set(1, 1, 1);
    else {
      if (lastHeroY > 0.04 && pose.heroY <= 0.04) landing = 0.2;
      landing = Math.max(0, landing - dt);
      const air = Math.min(1, pose.heroY / 0.5), sq = landing / 0.2;
      const sy = 1 + Math.sin(time * 2.2) * 0.012 + air * 0.07 - sq * 0.08;
      hero.scale.set(1 - (sy - 1) * 0.6, sy, 1);
    }
    lastHeroY = pose.heroY;
    heroShadow.position.x = pose.heroX;
    if (shownFoe) {
      actors.frameOf(foe, foeCanvas(shownFoe.type, shownFoe.color, Math.floor(time * 4.2) % 4));
      const floats = shownFoe.type !== 1 && shownFoe.type !== 4; /* the ooze and the sleepy slime stay on the ground */
      foe.position.set(pose.foeX, pose.foeY + (floats ? 0.22 + Math.sin(time * 1.9) * 0.13 : 0.02), HOME.foe.z);
      foe.scale.setScalar(pose.foeScale * (host.reduced ? 1 : 1 + Math.sin(time * 3.1) * 0.025));
      foe.material.emissiveIntensity = 0.12 + 0.4 * mood.glow + pose.foeGlow;
      foeShadow.position.x = foeHalo.position.x = pose.foeX;
      foeHalo.material.opacity = 0.32 * mood.halo;
    }

    /* the little spirit follows from level 3; a burning streak surrounds the hero from 7 days */
    spirit.visible = spiritCore.visible = info.level >= 3;
    spiritLight.intensity = info.level >= 3 ? 2.2 * mood.halo : 0;
    spirit.position.set(pose.heroX - 1.15 + Math.sin(time * 1.3) * 0.2, 2.35 + Math.sin(time * 2.3) * 0.18, HOME.hero.z + 0.15 + Math.cos(time * 1.3) * 0.3);
    spiritCore.position.copy(spirit.position); spiritLight.position.copy(spirit.position);
    if (info.level >= 3 && R() < dt * 14) spawn({ kind: 'spark', x: spirit.position.x, y: spirit.position.y, z: spirit.position.z, vy: -0.25, life: 0.8, size: 0.035, c: [2.6, 2, 0.9] });
    if (info.streak >= 7 && R() < dt * 22) spawn({ kind: 'ember', x: pose.heroX + (R() - 0.5) * 1.7, y: 0.1, z: HOME.hero.z - 0.12 - R() * 0.4, vy: 0.7 + R() * 0.8, life: 0.8 + R() * 0.7, size: 0.07, c: [3, 0.9 + R() * 0.8, 0.2] });

    const aura = info.aura;
    auraGlow.visible = !!aura;
    auraRing.visible = !!aura && aura.rank >= 3;
    if (aura) {
      const power = aura.rank / 5, pulse = host.reduced ? 1 : 0.86 + 0.14 * Math.sin(time * 2.4);
      /* deeper than the interface colour, so that it still reads against the bright scenery */
      auraGlow.material.color.set(aura.color).offsetHSL(0, 0.25, -0.08);
      auraGlow.material.opacity = (0.34 + power * 0.24) * pulse;
      auraGlow.scale.setScalar(2.5 + power * 1.5);
      auraGlow.position.x = auraRing.position.x = pose.heroX;
      auraRing.material.color.copy(auraGlow.material.color).multiplyScalar(1.6 + power);
      auraRing.material.opacity = (0.3 + power * 0.45) * pulse;
      auraRing.scale.setScalar(0.95 + 0.07 * Math.sin(time * 2.4));
      if (!host.reduced && R() < dt * (10 + aura.rank * 6)) {
        const c = auraGlow.material.color;
        spawn({ kind: 'aura', x: pose.heroX + (R() - 0.5) * 1.7, y: 0.1 + R() * 0.7, z: HOME.hero.z + (R() - 0.35) * 0.5, vy: 0.5 + R() * (0.5 + power), life: 0.7 + R() * 0.9, size: 0.06 + power * 0.03, c: [c.r * 3, c.g * 3, c.b * 3] });
      }
    }

    const flicker = host.reduced ? 0 : Math.sin(time * 13) * 0.5 + Math.sin(time * 7.3) * 0.35 + (R() - 0.5) * 0.4;
    place.update(time, flicker, host.reduced);
    if (!host.reduced) { emberDue += dt * 15; while (emberDue >= 1) { ember(); emberDue -= 1; } }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); if (p.kind === 'fly' || p.kind === 'mote') mote(p.kind === 'fly'); continue; }
      p.vy += p.g * dt;
      if (p.kind === 'fly') { p.vx = Math.sin(time * 0.9 + p.seed) * 0.35; p.vy = Math.cos(time * 1.3 + p.seed * 2) * 0.22; }
      if (p.kind === 'mote') { p.vx = 0.12; p.vy = Math.sin(time * 0.4 + p.seed) * 0.06; }
      if (p.kind === 'ember') p.vx += Math.sin(time * 3 + p.life * 9) * dt * 0.8;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = parts[i];
      if (!p) { size[i] = 0; col[i * 4 + 3] = 0; continue; }
      const fade = Math.min(1, p.age * 4, (p.life - p.age) * 2.5) * (p.kind === 'fly' ? 0.55 + 0.45 * Math.sin(time * 3 + p.seed * 5) : p.kind === 'mote' ? 0.45 : 1);
      pos.set([p.x, p.y, p.z], i * 3); col.set([...p.c, Math.max(0, fade)], i * 4); size[i] = p.size;
    }
    geometry.attributes.position.needsUpdate = geometry.attributes.tint.needsUpdate = geometry.attributes.size.needsUpdate = true;

    shake = Math.max(0, shake - dt * 0.9);
    const sway = host.reduced ? 0 : Math.sin(time * 0.16) * 0.55 + pointer * 0.9, jolt = host.reduced ? 0 : shake;
    camera.position.copy(VIEW).multiplyScalar(distance).add(target);
    camera.position.x += sway + (R() - 0.5) * jolt; camera.position.y += (R() - 0.5) * jolt;
    camera.lookAt(target.x + sway * 0.25, target.y, target.z);
    post.render(scene, camera, { time, mood, focus: camera.position.distanceTo(new THREE.Vector3(HOME.hero.x + 2, 1, HOME.hero.z - 0.4)) });
  }
  resize();
  renderer.setAnimationLoop(tick);

  /** Where a character is on screen, in percent of the scene, for floating numbers. */
  function spot(who) {
    const at = who === 'foe' ? HOME.foe : HOME.hero;
    const v = new THREE.Vector3(at.x, 3, at.z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * 100, y: (-v.y * 0.5 + 0.5) * 100 };
  }
  return { play, spot, resize, key: KEY };
}
