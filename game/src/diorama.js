// The kampung stadium as a 3D miniature diorama, built once: a painted pitch (stripes, worn mud,
// rain pools, chalk lines), bamboo goals with nets, a bamboo fence, the zinc-roofed houses along
// the far touchline, palms, lamp posts with warm light pools, string lights and the umbrella
// crowd. Everything is cel-shaded with a three-step toon ramp and an ink outline.
// World units are metres: x runs along the pitch (pitch x - 50), z across it (pitch y - 28).
import * as THREE from '../vendor/three.module.min.js';
import { PITCH, PUDDLES, TEAMS } from './config.js';

export const toWX = (mx) => mx - PITCH.length / 2;
export const toWZ = (my) => my - PITCH.width / 2;
const INK = '#231f3f';

/** Shared toon materials: a three-step light ramp, and an inverted-hull outline. */
export function createMaterials() {
  const ramp = new THREE.DataTexture(new Uint8Array([125, 125, 125, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const toons = new Map();
  const outlines = new Map();
  const toon = (color) => {
    if (!toons.has(color)) toons.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
    return toons.get(color);
  };
  const outline = (width) => {
    const key = width.toFixed(3);
    if (!outlines.has(key)) {
      const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${key};`);
      };
      m.customProgramCacheKey = () => `outline${key}`;
      outlines.set(key, m);
    }
    return outlines.get(key);
  };
  return { ramp, toon, outline };
}

/** Adds a mesh (with an optional ink outline) to a parent and returns it. */
export function addMesh(mats, parent, geo, material, o = {}) {
  const mesh = new THREE.Mesh(geo, typeof material === 'string' ? mats.toon(material) : material);
  mesh.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  mesh.castShadow = o.cast ?? true;
  mesh.receiveShadow = o.receive ?? true;
  if (o.outline) mesh.add(new THREE.Mesh(geo, mats.outline(o.outline)));
  parent.add(mesh);
  return mesh;
}

/** The pitch surface painted on a canvas: stripes, mud in the goalmouths, puddles, chalk lines. */
function paintPitch() {
  const cw = 2048;
  const ch = 1280;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f5a37';
  ctx.fillRect(0, 0, cw, ch);
  // The texture covers 118 x 72 m; the pitch sits in the middle of it.
  const sx = cw / 118;
  const sy = ch / 72;
  const px = (mx) => (mx + 9) * sx;
  const py = (my) => (my + 8) * sy;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2b7a4b' : '#23683f';
    ctx.fillRect(px(i * 10), py(-3), 10 * sx + 1, (PITCH.width + 6) * sy);
  }
  const mud = (mx, my, rx, ry, count) => {
    for (let i = 0; i < count; i += 1) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = Math.sqrt((i + 0.5) / count);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(92,68,40,0.34)' : 'rgba(46,32,20,0.28)';
      ctx.beginPath();
      ctx.ellipse(px(mx) + Math.cos(a) * rx * sx * r, py(my) + Math.sin(a) * ry * sy * r, 16, 11, a, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  mud(4, PITCH.width / 2, 7.5, 9, 120);
  mud(PITCH.length - 4, PITCH.width / 2, 7.5, 9, 120);
  mud(PITCH.length / 2, PITCH.width / 2, 5, 5.5, 70);
  for (const p of PUDDLES) {
    ctx.save();
    ctx.translate(px(p.x), py(p.y));
    ctx.rotate(p.tilt);
    const rx = p.rx * sx;
    const ry = p.ry * sy;
    ctx.fillStyle = 'rgba(65,48,30,0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 7, ry + 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(-rx * 0.2, -ry * 0.2, 2, 0, 0, rx);
    g.addColorStop(0, 'rgba(138,184,216,0.92)');
    g.addColorStop(0.7, 'rgba(54,88,116,0.92)');
    g.addColorStop(1, 'rgba(30,50,68,0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,212,136,0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.4, -ry * 0.2);
    ctx.lineTo(rx * 0.2, -ry * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(246,244,228,0.92)';
  ctx.lineWidth = 7;
  const L = PITCH.length;
  const Wd = PITCH.width;
  ctx.strokeRect(px(0), py(0), L * sx, Wd * sy);
  ctx.beginPath();
  ctx.moveTo(px(L / 2), py(0));
  ctx.lineTo(px(L / 2), py(Wd));
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(px(L / 2), py(Wd / 2), PITCH.centreRadius * sx, PITCH.centreRadius * sy, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : L - PITCH.boxDepth;
    ctx.strokeRect(px(x0), py((Wd - PITCH.boxWidth) / 2), PITCH.boxDepth * sx, PITCH.boxWidth * sy);
    const s0 = side === 0 ? 0 : L - PITCH.sixDepth;
    ctx.strokeRect(px(s0), py((Wd - PITCH.sixWidth) / 2), PITCH.sixDepth * sx, PITCH.sixWidth * sy);
    const spot = side === 0 ? PITCH.penaltySpot : L - PITCH.penaltySpot;
    ctx.fillStyle = 'rgba(246,244,228,0.92)';
    ctx.beginPath();
    ctx.arc(px(spot), py(Wd / 2), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const a0 = side === 0 ? -0.92 : Math.PI - 0.92;
    ctx.ellipse(px(spot), py(Wd / 2), 8 * sx, 8 * sy, 0, a0, a0 + 1.84);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(px(L / 2), py(Wd / 2), 7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A soft radial pool of warm lamplight, laid on the grass with additive blending. */
function lightPoolTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,214,138,0.42)');
  g.addColorStop(0.45, 'rgba(255,192,102,0.16)');
  g.addColorStop(1, 'rgba(255,192,102,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A bamboo goal on one goal line, with a net whose back panel can bulge. Returns the net mesh. */
function buildGoal(mats, scene, side) {
  const g = new THREE.Group();
  const x = side === 0 ? -PITCH.length / 2 : PITCH.length / 2;
  const dir = side === 0 ? -1 : 1;
  const hw = PITCH.goalWidth / 2;
  const h = PITCH.crossbar;
  const d = PITCH.goalDepth;
  const post = new THREE.CylinderGeometry(0.14, 0.16, h, 8);
  const bar = new THREE.CylinderGeometry(0.14, 0.14, hw * 2, 8);
  const depth = new THREE.CylinderGeometry(0.1, 0.1, d, 8);
  for (const sz of [-hw, hw]) {
    addMesh(mats, g, post, '#edd892', { x, y: h / 2, z: sz, outline: 0.05 });
    addMesh(mats, g, depth, '#d4bc74', { x: x + dir * (d / 2), y: h, z: sz, rz: Math.PI / 2, outline: 0.04 });
    addMesh(mats, g, post, '#d4bc74', { x: x + dir * d, y: h / 2, z: sz, outline: 0.04 });
  }
  addMesh(mats, g, bar, '#edd892', { x, y: h, z: 0, rx: Math.PI / 2, outline: 0.05 });
  addMesh(mats, g, bar, '#d4bc74', { x: x + dir * d, y: h, z: 0, rx: Math.PI / 2, outline: 0.04 });
  const netMat = new THREE.MeshBasicMaterial({ color: '#eef4fa', wireframe: true, transparent: true, opacity: 0.42 });
  const net = addMesh(mats, g, new THREE.BoxGeometry(d, h, hw * 2, 4, 4, 10), netMat, { x: x + dir * (d / 2), y: h / 2, z: 0, cast: false, receive: false });
  scene.add(g);
  return net;
}

function buildHouse(mats, scene, x, z, w, d, h, i, litWindow) {
  const walls = ['#efe3c8', '#f6dccb', '#e3ecf3', '#fbe8c2'];
  const roofs = ['#c4553a', '#646e78', '#4f5e53', '#8c5236'];
  const awnings = ['#3d9a7a', '#d0603f', '#e2a33a', '#2f6fb0'];
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addMesh(mats, g, new THREE.BoxGeometry(w, h, d), walls[i % 4], { y: h / 2, outline: 0.1 });
  addMesh(mats, g, new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.72, 4), roofs[i % 4], { y: h * 1.34, ry: Math.PI / 4, outline: 0.1 });
  for (const wx of [-w * 0.25, w * 0.25]) {
    addMesh(mats, g, new THREE.PlaneGeometry(w * 0.22, h * 0.32), litWindow, { x: wx, y: h * 0.56, z: d / 2 + 0.04, cast: false });
  }
  if (i % 2 === 0) addMesh(mats, g, new THREE.BoxGeometry(w * 0.92, 0.24, 1.5), awnings[i % 4], { y: h * 0.44, z: d / 2 + 0.7, rx: 0.25, outline: 0.06 });
  scene.add(g);
}

function buildPalm(mats, scene, x, z, s) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addMesh(mats, g, new THREE.CylinderGeometry(0.28 * s, 0.45 * s, 6.5 * s, 7), '#6b4c30', { y: 3.2 * s, outline: 0.06 });
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const frond = addMesh(mats, g, new THREE.ConeGeometry(0.75 * s, 4.2 * s, 5), i % 2 ? '#2e6338' : '#3a7a46', {
      x: Math.cos(a) * 1.6 * s, y: 6.2 * s, z: Math.sin(a) * 1.6 * s, rx: Math.PI / 2.2, ry: -a + Math.PI / 2, outline: 0.05,
    });
    frond.rotation.order = 'YXZ';
  }
  scene.add(g);
}

/**
 * Builds the static stadium into the scene. Returns the parts that move: the two nets (for the
 * bulge) and the crowd's umbrellas by team (they bob when their side scores).
 */
export function buildDiorama(scene, mats) {
  addMesh(mats, scene, new THREE.PlaneGeometry(360, 240), '#1b1813', { rx: -Math.PI / 2, y: -0.05, cast: false });
  const pitchMat = new THREE.MeshToonMaterial({ map: paintPitch(), gradientMap: mats.ramp });
  addMesh(mats, scene, new THREE.PlaneGeometry(118, 72), pitchMat, { rx: -Math.PI / 2, x: 0, y: 0.01, z: 0, cast: false });
  const nets = [buildGoal(mats, scene, 0), buildGoal(mats, scene, 1)];

  const railX = new THREE.CylinderGeometry(0.16, 0.16, 112, 8);
  const railZ = new THREE.CylinderGeometry(0.16, 0.16, 68, 8);
  addMesh(mats, scene, railX, '#d8c074', { y: 1.1, z: -33, rz: Math.PI / 2, outline: 0.05 });
  addMesh(mats, scene, railX, '#d8c074', { y: 1.1, z: 33, rz: Math.PI / 2, outline: 0.05 });
  addMesh(mats, scene, railZ, '#d8c074', { x: -56, y: 1.1, rx: Math.PI / 2, outline: 0.05 });
  addMesh(mats, scene, railZ, '#d8c074', { x: 56, y: 1.1, rx: Math.PI / 2, outline: 0.05 });

  const litWindow = new THREE.MeshBasicMaterial({ color: '#ffcf7a' });
  for (let i = 0; i < 9; i += 1) buildHouse(mats, scene, -46 + i * 11.5, -41, 7.6 + (i % 3) * 1.1, 6.2, 3.8 + (i % 2) * 1.1, i, litWindow);
  buildPalm(mats, scene, -60, -35, 1.15);
  buildPalm(mats, scene, 60, -35, 1.1);
  buildPalm(mats, scene, -60, 30, 1);
  buildPalm(mats, scene, 60, 30, 1);

  const pool = new THREE.MeshBasicMaterial({ map: lightPoolTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  for (const [lx, lz] of [[-56, -33], [56, -33], [-56, 33], [56, 33]]) {
    addMesh(mats, scene, new THREE.CylinderGeometry(0.22, 0.32, 16, 6), '#353a45', { x: lx, y: 8, z: lz, outline: 0.06 });
    addMesh(mats, scene, new THREE.BoxGeometry(1.8, 0.75, 0.9), lamp, { x: lx * 0.95, y: 16, z: lz * 0.94, ry: Math.atan2(-lx, -lz), cast: false });
    addMesh(mats, scene, new THREE.PlaneGeometry(54, 54), pool, { x: lx * 0.72, y: 0.05, z: lz * 0.68, rx: -Math.PI / 2, cast: false, receive: false });
  }
  const bulbs = ['#ffcf7a', '#ff9e6a', '#9fe8ff'].map((color) => new THREE.MeshBasicMaterial({ color }));
  const bulb = new THREE.SphereGeometry(0.26, 8, 6);
  for (let i = 0; i < 30; i += 1) {
    const sag = Math.abs(Math.sin((i / 29) * Math.PI * 4)) * 0.7;
    addMesh(mats, scene, bulb, bulbs[i % 3], { x: -54 + i * 3.72, y: 2.8 - sag, z: -33, cast: false });
  }

  // The crowd: umbrellas in club colours behind each goal, neighbours along the far fence.
  const umbrella = new THREE.ConeGeometry(1.45, 0.68, 8);
  const crowd = [[], []];
  const neutral = ['#ffc24b', '#3d9fcf', '#e6dcc4', '#6b2a3c'];
  for (let team = 0; team < 2; team += 1) {
    const side = team === 0 ? -1 : 1;
    const palette = [TEAMS[team].kit, TEAMS[team].crowd[1], TEAMS[team].kit, neutral[team]];
    for (let i = 0; i < 30; i += 1) {
      const ux = side * (59 + (i % 3) * 2.3);
      const uz = -30 + Math.floor(i / 3) * 6.4 + (i % 2) * 2.1;
      const m = addMesh(mats, scene, umbrella, palette[(i * 7) % 4], { x: ux, y: 2.2 + (i % 2) * 0.25, z: uz, outline: 0.06 });
      m.userData.baseY = m.position.y;
      m.userData.phase = i * 1.7;
      crowd[team].push(m);
    }
  }
  for (let i = 0; i < 28; i += 1) {
    const team = i < 14 ? 0 : 1;
    const m = addMesh(mats, scene, umbrella, i % 3 === 0 ? neutral[i % 4] : TEAMS[team].crowd[i % 2], { x: -52 + i * 3.85, y: 2.1 + (i % 2) * 0.2, z: -35.6 - (i % 2) * 1.4, outline: 0.06 });
    m.userData.baseY = m.position.y;
    m.userData.phase = i * 2.3;
    crowd[team].push(m);
  }
  return { nets, crowd };
}
