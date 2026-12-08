// The kampung stadium as a 3D miniature diorama, built once on a block of earth with a wooden
// plinth and a painted sky board: a painted pitch (stripes, worn mud, chalk lines), rain pools
// with their own water shader, bamboo goals with mesh nets, a bamboo fence, the houses along the
// far touchline, palms, lamp posts with warm light pools, string lights and the neighbours under
// their umbrellas. Everything is cel-shaded with a three-step toon ramp and an ink outline.
// World units are metres: x runs along the pitch (pitch x - 50), z across it (pitch y - 28).
import * as THREE from '../vendor/three.module.min.js';
import { PITCH, PUDDLES, TEAMS } from './config.js';

export const toWX = (mx) => mx - PITCH.length / 2;
export const toWZ = (my) => my - PITCH.width / 2;
/** The four lamp posts at the corners, world x and z. */
const LAMPS = [[-56, -33], [56, -33], [-56, 33], [56, 33]];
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
  // The wet ground the rain pools lie in: darker, muddier soil just past each pool's edge.
  for (const p of PUDDLES) {
    ctx.save();
    ctx.translate(px(p.x), py(p.y));
    ctx.rotate(p.tilt);
    for (const [grow, alpha] of [[1.45, 0.18], [1.25, 0.3], [1.12, 0.45]]) {
      ctx.fillStyle = `rgba(34,24,14,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx * sx * grow, p.ry * sy * grow, 0, 0, Math.PI * 2);
      ctx.fill();
    }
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

/** A diamond-mesh net texture, the cords drawn on a transparent canvas. */
function netTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(244,248,252,0.95)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(64, 0);
  ctx.lineTo(128, 64);
  ctx.lineTo(64, 128);
  ctx.closePath();
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * A bamboo goal on one goal line: thick lashed posts, a crossbar and a diamond-mesh net. Returns
 * the net, a group anchored on the goal line, so stretching it along x makes the back bulge.
 */
function buildGoal(mats, scene, side, netMap) {
  const g = new THREE.Group();
  const x = side === 0 ? -PITCH.length / 2 : PITCH.length / 2;
  const dir = side === 0 ? -1 : 1;
  const hw = PITCH.goalWidth / 2;
  const h = PITCH.crossbar;
  const d = PITCH.goalDepth;
  const post = new THREE.CylinderGeometry(0.24, 0.27, h + 0.24, 10);
  const bar = new THREE.CylinderGeometry(0.24, 0.24, hw * 2 + 0.48, 10);
  const stay = new THREE.CylinderGeometry(0.12, 0.12, Math.hypot(d, h), 8);
  const band = new THREE.CylinderGeometry(0.29, 0.29, 0.14, 10);
  for (const sz of [-hw, hw]) {
    addMesh(mats, g, post, '#f1dc96', { x, y: (h + 0.24) / 2, z: sz, outline: 0.07 });
    // Rattan lashings: darker bands up the post, the bamboo's knots.
    for (const by of [0.5, 1.4, 2.3]) addMesh(mats, g, band, '#9c7a3e', { x, y: by * (h / 2.45), z: sz, cast: false });
    // A back stay from the crossbar down to the ground behind the line.
    addMesh(mats, g, stay, '#cdb46c', { x: x + dir * (d / 2), y: h / 2, z: sz, rz: dir * Math.atan2(d, h), outline: 0.04 });
  }
  addMesh(mats, g, bar, '#f1dc96', { x, y: h, z: 0, rx: Math.PI / 2, outline: 0.07 });
  addMesh(mats, g, new THREE.CylinderGeometry(0.12, 0.12, hw * 2, 8), '#cdb46c', { x: x + dir * d, y: 0.1, z: 0, rx: Math.PI / 2, outline: 0.03 });

  // The net: a roof sloping down to the back, a back panel and two sides, all one mesh texture.
  const net = new THREE.Group();
  net.position.set(x, 0, 0);
  const mesh = (w, hh) => {
    const m = new THREE.MeshBasicMaterial({ map: netMap.clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 });
    m.map.repeat.set(w / 0.42, hh / 0.42);
    m.map.needsUpdate = true;
    return m;
  };
  const backH = h * 0.62;
  const roofLen = Math.hypot(d, h - backH);
  const roofGeo = new THREE.PlaneGeometry(roofLen, hw * 2);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.rotateZ(-dir * Math.atan2(h - backH, d));
  const roof = new THREE.Mesh(roofGeo, mesh(roofLen, hw * 2));
  roof.position.set(dir * (d / 2), (h + backH) / 2, 0);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, backH), mesh(hw * 2, backH));
  back.rotation.y = Math.PI / 2;
  back.position.set(dir * d, backH / 2, 0);
  net.add(roof, back);
  for (const sz of [-hw, hw]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(dir * d, 0);
    shape.lineTo(dir * d, backH);
    shape.lineTo(0, h);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, Math.abs(geo.attributes.position.getX(i)) / 0.42, geo.attributes.position.getY(i) / 0.42);
    const sideMat = mesh(1, 1);
    sideMat.map.repeat.set(1, 1);
    const sideNet = new THREE.Mesh(geo, sideMat);
    sideNet.position.z = sz;
    net.add(sideNet);
  }
  g.add(net);
  scene.add(g);
  return net;
}

/**
 * The rain pools, each its own surface just above the grass: an irregular outline, a body darker
 * than the turf that mirrors the night sky, a pale meniscus at the edge, warm glints from the
 * nearest lamps that slide as the camera moves, and rain rings opening across it.
 */
const PUDDLE_VERT = `
  varying vec2 vLocal;
  varying vec3 vWorld;
  void main() {
    vLocal = position.xy;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PUDDLE_FRAG = `
  uniform float uTime;
  uniform vec2 uRadii;
  uniform vec3 uLamps[4];
  varying vec2 vLocal;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    float r = length(vLocal / uRadii);
    vec3 view = normalize(cameraPosition - vWorld);
    // The sky it mirrors: deep navy, lifting toward the horizon at grazing angles.
    float graze = 1.0 - clamp(view.y, 0.0, 1.0);
    vec3 col = mix(vec3(0.12, 0.19, 0.3), vec3(0.22, 0.32, 0.46), floor(graze * 3.0 + 0.4) / 3.0);
    // Shallow water near the edge shows a little mud through it.
    col = mix(col, vec3(0.12, 0.095, 0.07), smoothstep(0.62, 0.9, r) * 0.55);
    // Lamp glints: the reflection of each lamp, quantised into a hard toon highlight.
    vec3 n = vec3(0.0, 1.0, 0.0);
    for (int i = 0; i < 4; i++) {
      vec3 l = normalize(uLamps[i] - vWorld);
      float d = max(dot(reflect(-l, n), view), 0.0);
      // A soft warm sheen where the lamp's glow lies on the water, then the hard glint.
      col += vec3(0.9, 0.62, 0.32) * step(0.25, pow(d, 10.0)) * 0.16;
      col += vec3(1.0, 0.86, 0.6) * step(0.45, pow(d, 90.0)) * 0.8;
    }
    // Rain rings: one drop per cell, its ring widening and fading on a loop.
    vec2 cell = floor(vLocal / 1.1);
    float rings = 0.0;
    for (int dx = -1; dx <= 1; dx++) {
      for (int dy = -1; dy <= 1; dy++) {
        vec2 c = cell + vec2(float(dx), float(dy));
        float h = hash(c);
        vec2 centre = (c + 0.25 + 0.5 * vec2(h, hash(c + 7.3))) * 1.1;
        float t = fract(uTime * (0.45 + 0.35 * h) + h * 9.0);
        float ring = abs(length(vLocal - centre) - t * 0.7);
        rings = max(rings, (1.0 - step(0.03, ring)) * (1.0 - t) * step(0.4, h));
      }
    }
    col = mix(col, vec3(0.5, 0.62, 0.74), rings * 0.55 * (1.0 - smoothstep(0.8, 0.95, r)));
    // The meniscus: a thin pale line where the water meets the mud.
    col = mix(col, vec3(0.55, 0.64, 0.7), step(0.9, r) * (1.0 - step(0.97, r)));
    // Colours above are picked in display (sRGB) space; the pipeline wants linear light.
    gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
  }`;

function buildPuddles(scene) {
  const lamps = LAMPS.map(([lx, lz]) => new THREE.Vector3(lx * 0.95, 16, lz * 0.94));
  const pools = [];
  PUDDLES.forEach((p, k) => {
    // An ellipse whose edge wanders with a few sine harmonics, so no two pools match.
    const shape = new THREE.Shape();
    const n = 48;
    for (let i = 0; i <= n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const wob = 1 + 0.07 * Math.sin(3 * a + k) + 0.05 * Math.sin(5 * a + k * 2.1) + 0.03 * Math.sin(8 * a + k * 0.7);
      const px = Math.cos(a) * p.rx * wob;
      const py = Math.sin(a) * p.ry * wob;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRadii: { value: new THREE.Vector2(p.rx * 1.1, p.ry * 1.1) }, uLamps: { value: lamps } },
      vertexShader: PUDDLE_VERT,
      fragmentShader: PUDDLE_FRAG,
    });
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
    // Shape space x,y becomes world x,z: lie it flat, then turn it by the pool's tilt.
    mesh.rotation.set(-Math.PI / 2, 0, -p.tilt);
    mesh.position.set(toWX(p.x), 0.03, toWZ(p.y));
    mesh.receiveShadow = false;
    scene.add(mesh);
    pools.push(mesh);
  });
  return pools;
}

/** The painted backdrop board at the back of the diorama: a rain-hazed sky over distant hills. */
function backdropTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#0c1528');
  g.addColorStop(0.62, '#1a2a48');
  g.addColorStop(1, '#2a3a52');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);
  // Two ranges of hills and a line of palms, flat silhouettes in the haze.
  for (const [base, amp, col, f] of [[170, 26, '#16223a', 0.011], [200, 18, '#111a2c', 0.019]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    for (let x = 0; x <= 1024; x += 8) ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * f) * Math.cos(x * f * 0.37 + 1)));
    ctx.lineTo(1024, 256);
    ctx.fill();
  }
  ctx.fillStyle = '#0d1424';
  for (let i = 0; i < 14; i += 1) {
    const x = 40 + i * 73 + (i % 3) * 11;
    ctx.fillRect(x, 160, 3, 70);
    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath();
      ctx.ellipse(x + 1 + Math.cos(k * 1.26) * 10, 160 + Math.sin(k * 1.26) * 4, 12, 3, k * 1.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The cut side of the diorama's base: grass on top, layers of soil, a wooden plinth. */
function plinthTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d');
  const layers = [['#2c5a36', 6], ['#4a3423', 16], ['#5c412a', 14], ['#3e2c1d', 28]];
  let y = 0;
  for (const [col, h] of layers) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 512, h);
    y += h;
  }
  ctx.fillStyle = 'rgba(20,14,8,0.35)';
  for (let i = 0; i < 160; i += 1) ctx.fillRect((i * 97) % 512, 22 + ((i * 37) % 40), 3 + (i % 4), 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(6, 1);
  return t;
}

/** One umbrella with the neighbour under it: a scalloped canopy, a handle, a little figure. */
function umbrellaGeometry() {
  const geo = new THREE.ConeGeometry(1.55, 0.95, 16, 1, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) < 0) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      pos.setY(i, pos.getY(i) + 0.16 * Math.abs(Math.sin(a * 4)));
    }
  }
  geo.computeVertexNormals();
  return geo;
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
 * bulge), the crowd by team (they bob when their side scores) and the rain pools (their rings).
 */
export function buildDiorama(scene, mats) {
  // The diorama's base: a block of earth with the pitch on top, standing on a wooden plinth, and a
  // painted sky board along its back edge.
  const side = new THREE.MeshToonMaterial({ map: plinthTexture(), gradientMap: mats.ramp });
  const top = mats.toon('#1d3a26');
  addMesh(mats, scene, new THREE.BoxGeometry(150, 6, 92), [side, side, top, top, side, side], { y: -3, z: -6, cast: false, outline: 0.12 });
  addMesh(mats, scene, new THREE.BoxGeometry(154, 2.2, 96), '#5b3b22', { y: -7.1, z: -6, cast: false, outline: 0.12 });
  const sky = new THREE.MeshBasicMaterial({ map: backdropTexture(), fog: false });
  addMesh(mats, scene, new THREE.PlaneGeometry(150, 38), sky, { y: 19, z: -50, cast: false, receive: false });
  const pitchMat = new THREE.MeshToonMaterial({ map: paintPitch(), gradientMap: mats.ramp });
  addMesh(mats, scene, new THREE.PlaneGeometry(118, 72), pitchMat, { rx: -Math.PI / 2, x: 0, y: 0.01, z: 0, cast: false });
  const netMap = netTexture();
  const nets = [buildGoal(mats, scene, 0, netMap), buildGoal(mats, scene, 1, netMap)];
  const puddles = buildPuddles(scene);

  // The bamboo fence: two rails on posts every four metres round the pitch.
  const railX = new THREE.CylinderGeometry(0.17, 0.17, 112, 8);
  const railZ = new THREE.CylinderGeometry(0.17, 0.17, 66, 8);
  for (const ry of [0.9, 1.8]) {
    addMesh(mats, scene, railX, '#d8c074', { y: ry, z: -33, rz: Math.PI / 2, outline: 0.05 });
    addMesh(mats, scene, railX, '#d8c074', { y: ry, z: 33, rz: Math.PI / 2, outline: 0.05 });
    addMesh(mats, scene, railZ, '#d8c074', { x: -56, y: ry, rx: Math.PI / 2, outline: 0.05 });
    addMesh(mats, scene, railZ, '#d8c074', { x: 56, y: ry, rx: Math.PI / 2, outline: 0.05 });
  }
  const spots = [];
  for (let fx = -56; fx <= 56; fx += 4) spots.push([fx, -33], [fx, 33]);
  for (let fz = -29; fz <= 29; fz += 4) spots.push([-56, fz], [56, fz]);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.24, 2.3, 7), mats.toon('#c2a45e'), spots.length);
  const m4 = new THREE.Matrix4();
  spots.forEach(([fx, fz], i) => posts.setMatrixAt(i, m4.makeTranslation(fx, 1.15, fz)));
  posts.castShadow = true;
  scene.add(posts);

  const litWindow = new THREE.MeshBasicMaterial({ color: '#ffcf7a' });
  for (let i = 0; i < 8; i += 1) buildHouse(mats, scene, -45.5 + i * 13, -43, 9.4 + (i % 3) * 1.4, 7.4, 6.2 + (i % 2) * 1.6, i, litWindow);
  buildPalm(mats, scene, -60, -35, 1.15);
  buildPalm(mats, scene, 60, -35, 1.1);
  buildPalm(mats, scene, -60, 30, 1);
  buildPalm(mats, scene, 60, 30, 1);

  const pool = new THREE.MeshBasicMaterial({ map: lightPoolTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  for (const [lx, lz] of LAMPS) {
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
  const umbrella = umbrellaGeometry();
  const handle = new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5);
  const body = new THREE.CapsuleGeometry(0.42, 0.55, 3, 8);
  const head = new THREE.SphereGeometry(0.36, 10, 8);
  const coats = ['#3b4a63', '#6d4c3a', '#2f5a4e', '#7a6a4a'];
  const crowd = [[], []];
  const neutral = ['#ffc24b', '#3d9fcf', '#e6dcc4', '#6b2a3c'];
  const fan = (team, colour, ux, uz, i) => {
    const g = new THREE.Group();
    g.position.set(ux, 0, uz);
    g.rotation.y = i * 0.9;
    addMesh(mats, g, body, coats[i % 4], { y: 0.7, outline: 0.04 });
    addMesh(mats, g, head, '#d9a77c', { y: 1.55, outline: 0.04 });
    const top = new THREE.Group();
    top.position.y = 2.5;
    top.rotation.set(Math.sin(i * 1.3) * 0.22, 0, Math.cos(i * 0.7) * 0.22);
    addMesh(mats, top, umbrella, colour, { outline: 0.06 });
    addMesh(mats, top, handle, '#2a2420', { y: -0.6, cast: false });
    g.add(top);
    g.userData.baseY = 0;
    g.userData.phase = i * 1.7;
    scene.add(g);
    crowd[team].push(g);
  };
  for (let team = 0; team < 2; team += 1) {
    const side = team === 0 ? -1 : 1;
    const palette = [TEAMS[team].kit, TEAMS[team].crowd[1], TEAMS[team].kit, neutral[team]];
    for (let i = 0; i < 30; i += 1) {
      fan(team, palette[(i * 7) % 4], side * (59.5 + (i % 3) * 2.6), -30 + Math.floor(i / 3) * 6.4 + (i % 2) * 2.1, i);
    }
  }
  for (let i = 0; i < 24; i += 1) {
    const team = i < 12 ? 0 : 1;
    fan(team, i % 3 === 0 ? neutral[i % 4] : TEAMS[team].crowd[i % 2], -51 + i * 4.45, -35.4 - (i % 2) * 1.5, i + 40);
  }
  return { nets, crowd, puddles };
}
