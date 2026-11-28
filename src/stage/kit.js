/** Building blocks for the 3D scene: flat pixel sprites standing in a lit world, boxes, glows. */
import * as THREE from 'three';
import { canvasOf } from './pix.js';
import { glowTexture } from './textures.js';

/** The camp fire (or the crystal, or the brazier) that lights the middle of every place. */
export const KEY = new THREE.Vector3(-0.9, 1.1, -0.1);

export function createKit(parent, mood) {
  const textures = new Map();
  const tex = (canvas, repeat) => {
    const id = repeat ? null : canvas;
    if (id && textures.has(id)) return textures.get(id);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    textures.set(id || t, t);
    return t;
  };
  const lambert = (map, extra) => new THREE.MeshLambertMaterial({ map, ...extra });
  const add = (object, x = 0, y = 0, z = 0, to = parent) => { object.position.set(x, y, z); to.add(object); return object; };

  /* lit by the scene, facing the camera, and casting a shadow in its own shape */
  function billboard(canvas, height, x, z, { y = 0, glow = 0.14, shadow = true } = {}) {
    const map = tex(canvas), width = height * canvas.width / canvas.height;
    const geo = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
    const n = new THREE.Vector3().subVectors(KEY, new THREE.Vector3(x, height / 2, z)).normalize().multiplyScalar(0.75).add(new THREE.Vector3(0, 0.55, 0.65)).normalize();
    for (let i = 0; i < 4; i++) geo.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow }));
    if (shadow) {
      mesh.castShadow = true;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
      mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
    }
    return add(mesh, x, y, z);
  }
  /** Switches the picture of a billboard (animation frames). */
  function frameOf(mesh, canvas) {
    const map = tex(canvas);
    if (mesh.material.map === map) return;
    mesh.material.map = mesh.material.emissiveMap = map;
    if (mesh.customDepthMaterial) { mesh.customDepthMaterial.map = map; mesh.customDistanceMaterial.map = map; }
  }

  function solid(geo, x, y, z, material, ry = 0) {
    const mesh = add(new THREE.Mesh(geo, material), x, y, z);
    mesh.rotation.y = ry; mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  const box = (w, h, d, x, y, z, material, ry) => solid(new THREE.BoxGeometry(w, h, d), x, y, z, material, ry);

  /** A flat picture that ignores light and fog: sky, moon, mountains. */
  const flat = (canvas, w, h, x, y, z, extra) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex(canvas), transparent: true, fog: false, depthWrite: false, ...extra })), x, y, z);

  let dot = null, darkDot = null;
  function halo(colour, size, x, y, z, opacity = 1) {
    dot = dot || glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(dot), color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sprite.scale.set(size, size, 1);
    return add(sprite, x, y, z);
  }
  /** A soft contact shadow on the ground. */
  function blob(x, z, rx, rz, strength = 0.55) {
    darkDot = darkDot || glowTexture('rgba(0,0,0,1)', 'rgba(0,0,0,0)');
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), new THREE.MeshBasicMaterial({ map: tex(darkDot), transparent: true, opacity: strength, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    return add(mesh, x, 0.02, z);
  }

  /* a soft vertical beam, used for light shafts and the quest light */
  let beamCanvas = null;
  function beam() {
    if (beamCanvas) return beamCanvas;
    beamCanvas = canvasOf(64, 256);
    const g = beamCanvas.getContext('2d'), across = g.createLinearGradient(0, 0, 64, 0);
    across.addColorStop(0, 'rgba(255,255,255,0)'); across.addColorStop(0.5, 'rgba(255,255,255,1)'); across.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = across; g.fillRect(0, 0, 64, 256);
    const down = g.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, 'rgba(0,0,0,0)'); down.addColorStop(0.35, 'rgba(0,0,0,0)'); down.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = down; g.fillRect(0, 0, 64, 256);
    return beamCanvas;
  }

  /** Frees everything that was added to `parent` through this kit. */
  function dispose() {
    parent.traverse((o) => {
      o.geometry?.dispose();
      [o.material, o.customDepthMaterial, o.customDistanceMaterial].flat().forEach((m) => m?.dispose());
      if (o.isLight) o.dispose?.();
    });
    textures.forEach((t) => t.dispose());
    textures.clear();
    parent.clear();
  }

  return { parent, mood, tex, lambert, add, billboard, frameOf, solid, box, flat, halo, blob, beam, dispose };
}

/** Disposes one short-lived effect mesh (its textures are kept by the kit). */
export function discard(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}
