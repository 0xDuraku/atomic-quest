/** The four places the player travels through. Each builder fills a kit with scenery and lights. */
import * as THREE from 'three';
import { KEY } from './kit.js';
import { reseed, between, pick } from './pix.js';
import * as art from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ===== SHARED PIECES ===== */
function backdrop(kit, { moving }) {
  const { mood } = kit;
  const sky = kit.flat(art.skyTexture(mood), 120, 34, 0, 9, -52);
  sky.renderOrder = -5;
  const [ox, oy] = mood.orbAt;
  const orb = kit.flat(art.orb(mood.orb), 2.3, 2.3, ox, oy, -50);
  orb.material.color.setScalar(mood.orb === 'moon' ? 1.35 : 1.7);
  orb.renderOrder = -4;
  kit.halo(mood.orb === 'moon' ? 0x9fb0ff : 0xffd9a0, mood.orb === 'moon' ? 8 : 11, ox, oy, -49.5, mood.orb === 'moon' ? 0.34 : 0.42);
  /* light shafts */
  const shafts = [[4.2, -5, 1.5], [6.8, -4, 0.8], [2.2, -6.5, 0.7]].map(([x, z, w]) => {
    const m = kit.flat(kit.beam(), w, 13, x, 5, z, { blending: THREE.AdditiveBlending, color: mood.shaft[0], opacity: mood.shaft[1] });
    m.rotation.z = -0.52;
    return m;
  });
  moving.push((time) => shafts.forEach((m, i) => { m.material.opacity = mood.shaft[1] * (0.9 + Math.sin(time * 0.5 + i * 2) * 0.35); }));
}
function mountains(kit) {
  const { mood } = kit;
  kit.flat(art.ridge(mood.far[0], mood.far[1], 4.5, 56, 51), 80, 10, -4, 2.8, -42).renderOrder = -3;
  kit.flat(art.ridge(mood.near[0], mood.near[1], 3.6, 66, 77), 70, 9, 6, 1.2, -33).renderOrder = -2;
}
function floor(kit, place) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), kit.lambert(kit.tex(art.groundTexture(place))));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  kit.add(ground);
}
/* lights shared by every place; `fireColour` tints the light in the middle */
function lights(kit, fireColour, fireScale, moving) {
  const { mood } = kit;
  kit.add(new THREE.HemisphereLight(mood.hemi[0], mood.hemi[1], mood.hemi[2]));
  const sun = new THREE.DirectionalLight(mood.sun[0], mood.sun[1]);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 1, far: 40 });
  kit.add(sun, mood.sun[2], mood.sun[3], mood.sun[4]);
  kit.add(new THREE.DirectionalLight(mood.fill[0], mood.fill[1]), -3, 5, 10);
  const strength = mood.fire * fireScale;
  const fire = new THREE.PointLight(fireColour, strength, 17, 1.75);
  fire.castShadow = true; fire.shadow.mapSize.set(512, 512); fire.shadow.bias = -0.006; fire.shadow.radius = 3;
  kit.add(fire, KEY.x, 1.35, KEY.z);
  moving.push((time, flicker) => { fire.intensity = strength * (1 + flicker * 0.18); });
}
function campfire(kit, at, size, moving) {
  const { mood } = kit;
  const stone = art.stoneTile(), wood = kit.tex(art.woodTile());
  const rock = kit.lambert(kit.tex(stone, [0.5, 0.5]), { flatShading: true });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    kit.solid(new THREE.DodecahedronGeometry(0.24 * size, 0), at.x + Math.cos(a) * 0.72 * size, 0.13 * size, at.z + Math.sin(a) * 0.58 * size, rock, a).scale.set(1, 0.75, 1);
  }
  [0.5, -0.5, 1.6].forEach((a, i) => {
    const log = kit.solid(new THREE.CylinderGeometry(0.12 * size, 0.14 * size, 1.1 * size, 7), at.x, (0.17 + i * 0.06) * size, at.z, kit.lambert(wood, { emissive: 0x4a1604 }));
    log.rotation.set(Math.PI / 2 - 0.12, 0, a * 1.5);
  });
  flames(kit, at, size, moving);
  kit.halo(0xff7a2a, 4.6 * size, at.x, 0.95 * size, at.z + 0.2, 0.5 * mood.halo);
}
function flames(kit, at, size, moving, lift = 0.1) {
  const frames = Array.from({ length: 6 }, (_, f) => art.flameFrame(f));
  const glow = 0.55 + 0.45 * kit.mood.halo;
  const flame = kit.add(new THREE.Mesh(new THREE.PlaneGeometry(1.15 * size, 1.72 * size).translate(0, 0.86 * size, 0),
    new THREE.MeshBasicMaterial({ map: kit.tex(frames[0]), transparent: true, alphaTest: 0.4, color: new THREE.Color(2.1 * glow, 1.75 * glow, 1.5 * glow), fog: false })), at.x, lift, at.z + 0.05);
  const offset = Math.abs(Math.round(at.x * 3));
  moving.push((time, flicker) => {
    flame.material.map = kit.tex(frames[(Math.floor(time * 11) + offset) % frames.length]);
    flame.scale.set(1 + flicker * 0.04, 1 + flicker * 0.09, 1);
  });
}
function lantern(kit, x, z, moving) {
  const { mood } = kit, wood = kit.lambert(kit.tex(art.woodTile()));
  kit.box(0.14, 2.4, 0.14, x - 0.56, 1.2, z, wood); kit.box(0.7, 0.1, 0.1, x - 0.28, 2.36, z, wood);
  const on = mood.lamp > 0;
  kit.box(0.28, 0.34, 0.28, x, 2.04, z, new THREE.MeshBasicMaterial({ color: on ? new THREE.Color(2.8, 1.75, 0.7) : new THREE.Color(0.55, 0.45, 0.3) }));
  kit.box(0.38, 0.08, 0.38, x, 2.25, z, kit.lambert(null, { color: 0x2c2437 }));
  if (!on) return;
  const glow = kit.halo(0xffb454, 2.2, x, 2.04, z + 0.2, 0.42 * mood.lamp);
  const light = kit.add(new THREE.PointLight(0xffbe66, 14 * mood.lamp, 9, 1.7), x, 2, z + 0.4);
  moving.push((time) => { light.intensity = (14 + Math.sin(time * 5 + x) * 0.8) * mood.lamp; glow.material.opacity = (0.4 + Math.sin(time * 5 + x) * 0.03) * mood.lamp; });
}
function crates(kit, x, z) {
  const wood = kit.lambert(kit.tex(art.woodTile()));
  kit.box(0.85, 0.75, 0.85, x, 0.375, z, wood, 0.25); kit.box(0.58, 0.52, 0.58, x + 0.12, 1.01, z - 0.02, wood, -0.3);
}
function barrel(kit, x, z) {
  kit.solid(new THREE.CylinderGeometry(0.42, 0.36, 1, 10), x, 0.5, z, kit.lambert(kit.tex(art.woodTile())));
  const iron = kit.lambert(null, { color: 0x3c3a52 });
  [0.22, 0.78].forEach((y) => kit.solid(new THREE.CylinderGeometry(0.435, 0.435, 0.07, 10), x, y, z, iron));
}
function fence(kit, x, z, posts, slope = 0.12) {
  const wood = kit.lambert(kit.tex(art.woodTile()));
  for (let i = 0; i < posts; i++) {
    kit.box(0.17, 0.95, 0.17, x + i * 1.05, 0.47, z + i * slope, wood, i);
    if (i < posts - 1) [0.4, 0.74].forEach((y) => kit.box(1.06, 0.1, 0.07, x + 0.53 + i * 1.05, y, z + 0.06 + i * slope, wood, -slope * 0.95));
  }
}
/* tall flat trees, bushes and grass */
function forestLine(kit, list, farVariant, count = 26) {
  const trees = list.map((t, i) => kit.billboard(art.pine(t[4] ?? i % 3), t[2], t[0], t[1], { y: t[3] || 0, glow: 0.1 * kit.mood.glow + 0.03 }));
  reseed(61);
  for (let i = 0; i < count; i++) kit.billboard(art.pine(farVariant ?? i % 3), between(2.2, 3.6), -19 + i * 38 / count + between(-0.4, 0.4), -17 - (i % 3), { glow: 0.06, shadow: false });
  return trees;
}
function scatter(kit, seed, count, pictures, size, keepOut, moving) {
  reseed(seed);
  const spots = [];
  for (let i = 0; i < count * 3 && spots.length < count; i++) {
    const x = between(-11, 11), z = between(-7, 8.5);
    if (!keepOut(x, z)) spots.push([x, z, between(...size), Math.floor(between(0, pictures.length))]);
  }
  const plants = spots.map(([x, z, h, i]) => kit.billboard(pictures[i], h, x, z, { shadow: false, glow: 0.12 * kit.mood.glow + 0.02 }));
  moving.push((time, flicker, calm) => { if (!calm) plants.forEach((m, i) => { m.rotation.z = Math.sin(time * 1.4 + i) * 0.05; }); });
}
const inClearing = (x, z) => (x + 1.4) ** 2 / 23 + (z - 0.7) ** 2 / 9 < 1 || (Math.abs(x - 2.2) < 2.3 && z > 0);
function terraces(kit, list) {
  const stone = art.stoneTile(), grass = art.noiseTile(64, 64, ['#244e40', '#2c5b45', '#1e4139', '#356b4a'], null, 616);
  list.forEach(([x, z, w, h, d]) => {
    const side = (u) => kit.lambert(kit.tex(stone, [u / 2.2, h / 2.2])), top = kit.lambert(kit.tex(grass, [w / 2, d / 2]));
    kit.solid(new THREE.BoxGeometry(w, h, d), x, h / 2, z, [side(d), side(d), top, top, side(w), side(w)]);
    kit.box(w + 0.14, 0.14, d + 0.14, x, h, z, kit.lambert(kit.tex(grass, [w / 2, 0.2])));
  });
}
function water(kit, x, z, rx, rz, colours, moving) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, deep: { value: new THREE.Color(...colours[0]) }, shallow: { value: new THREE.Color(...colours[1]) }, glint: { value: new THREE.Color(...colours[2]) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float time; uniform vec3 deep,shallow,glint;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){
        vec2 p=floor(vUv*72.)/72.; float d=length(p-.5)*2.;
        float w=sin(p.y*38.+sin(p.x*13.+time*.7)*3.+time*1.6)*(.6+.4*sin(p.x*29.-time+p.y*11.));
        vec3 col=mix(deep,shallow,smoothstep(.2,1.,d));
        float streak=smoothstep(.17,.0,abs(p.x-.62+sin(p.y*24.+time)*.035));
        col+=glint*streak*step(.35,w)*.7;
        col+=glint*.3*step(.78,w);
        col+=vec3(1.4)*step(.9975,h(p+floor(time*3.)*.01));
        if(d>.9) col=mix(col,shallow*2.2,.7);
        if(d>1.) discard;
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const pond = kit.add(new THREE.Mesh(new THREE.CircleGeometry(1, 48), material), x, 0.025, z);
  pond.rotation.x = -Math.PI / 2; pond.scale.set(rx, rz, 1);
  const rock = kit.lambert(kit.tex(art.stoneTile(), [0.5, 0.5]), { flatShading: true });
  reseed(71);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + between(-0.1, 0.1);
    kit.solid(new THREE.DodecahedronGeometry(between(0.13, 0.3), 0), x + Math.cos(a) * (rx + 0.05), 0.07, z + Math.sin(a) * (rz + 0.05), rock, a).scale.y = 0.6;
  }
  moving.push((time) => { material.uniforms.time.value = time; });
}
const WATER = {
  night: [[0.008, 0.022, 0.07], [0.03, 0.085, 0.2], [0.55, 0.62, 0.9]],
  dawn: [[0.08, 0.09, 0.2], [0.24, 0.22, 0.35], [1.1, 0.75, 0.65]],
  day: [[0.03, 0.16, 0.32], [0.1, 0.34, 0.48], [0.85, 0.95, 1.0]],
  dusk: [[0.07, 0.03, 0.14], [0.22, 0.08, 0.2], [1.2, 0.55, 0.3]],
};

/* ===== 1. STARTER CAMP ===== */
function camp(kit, { moving, time }) {
  const { mood } = kit;
  mountains(kit); floor(kit, 'camp'); lights(kit, 0xff8a38, 1, moving);
  terraces(kit, [[-11.5, -8.6, 8, 2.5, 4], [-6.2, -9.4, 3.4, 1.7, 3], [10.8, -8.2, 7, 2.1, 4], [6.3, -10.2, 3, 1.2, 3], [-13, -3.4, 4, 1.1, 3], [13.2, -2.8, 4, 0.9, 3]]);
  forestLine(kit, [[-13.5, -8.5, 5.4, 2.5], [-10.6, -9.4, 6.4, 2.5], [-8.6, -7.8, 4.4, 2.5], [-6.4, -9.8, 4.6, 1.7], [8.7, -8.6, 4.6, 2.1], [11.2, -9.1, 6.2, 2.1], [13.4, -7.4, 5, 2.1],
    [-9.4, -4.2, 5.2, 0], [-11.8, -1.6, 6, 0], [-8.8, 1.2, 4, 0], [9.3, -4.6, 4.8, 0], [11.4, -0.6, 5.8, 0], [-4.4, -12.5, 4.2, 0], [5.2, -13.5, 3.8, 0], [13, 3, 5, 0]]);
  /* dark pines in the foreground frame the view */
  [[-8.9, 7.2, 5.4], [9.4, 6.6, 4.8]].forEach(([x, z, h], i) => kit.billboard(art.pine(i), h, x, z, { glow: 0.02, shadow: false }));
  [[-7.7, -1.1], [-6.9, -5.4], [-3.1, -6.6], [2.4, -6.3], [8.2, -1.9], [-7.2, 3.6], [7.6, 3.4], [6.2, 5.6], [-5.6, 6.2], [3.8, -7.4]].forEach(([x, z], i) => kit.billboard(art.bush(i), 0.8 + (i % 4) * 0.15, x, z, { glow: 0.12 * mood.glow + 0.02 }));
  scatter(kit, 202, 130, [art.tuft(0), art.tuft(1), art.tuft(2, '#d98fc4'), art.tuft(3, '#e9cf6c'), art.tuft(4, '#8fc8f0')], [0.28, 0.52], inClearing, moving);
  const shroom = art.mushrooms();
  [[-6.3, 2.1], [8.9, -4.4], [-7.9, -3.9], [7.4, 1.9]].forEach(([x, z]) => {
    kit.billboard(shroom, 0.55, x, z, { glow: 0.5 * mood.glow, shadow: false });
    kit.halo(0x45e0c8, 1.4, x, 0.35, z + 0.1, 0.2 * mood.halo);
  });
  tent(kit, -4.5, -2.9);
  const wood = kit.lambert(kit.tex(art.woodTile()));
  crates(kit, -7.1, -0.7); barrel(kit, -3.1, -3.7);
  /* signpost */
  kit.box(0.16, 1.5, 0.16, -0.1, 0.75, -5.2, wood); kit.box(1.2, 0.42, 0.1, 0.2, 1.32, -5.12, wood, 0.12); kit.box(0.95, 0.3, 0.1, -0.4, 0.9, -5.12, wood, -0.15);
  fence(kit, 3.4, -6.2, 6);
  lantern(kit, 2.75, -4.3, moving);
  campfire(kit, KEY, 1, moving);
  [[-2.5, -1.7, 0.7], [0.9, -1.5, -0.55]].forEach(([x, z, a]) => { kit.solid(new THREE.CylinderGeometry(0.27, 0.27, 1.5, 9), x, 0.27, z, wood).rotation.set(0, a, Math.PI / 2); });
  water(kit, 5.7, -3.4, 2.5, 1.6, WATER[time], moving);
  kit.add(new THREE.PointLight(0x4a9ae0, 5 * mood.halo, 6, 1.6), 5.7, 0.8, -3.2);
  return { embers: [V(KEY.x, 0.5, KEY.z)], fly: [1.8, 3, 0.9], mote: [0.55, 0.65, 1] };
}
function tent(kit, x, z) {
  const group = new THREE.Group();
  const cloth = kit.lambert(kit.tex(art.clothTile()), { side: THREE.DoubleSide, emissive: 0x2a140c }), dark = kit.lambert(null, { color: 0x170d18, side: THREE.DoubleSide });
  const prism = (points, material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => p.slice(0, 3)), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(points.flatMap((p) => p.slice(3)), 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  const L = [-1.7, 0], R = [1.7, 0], T = [0, 2.35], F = 1.25, B = -1.35;
  prism([[...L, F, 0, 0], [...T, F, 0, 1], [...T, B, 2, 1], [...L, F, 0, 0], [...T, B, 2, 1], [...L, B, 2, 0]], cloth);
  prism([[...R, F, 0, 0], [...T, B, 2, 1], [...T, F, 0, 1], [...R, F, 0, 0], [...R, B, 2, 0], [...T, B, 2, 1]], cloth);
  prism([[...L, B, 0, 0], [...T, B, 0.5, 1], [...R, B, 1, 0]], cloth);
  prism([[...L, F - 0.35, 0, 0], [...R, F - 0.35, 1, 0], [...T, F - 0.35, 0.5, 1]], dark);
  prism([[...L, F + 0.01, 0, 0], [-0.62, 0, F + 0.01, 0.3, 0], [...T, F + 0.01, 0.5, 1]], cloth);
  prism([[...R, F + 0.01, 1, 0], [...T, F + 0.01, 0.5, 1], [0.62, 0, F + 0.01, 0.7, 0]], cloth);
  const pole = kit.lambert(kit.tex(art.woodTile()));
  [F, B].forEach((pz) => kit.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.12), pole), 0, 2.5, pz, group));
  group.rotation.y = 0.5; group.scale.setScalar(1.08);
  kit.add(group, x, 0, z);
}

/* ===== 2. CONSISTENCY VILLAGE ===== */
function house(kit, x, z, { w = 3.6, h = 2.3, d = 2.6, turn = 0, roof = 0 }) {
  const { mood } = kit, group = new THREE.Group();
  const roofs = [['#8c3a3c', '#5c2030', '#b85a4c'], ['#3c5a8c', '#24385e', '#5c80b0'], ['#7a5a30', '#4e381c', '#a07c44']][roof];
  const plaster = art.plasterTile();
  const wall = (u) => kit.lambert(kit.tex(plaster, [Math.max(1, Math.round(u / 1.8)), 1]));
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wall(d), wall(d), wall(w), wall(w), wall(w), wall(w)]);
  body.castShadow = body.receiveShadow = true;
  kit.add(body, 0, h / 2, 0, group);
  const tile = kit.lambert(kit.tex(art.roofTile(...roofs), [2, 1]), { side: THREE.DoubleSide });
  const rise = h * 0.72, slant = Math.hypot(d / 2 + 0.35, rise);
  for (const side of [1, -1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.14, slant), tile);
    slab.rotation.x = side * Math.atan2(rise, d / 2 + 0.35);
    slab.castShadow = slab.receiveShadow = true;
    kit.add(slab, 0, h + rise / 2, side * (d / 2 + 0.35) / 2, group);
  }
  const gable = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise - 0.08)]);
  for (const side of [1, -1]) {
    const end = new THREE.Mesh(new THREE.ShapeGeometry(gable), kit.lambert(null, { color: 0x9c8468, side: THREE.DoubleSide }));
    end.rotation.y = Math.PI / 2;
    kit.add(end, side * (w / 2 - 0.01), h, 0, group);
  }
  const wood = kit.lambert(kit.tex(art.woodTile()));
  kit.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.08), wood), 0, 0.62, d / 2 + 0.03, group);
  kit.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 1, 0.45), kit.lambert(kit.tex(art.stoneTile(), [0.4, 0.5]))), w * 0.28, h + rise * 0.8, -d * 0.18, group);
  const pane = kit.tex(art.windowPane()), lit = mood.lamp > 0;
  [-w * 0.3, w * 0.3].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.72), new THREE.MeshBasicMaterial({ map: pane, color: lit ? new THREE.Color(1.5, 1.25, 1).multiplyScalar(0.6 + mood.lamp * 0.7) : new THREE.Color(0.45, 0.55, 0.7) }));
    kit.add(win, wx, h * 0.56, d / 2 + 0.02, group);
  });
  group.rotation.y = turn;
  kit.add(group, x, 0, z);
  if (lit) kit.halo(0xffb454, 2.4, x + Math.sin(turn) * (d / 2 + 0.4), h * 0.55, z + Math.cos(turn) * (d / 2 + 0.4), 0.22 * mood.lamp);
}
function stall(kit, x, z) {
  const wood = kit.lambert(kit.tex(art.woodTile())), cloth = kit.lambert(kit.tex(art.clothTile(), [1, 0.5]), { side: THREE.DoubleSide, emissive: 0x1c0c08 });
  kit.box(2, 0.8, 0.9, x, 0.4, z, wood, 0.3);
  [[-0.95, 0.4], [0.95, -0.2], [-0.8, -0.5], [1.05, -1.05]].forEach(([dx, dz]) => kit.box(0.1, 2, 0.1, x + dx, 1, z + dz, wood));
  kit.box(2.5, 0.08, 1.5, x, 2.05, z - 0.15, cloth, 0.3).rotation.x = 0.22;
  reseed(81);
  for (let i = 0; i < 9; i++) kit.solid(new THREE.SphereGeometry(0.13, 6, 5), x - 0.7 + i * 0.18, 0.9, z + 0.15 - i * 0.05 + between(-0.1, 0.1), kit.lambert(null, { color: pick([0xd8503c, 0xe8a83c, 0x7cb84a]) }));
}
function well(kit, x, z) {
  const stone = kit.lambert(kit.tex(art.stoneTile(), [2, 0.5])), wood = kit.lambert(kit.tex(art.woodTile()));
  kit.solid(new THREE.CylinderGeometry(0.85, 0.9, 0.75, 14), x, 0.37, z, stone);
  kit.solid(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 14), x, 0.76, z, kit.lambert(null, { color: 0x142a48 }));
  [-0.75, 0.75].forEach((dx) => kit.box(0.14, 1.8, 0.14, x + dx, 1.3, z, wood));
  kit.solid(new THREE.ConeGeometry(1.25, 0.75, 4), x, 2.5, z, kit.lambert(kit.tex(art.roofTile('#8c3a3c', '#5c2030', '#b85a4c'), [2, 1]), { flatShading: true }), Math.PI / 4);
}
function village(kit, { moving }) {
  const { mood } = kit;
  mountains(kit); floor(kit, 'village'); lights(kit, 0xff9444, 0.9, moving);
  house(kit, -6.6, -4.6, { turn: 0.42, roof: 0 });
  house(kit, -1.5, -8.4, { w: 3.2, h: 2, turn: 0.05, roof: 2 });
  house(kit, 8, -5.6, { w: 3.8, h: 2.5, turn: -0.45, roof: 1 });
  house(kit, 3.4, -11.5, { w: 3, h: 1.8, turn: -0.1, roof: 0 });
  house(kit, -11.5, -8.8, { w: 3.4, h: 2.6, turn: 0.3, roof: 1 });
  [[-9.6, -2.4, 4.4, 0], [10.6, -1, 4.8, 0], [-10.6, 2.6, 4, 1], [12.4, -8, 5.2, 0], [1.2, -13, 4.2, 1], [-5.4, -12, 4.6, 0], [11.4, 3.8, 3.8, 1]]
    .forEach(([x, z, h, v]) => kit.billboard(art.oak(v), h, x, z, { glow: 0.1 * mood.glow + 0.03 }));
  [[-9.2, 7, 5, 0], [9.8, 6.6, 4.4, 0]].forEach(([x, z, h, v]) => kit.billboard(art.oak(v), h, x, z, { glow: 0.02, shadow: false }));
  forestLine(kit, [], 2, 24);
  stall(kit, -6.9, -0.9); barrel(kit, -3.6, -4); crates(kit, 6.4, -2.2);
  well(kit, 4.9, -3.6);
  fence(kit, -12, 1.2, 4, 0.2); fence(kit, 7.6, 0.4, 5, 0.18);
  lantern(kit, 2.45, -4.5, moving); lantern(kit, -3.4, -2.9, moving);
  campfire(kit, KEY, 0.95, moving);
  const wood = kit.lambert(kit.tex(art.woodTile()));
  [[-2.6, -1.8, 0.6], [0.9, -1.6, -0.5]].forEach(([x, z, a]) => { kit.box(1.5, 0.14, 0.45, x, 0.42, z, wood, a); [-0.55, 0.55].forEach((d) => kit.box(0.14, 0.4, 0.36, x + Math.cos(a) * d, 0.2, z - Math.sin(a) * d, wood, a)); });
  [[-8, -3.1], [-5.1, -2.9], [6.4, -4.6], [9.6, -3.6], [-1.4, -6.5], [2.4, -6.9], [-7.6, 3.4], [7.8, 3.6]].forEach(([x, z], i) => kit.billboard(art.bush(2), 0.75 + (i % 3) * 0.15, x, z, { glow: 0.1 * mood.glow + 0.02 }));
  scatter(kit, 212, 70, [art.tuft(0), art.tuft(2, '#e890b0'), art.tuft(3, '#f2cf5c')], [0.26, 0.46], (x, z) => (x / 8) ** 2 + ((z + 0.4) / 5) ** 2 < 1 || (Math.abs(x - 1) < 3 && z > 0), moving);
  return { embers: [V(KEY.x, 0.5, KEY.z)], fly: [2.2, 2.6, 0.8], mote: [1.4, 0.7, 0.85] };
}

/* ===== 3. CRYSTAL FOREST ===== */
function crystals(kit, x, z, size, colour, moving, light = 0) {
  const { mood } = kit;
  const c = new THREE.Color(colour);
  const material = new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(0.7), emissive: c, emissiveIntensity: 0.35 + 0.5 * mood.glow, flatShading: true });
  reseed(Math.round(x * 31 + z * 17) + 900);
  [[0, 0, 1], [0.42, 0.12, 0.62], [-0.4, 0.08, 0.5], [0.16, -0.32, 0.72], [-0.2, 0.34, 0.36]].forEach(([dx, dz, k]) => {
    const shard = kit.solid(new THREE.OctahedronGeometry(0.34 * size, 0), x + dx * size, 0.62 * size * k, z + dz * size, material, between(0, 3));
    shard.scale.set(0.75, 2.4 * k, 0.75);
    shard.rotation.z = -dx * 0.55; shard.rotation.x = dz * 0.55;
  });
  const glow = kit.halo(colour, 3.2 * size, x, 0.8 * size, z + 0.3, 0.3 * mood.halo);
  const lamp = light ? kit.add(new THREE.PointLight(colour, light * (0.3 + mood.halo), 8 * size, 1.7), x, 1.1 * size, z + 0.4) : null;
  moving.push((time) => {
    const pulse = Math.sin(time * 1.7 + x);
    material.emissiveIntensity = 0.35 + 0.5 * mood.glow + pulse * 0.14 * mood.glow;
    glow.material.opacity = (0.3 + pulse * 0.08) * mood.halo;
    if (lamp) lamp.intensity = light * (0.3 + mood.halo) * (1 + pulse * 0.15);
  });
}
function forest(kit, { moving, time }) {
  const { mood } = kit;
  mountains(kit); floor(kit, 'forest'); lights(kit, 0x78d8ff, 0.62, moving);
  terraces(kit, [[-12, -9, 7, 2.2, 4], [11.4, -8.8, 7, 2.6, 4], [13.4, -2.6, 4, 1, 3]]);
  forestLine(kit, [[-12.8, -8.8, 7.4, 2.2, 3], [-9.8, -9.6, 5.6, 2.2, 3], [-6.6, -9, 6.8, 0, 1], [-3.4, -11, 5.2, 0, 3], [0.6, -12.6, 6, 0, 1], [3.6, -10.4, 4.6, 0, 3], [8.6, -9.2, 6.2, 2.6, 1], [12.4, -8.6, 7.8, 2.6, 3],
    [-8.8, -4.4, 7, 0, 3], [-11.4, -0.8, 7.6, 0, 1], [-8.2, 1.8, 5.2, 0, 3], [9.2, -4.8, 6.4, 0, 1], [11.2, -0.4, 7.4, 0, 3], [13, 3.2, 6, 0, 1]], 3, 34);
  [[-8.6, 6.8, 6.4], [9, 6.4, 5.8]].forEach(([x, z, h]) => kit.billboard(art.pine(3), h, x, z, { glow: 0.03, shadow: false }));
  /* the great crystal takes the place of a camp fire */
  const core = new THREE.MeshLambertMaterial({ color: 0x6ac8e8, emissive: 0x58c8ff, emissiveIntensity: 0.55 + 0.4 * mood.glow, flatShading: true });
  const heart = kit.solid(new THREE.OctahedronGeometry(0.64, 0), KEY.x, 1.6, KEY.z, core);
  heart.scale.set(0.74, 1.75, 0.74);
  const moons = [0, 1, 2].map(() => { const m = kit.solid(new THREE.OctahedronGeometry(0.17, 0), KEY.x, 1.6, KEY.z, core); m.scale.set(0.75, 1.5, 0.75); return m; });
  const aura = kit.halo(0x6fd8ff, 5, KEY.x, 1.6, KEY.z + 0.25, 0.42 * mood.halo);
  const rock = kit.lambert(kit.tex(art.stoneTile(), [0.5, 0.5]), { flatShading: true });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; kit.solid(new THREE.DodecahedronGeometry(0.22, 0), KEY.x + Math.cos(a) * 0.85, 0.1, KEY.z + Math.sin(a) * 0.65, rock, a).scale.y = 0.6; }
  moving.push((t, flicker, calm) => {
    const at = calm ? 0 : t;
    heart.rotation.y = 0.4 + at * 0.7; heart.position.y = 1.6 + Math.sin(at * 1.6) * 0.14;
    moons.forEach((m, i) => { const a = at * 0.8 + i * 2.09; m.position.set(KEY.x + Math.cos(a) * 1.05, 1.2 + i * 0.28 + Math.sin(at * 2 + i) * 0.1, KEY.z + Math.sin(a) * 0.55); m.rotation.y = at * 1.4 + i; });
    aura.material.opacity = (0.42 + Math.sin(at * 2.2) * 0.07) * mood.halo;
  });
  crystals(kit, -5.6, -3.2, 1.5, 0x8a6cff, moving, 12);
  crystals(kit, 4.6, -5.4, 1.2, 0x45d8e8, moving, 8);
  crystals(kit, -7.4, 0.2, 0.8, 0x45d8e8, moving);
  crystals(kit, 8, -2.2, 1, 0xd06cff, moving, 6);
  crystals(kit, -0.6, -6.8, 0.8, 0xd06cff, moving);
  crystals(kit, 7, 3, 0.55, 0x8a6cff, moving);
  water(kit, 5.4, -2.9, 2.2, 1.3, WATER[time], moving);
  const caps = [art.mushrooms(), art.mushrooms(['#4a2478', '#8a4ad0', '#c690ff', '#f2dcff'])];
  [[-6.3, 2.1], [8.6, 0.4], [-7.4, -2], [7.2, 2], [-3.4, -4.8], [2.2, -4.2], [-2.2, -6], [9.4, -3.8], [-9.6, 4], [1.2, -7.8], [-4.6, 4.6], [6.4, 5.2]].forEach(([x, z], i) => {
    kit.billboard(caps[i % 2], 0.45 + (i % 3) * 0.2, x, z, { glow: 0.65 * mood.glow, shadow: false });
    kit.halo(i % 2 ? 0xb070ff : 0x45e0c8, 1.5, x, 0.35, z + 0.1, 0.22 * mood.halo);
  });
  [[-7.9, -1.1], [-6.9, -5.8], [2.6, -6.2], [8.4, -1.4], [-7.2, 3.8], [7.8, 3.8]].forEach(([x, z], i) => kit.billboard(art.bush(3), 0.85 + (i % 3) * 0.18, x, z, { glow: 0.14 * mood.glow + 0.02 }));
  scatter(kit, 222, 150, [art.tuft(0), art.tuft(1), art.tuft(2, '#7ef2da'), art.tuft(3, '#c690ff')], [0.3, 0.58], inClearing, moving);
  return { embers: [V(KEY.x, 0.9, KEY.z)], spark: [0.9, 2.4, 3.2], fly: [0.8, 2.6, 3], mote: [0.7, 1, 1.4] };
}

/* ===== 4. SKY FORTRESS ===== */
function tower(kit, x, z, radius, height, moving) {
  const { mood } = kit;
  const stone = kit.lambert(kit.tex(art.stoneTile(), [4, height / 2.2]), { color: 0xc4c0e0 });
  kit.solid(new THREE.CylinderGeometry(radius, radius * 1.08, height, 14), x, height / 2, z, stone);
  kit.solid(new THREE.CylinderGeometry(radius * 1.22, radius * 1.22, 0.3, 14), x, height, z, stone);
  kit.solid(new THREE.ConeGeometry(radius * 1.35, radius * 2.2, 14), x, height + 0.15 + radius * 1.1, z, kit.lambert(kit.tex(art.roofTile('#54388c', '#34205e', '#7c58b8'), [4, 2])));
  const pane = kit.tex(art.windowPane());
  [height * 0.38, height * 0.7].forEach((y) => kit.add(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.62),
    new THREE.MeshBasicMaterial({ map: pane, color: mood.lamp > 0 ? new THREE.Color(1.8, 1.5, 1.1) : new THREE.Color(0.45, 0.55, 0.7) })), x, y, z + radius * 1.09));
  flag(kit, x + 0.35, height + radius * 2.2 + 0.35, z, 0.55, moving);
}
function flag(kit, x, y, z, size, moving) {
  const geo = new THREE.PlaneGeometry(size, size * 1.75, 6, 8);
  const home = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, kit.lambert(kit.tex(art.banner()), { side: THREE.DoubleSide, alphaTest: 0.5, emissive: 0x240a10 }));
  cloth.castShadow = true;
  kit.add(cloth, x, y, z);
  moving.push((time, flicker, calm) => {
    if (calm) return;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const hang = 0.5 - home[i * 3 + 1] / (size * 1.75);
      p.setZ(i, Math.sin(time * 2.6 + home[i * 3] * 5 + home[i * 3 + 1] * 3 + x) * 0.09 * hang);
    }
    p.needsUpdate = true;
  });
}
function brazier(kit, at, size, moving) {
  const iron = kit.lambert(null, { color: 0x3a3450, flatShading: true });
  kit.solid(new THREE.CylinderGeometry(0.16 * size, 0.34 * size, 0.5 * size, 8), at.x, 0.25 * size, at.z, iron);
  kit.solid(new THREE.CylinderGeometry(0.62 * size, 0.34 * size, 0.34 * size, 10), at.x, 0.66 * size, at.z, iron);
  kit.solid(new THREE.TorusGeometry(0.62 * size, 0.05, 6, 20), at.x, 0.84 * size, at.z, kit.lambert(null, { color: 0xc8902c, emissive: 0x3a2408 })).rotation.x = Math.PI / 2;
  flames(kit, at, size * 0.82, moving, 0.78 * size);
  kit.halo(0xff8a34, 4.2 * size, at.x, 1.3 * size, at.z + 0.25, 0.48 * kit.mood.halo);
}
function fortress(kit, { moving }) {
  const { mood } = kit;
  /* no mountains up here: a sea of clouds and drifting islands */
  reseed(131);
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const cloud = kit.flat(art.cloudPuff(i % 4), between(9, 17), between(3, 5.5), between(-30, 30), between(-0.2, 1.7), between(-40, -22), { opacity: 0.85, color: new THREE.Color(mood.far[1]).lerp(new THREE.Color(0xffffff), 0.25) });
    cloud.renderOrder = -2;
    clouds.push({ cloud, x: cloud.position.x, speed: between(0.12, 0.4) });
  }
  const islands = [[-11, 5.4, -30, 4.2], [-3.5, 4.2, -38, 2.4], [13.5, 5.8, -28, 3.4]].map(([x, y, z, size], i) => {
    const rock = kit.flat(art.floatingRock(i), size, size * 0.9, x, y, z, { color: new THREE.Color(mood.near[1]).lerp(new THREE.Color(0xffffff), 0.45) });
    rock.renderOrder = -1;
    return { rock, y };
  });
  moving.push((time, flicker, calm) => {
    if (calm) return;
    clouds.forEach(({ cloud, x, speed }) => { cloud.position.x = ((x + time * speed + 34) % 68) - 34; });
    islands.forEach(({ rock, y }, i) => { rock.position.y = y + Math.sin(time * 0.6 + i * 2) * 0.22; });
  });
  floor(kit, 'fortress'); lights(kit, 0xff8c3c, 1, moving);
  const stone = kit.lambert(kit.tex(art.stoneTile(), [14, 0.7]), { color: 0xc4c0e0 });
  const merlonStone = kit.lambert(kit.tex(art.stoneTile(), [0.4, 0.3]), { color: 0xc4c0e0 });
  kit.box(30, 1.25, 0.7, 0, 0.62, -9.2, stone);
  for (let x = -14; x <= 14; x += 1.5) kit.box(0.75, 0.55, 0.75, x, 1.52, -9.2, merlonStone);
  tower(kit, -9.2, -8, 1.35, 4.4, moving);
  tower(kit, 9.6, -8.2, 1.2, 3.8, moving);
  /* pillars with banners */
  const pale = kit.lambert(kit.tex(art.stoneTile(), [1, 1.6]), { color: 0xd8d4f0 });
  [[-6.4, -4.6], [-1.9, -6.2], [3.2, -6.2], [7.6, -4.6]].forEach(([x, z], i) => {
    kit.box(0.85, 0.3, 0.85, x, 0.15, z, pale);
    kit.solid(new THREE.CylinderGeometry(0.26, 0.3, 3, 10), x, 1.8, z, pale);
    kit.box(0.75, 0.25, 0.75, x, 3.42, z, pale);
    if (i === 0 || i === 3) flag(kit, x, 2.35, z + 0.42, 0.8, moving);
  });
  /* glowing orbs on the two inner pillars */
  [[-1.9, -6.2], [3.2, -6.2]].forEach(([x, z]) => {
    const orb = kit.solid(new THREE.OctahedronGeometry(0.28, 0), x, 3.95, z, new THREE.MeshLambertMaterial({ color: 0x7ac0ff, emissive: 0x4a9cff, emissiveIntensity: 0.5 + 0.5 * mood.glow, flatShading: true }));
    kit.halo(0x78b8ff, 1.8, x, 3.95, z + 0.2, 0.36 * mood.halo);
    moving.push((time, flicker, calm) => { if (!calm) { orb.rotation.y = time; orb.position.y = 3.95 + Math.sin(time * 1.5 + x) * 0.1; } });
  });
  brazier(kit, KEY, 1, moving);
  brazier(kit, V(5.4, 0, -3.2), 0.82, moving);
  brazier(kit, V(-6.9, 0, 0.1), 0.72, moving);
  kit.add(new THREE.PointLight(0xff8c3c, 12 * mood.halo, 8, 1.7), 5.4, 1.5, -2.8);
  crates(kit, -8.6, -3.4); barrel(kit, 8.8, -2.4); barrel(kit, 9.6, -1.7);
  return { embers: [V(KEY.x, 1.1, KEY.z), V(5.4, 0.9, -3.2), V(-6.9, 0.8, 0.1)], mote: [1.3, 1.2, 1.5] };
}

const BUILDERS = { camp, village, forest, fortress };

/** Fills `kit` with a place. Returns what moves and what floats in the air there. */
export function buildPlace(place, time, kit) {
  const moving = [];
  backdrop(kit, { moving });
  const air = BUILDERS[place](kit, { moving, time });
  return { ...air, update: (t, flicker, calm) => moving.forEach((step) => step(t, flicker, calm)) };
}
