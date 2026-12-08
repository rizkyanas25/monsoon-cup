// Draws the match as a 3D miniature diorama with three.js: cel-shaded chibi players that run,
// slide, dive and celebrate; a ball with its shadow and a trail; a camera that works like a
// broadcast (a high three-quarter view in open play, a push-in on the net after a goal, a
// follow camera through a replay, behind the taker in a shoot-out, a slow orbit at full time);
// then a tilt-shift blur and a warm night grade. The HUD is drawn on a 2D canvas above it.
import * as THREE from '../vendor/three.module.min.js';
import { BALL, MATCH, PENALTY, PITCH, REPLAY, TEAMS, VIEW } from './config.js';
import { addMesh, buildDiorama, createMaterials, toWX, toWZ } from './diorama.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PENALTIES, PHASE_REPLAY } from './match.js';
import { clamp } from './vec.js';

const W = VIEW.width;
const H = VIEW.height;
const PLAYER_SCALE = 1.05;
const HAIR = ['#1f1814', '#3a2618', '#141826', '#4a2f1c', '#26201c'];
const TRAIL = 12;
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeInOut = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

/** A chibi player rig: legs and arms on pivots so they can swing, a big head, hair. */
function buildPlayerRig(mats, team, keeper, slot) {
  const kit = TEAMS[team];
  const shirt = keeper ? kit.keeper : kit.kit;
  const root = new THREE.Group();
  root.scale.setScalar(PLAYER_SCALE);
  const body = new THREE.Group();
  root.add(body);
  const limb = (x, y, geo, color, outline) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    addMesh(mats, pivot, geo, color, { y: -geo.parameters.height / 2 || -0.36, outline });
    body.add(pivot);
    return pivot;
  };
  const legGeo = new THREE.BoxGeometry(0.42, 0.72, 0.42);
  const legs = [limb(-0.3, 0.72, legGeo, kit.trim, 0.07), limb(0.3, 0.72, legGeo, kit.trim, 0.07)];
  addMesh(mats, body, new THREE.CapsuleGeometry(0.6, 0.6, 4, 10), shirt, { y: 1.28, outline: 0.09 });
  const armGeo = new THREE.CapsuleGeometry(0.2, 0.55, 3, 8);
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.72, 1.62, 0);
    addMesh(mats, pivot, armGeo, keeper ? kit.keeper : kit.kit, { y: -0.42, outline: 0.06 });
    body.add(pivot);
    arms.push(pivot);
  }
  if (keeper) {
    // Keepers wear their club's colour darker, with a band of the outfield kit across it.
    addMesh(mats, body, new THREE.BoxGeometry(1.22, 0.22, 1.22), kit.kit, { y: 1.28, outline: 0.04 });
  }
  // Shoulders broader than the head, so the shirt colour reads from the stand above.
  for (const side of [-1, 1]) addMesh(mats, body, new THREE.SphereGeometry(0.4, 10, 8), shirt, { x: side * 0.56, y: 1.72, outline: 0.06 });
  addMesh(mats, body, new THREE.SphereGeometry(0.64, 14, 12), slot % 3 === 1 ? '#c98f63' : '#e8b88f', { y: 2.42, outline: 0.08 });
  addMesh(mats, body, new THREE.SphereGeometry(0.69, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), HAIR[slot % HAIR.length], { y: 2.5, z: -0.07, rx: -0.35, outline: 0.06 });
  // A headband in the club's trim: the team colour on top of every head.
  addMesh(mats, body, new THREE.TorusGeometry(0.64, 0.12, 6, 18), keeper ? '#f4efe2' : kit.trim, { y: 2.62, rx: Math.PI / 2 - 0.3, z: -0.02 });
  return { root, body, legs, arms };
}

/** Builds the renderer and the world on a canvas; null when WebGL is not available. */
export function createWorld3d(canvas, dpr = 1, { keepImage = false } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: keepImage });
  } catch {
    return null;
  }
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c1528');
  scene.fog = new THREE.Fog('#0c1528', 135, 250);
  const camera = new THREE.PerspectiveCamera(31, W / H, 0.5, 340);

  const ambient = new THREE.AmbientLight('#8fb4e8', 0.9);
  scene.add(ambient);
  scene.add(new THREE.HemisphereLight('#8fb4ff', '#28402e', 1.45));
  const moon = new THREE.DirectionalLight('#dbe8ff', 2.0);
  moon.position.set(-28, 72, 36);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -68, right: 68, top: 48, bottom: -48, near: 10, far: 180 });
  moon.shadow.bias = -0.0005;
  scene.add(moon);
  for (const [lx, lz, power] of [[-48, -26, 1.3], [48, -26, 1.6], [42, 24, 1.2]]) {
    const light = new THREE.PointLight('#ffd084', power, 95, 0.4);
    light.position.set(lx, 18, lz);
    scene.add(light);
  }

  const mats = createMaterials();
  const stadium = buildDiorama(scene, mats);

  // The ball, its shadow, and a trail of fading beads behind a fast one.
  const ball = addMesh(mats, scene, new THREE.SphereGeometry(BALL.radius * 1.75, 16, 14), '#fffef4', { outline: 0.08 });
  const ballShadow = addMesh(mats, scene, new THREE.CircleGeometry(0.7, 16), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.4, depthWrite: false }), { rx: -Math.PI / 2, cast: false, receive: false });
  // A pale ring on the grass under the ball, so it is found at a glance among 22 players.
  const ballRing = addMesh(mats, scene, new THREE.RingGeometry(0.95, 1.25, 28), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), { rx: -Math.PI / 2, cast: false, receive: false });
  const beadGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const trail = [];
  for (let i = 0; i < TRAIL; i += 1) {
    const m = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: '#ffc46b', transparent: true, opacity: 0, depthWrite: false }));
    scene.add(m);
    trail.push(m);
  }

  // The person's player: a ring on the grass (amber, coral when tired) and a marker overhead.
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  const ring = addMesh(mats, scene, new THREE.RingGeometry(1.5, 1.92, 32), ringMat, { rx: -Math.PI / 2, cast: false, receive: false });
  const chargeMat = new THREE.MeshBasicMaterial({ color: '#7ef0b0', side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const chargeRing = addMesh(mats, scene, new THREE.RingGeometry(2.1, 2.4, 32), chargeMat, { rx: -Math.PI / 2, cast: false, receive: false });
  const marker = addMesh(mats, scene, new THREE.ConeGeometry(0.42, 0.75, 4), '#ffd166', { rx: Math.PI, outline: 0.05, cast: false });
  // The shoot-out taker's aim on the goal line.
  const aim = addMesh(mats, scene, new THREE.RingGeometry(0.42, 0.62, 24), new THREE.MeshBasicMaterial({ color: '#ffd166', side: THREE.DoubleSide }), { ry: Math.PI / 2, cast: false, receive: false });

  // Post: tilt-shift blur above and below a sharp band, then a warm grade and a vignette.
  const size = new THREE.Vector2(W * dpr, H * dpr);
  const sceneRT = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4 });
  sceneRT.texture.colorSpace = THREE.SRGBColorSpace;
  const blurA = new THREE.WebGLRenderTarget(size.x / 2, size.y / 2);
  const blurB = new THREE.WebGLRenderTarget(size.x / 2, size.y / 2);
  const band = `
    uniform float uFocus;
    float blurAmount(float y) {
      float dy = y - uFocus;
      return smoothstep(0.15, 0.15 + (dy > 0.0 ? 0.3 : 0.26), abs(dy));
    }`;
  const quadVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }';
  const blurMat = (dx, dy) => new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uStep: { value: new THREE.Vector2(dx / (W / 2), dy / (H / 2)) }, uFocus: { value: 0.48 } },
    vertexShader: quadVert,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uStep; varying vec2 vUv; ${band}
      void main() {
        vec2 s = uStep * (4.0 * blurAmount(vUv.y) / 3.0);
        vec4 c = texture2D(tDiffuse, vUv) * 0.227;
        c += (texture2D(tDiffuse, vUv - s) + texture2D(tDiffuse, vUv + s)) * 0.1945;
        c += (texture2D(tDiffuse, vUv - 2.0 * s) + texture2D(tDiffuse, vUv + 2.0 * s)) * 0.1216;
        c += (texture2D(tDiffuse, vUv - 3.0 * s) + texture2D(tDiffuse, vUv + 3.0 * s)) * 0.0704;
        gl_FragColor = c;
      }`,
  });
  const blurX = blurMat(1, 0);
  const blurY = blurMat(0, 1);
  const grade = new THREE.ShaderMaterial({
    uniforms: { tSharp: { value: sceneRT.texture }, tBlur: { value: blurB.texture }, uFocus: { value: 0.48 }, uFlash: { value: 0 } },
    vertexShader: quadVert,
    fragmentShader: `uniform sampler2D tSharp; uniform sampler2D tBlur; uniform float uFlash; varying vec2 vUv; ${band}
      void main() {
        vec3 c = mix(texture2D(tSharp, vUv).rgb, texture2D(tBlur, vUv).rgb, blurAmount(vUv.y));
        c = (c - 0.5) * 1.08 + 0.5;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = clamp(mix(vec3(lum), c, 1.22), 0.0, 1.0);
        float d = length((vUv - 0.5) / 0.7071);
        c = mix(c, vec3(0.04, 0.07, 0.15), 0.3 * smoothstep(0.6, 1.0, d));
        c = mix(c, vec3(0.86, 0.92, 1.0), uFlash);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurX);
  postScene.add(quad);

  return {
    renderer, scene, camera, mats, stadium, ambient, ball, ballShadow, ballRing, trail, ring, ringMat, chargeRing, chargeMat, marker, aim,
    rigs: new Map(), post: { sceneRT, blurA, blurB, blurX, blurY, grade, postScene, postCam, quad },
    cam: { pos: new THREE.Vector3(0, 64, 88), look: new THREE.Vector3(0, 0, -2), fov: 31, focus: 0.48 }, lastTime: null,
  };
}

/** Where the camera wants to be for this moment of the match. */
function cameraTarget(match, time) {
  const b = match.ball;
  const bx = toWX(b.x);
  const bz = toWZ(b.y);
  if (match.phase === PHASE_PENALTIES) {
    const spot = toWX(PITCH.length - PITCH.penaltySpot);
    return { pos: [spot - 12, 8, 7], look: [PITCH.length / 2, 1.2, -0.5], fov: 36, focus: 0.55 };
  }
  if (match.phase === PHASE_REPLAY && match.replayCam) {
    const cx = toWX(match.replayCam.x);
    const cz = toWZ(match.replayCam.y);
    return { pos: [cx * 0.85, 30, cz + 42], look: [cx, 0.5, cz], fov: 34 / (reducedMotion ? 1 : REPLAY.zoom / 1.2), focus: 0.5 };
  }
  if (match.phase === PHASE_GOAL && !reducedMotion) {
    const gx = match.goalTeam === 0 ? PITCH.length / 2 : -PITCH.length / 2;
    const t = match.phaseTime;
    const k = easeInOut(clamp((t - 0.12) / 0.65, 0, 1)) * (1 - easeInOut(clamp((t - (MATCH.goalPauseSeconds - 0.55)) / 0.5, 0, 1)));
    const lead = match.celebrant;
    const lx = lead ? (gx + toWX(lead.x)) / 2 : gx * 0.85;
    const lz = lead ? toWZ(lead.y) * 0.6 : 0;
    const wide = { pos: [bx * 0.08, 58, 80], look: [bx * 0.12, 0, 5] };
    const close = { pos: [lx - Math.sign(gx) * 16, 22, lz + 36], look: [lx - Math.sign(gx) * 7, 1.2, lz + 2] };
    const mix = (a, c) => a.map((v, i) => v + (c[i] - v) * k);
    return { pos: mix(wide.pos, close.pos), look: mix(wide.look, close.look), fov: 35 - 3 * k, focus: 0.5 };
  }
  if (match.phase === PHASE_FULLTIME) {
    const a = Math.sin(time * 0.05) * 0.35;
    return { pos: [Math.sin(a) * 90, 66, Math.cos(a) * 90], look: [0, 0, 2.5], fov: 35, focus: 0.47 };
  }
  // Open play: the whole pitch from high in the stand, leaning a little toward the ball.
  return { pos: [bx * 0.08, 58, 80], look: [bx * 0.12, 0, 5 + bz * 0.05], fov: 37, focus: 0.5 };
}

function poseRig(rig, p, match, time) {
  rig.root.position.set(toWX(p.x), 0, toWZ(p.y));
  const speed = Math.hypot(p.vx, p.vy);
  rig.body.rotation.set(0, Math.atan2(p.faceX, p.faceY), 0);
  rig.body.position.y = 0;
  let swing = Math.sin(p.stride * 2.6) * Math.min(1, speed / 3) * 0.75;
  let armL = 0.4;
  let armR = -0.4;
  if (p.slideTime > 0) {
    rig.body.rotation.x = -1.05;
    rig.body.position.y = 0.45;
    swing = 0;
  } else if (p.diving) {
    const dir = match.shootout && match.shootout.dive < 0 ? 1 : -1;
    rig.body.rotation.z = dir * 1.15;
    rig.body.position.y = 0.7;
    armL = 2.7;
    armR = -2.7;
  } else if (p.celebrating > 0) {
    const scorer = p === match.celebrant;
    armL = scorer ? 1.55 : 2.6 + Math.sin(time * 12 + p.id) * 0.3;
    armR = scorer ? -1.55 : -2.6 - Math.sin(time * 12 + p.id) * 0.3;
    if (scorer && p.kneeSlid) rig.body.position.y = -0.4;
  }
  if (p.stunned > 0) rig.body.rotation.z = Math.sin(time * 14) * 0.12;
  rig.legs[0].rotation.x = swing;
  rig.legs[1].rotation.x = -swing;
  rig.arms[0].rotation.set(-swing * 0.8, 0, armL);
  rig.arms[1].rotation.set(swing * 0.8, 0, armR);
}

/** The player rigs for this match's squads, built on first sight and reused. */
function rigsFor(world, match) {
  for (const p of match.players) {
    const key = `${p.team}:${p.slot}`;
    if (!world.rigs.has(key)) {
      const rig = buildPlayerRig(world.mats, p.team, p.role === 'keeper', p.slot);
      world.scene.add(rig.root);
      world.rigs.set(key, rig);
    }
  }
}

/**
 * Draws one frame. view.charge is the shot being wound up (0..1); view.snap puts the camera
 * straight where it wants to be (a still screenshot), else it glides there.
 */
export function drawWorld3d(world, match, time, view = {}) {
  const dt = world.lastTime === null ? 1 : clamp(time - world.lastTime, 0, 0.1);
  world.lastTime = time;
  rigsFor(world, match);
  const seen = new Set();
  for (const p of match.players) {
    const key = `${p.team}:${p.slot}`;
    seen.add(key);
    const rig = world.rigs.get(key);
    rig.root.visible = true;
    poseRig(rig, p, match, time);
  }
  for (const [key, rig] of world.rigs) if (!seen.has(key)) rig.root.visible = false;

  // Ball, shadow and trail.
  const b = match.ball;
  world.ball.position.set(toWX(b.x), BALL.radius * 1.75 + Math.max(0, b.z), toWZ(b.y));
  world.ball.rotation.set(b.x * 1.3, 0, -b.y * 1.3);
  world.ballShadow.position.set(toWX(b.x), 0.04, toWZ(b.y));
  world.ballShadow.material.opacity = Math.max(0.12, 0.42 - b.z * 0.05);
  world.ballRing.position.set(toWX(b.x), 0.05, toWZ(b.y));
  world.ballRing.scale.setScalar(1 + 0.12 * Math.sin(time * 6));
  world.ballRing.visible = match.phase !== PHASE_PENALTIES;
  const speed = Math.hypot(b.vx, b.vy);
  const show = clamp((speed - 9) / 8, 0, 1);
  const n = b.trail.length;
  for (let i = 0; i < TRAIL; i += 1) {
    const bead = world.trail[i];
    const sample = b.trail[n - 1 - i * 2];
    if (!sample || show <= 0) {
      bead.visible = false;
      continue;
    }
    const k = 1 - i / TRAIL;
    bead.visible = true;
    bead.position.set(toWX(sample.x), BALL.radius * 1.75 + sample.z, toWZ(sample.y));
    bead.scale.setScalar(0.35 + 0.65 * k);
    bead.material.opacity = 0.7 * k * show;
  }

  // The person's player.
  const c = match.controlled;
  const marked = c && match.phase !== PHASE_REPLAY && match.phase !== PHASE_FULLTIME;
  world.ring.visible = !!marked;
  world.marker.visible = !!marked && match.phase !== PHASE_PENALTIES;
  world.chargeRing.visible = !!marked && (view.charge ?? 0) > 0;
  if (marked) {
    world.ring.position.set(toWX(c.x), 0.06, toWZ(c.y));
    world.ringMat.color.set(c.stamina > 0.3 ? '#ffd166' : '#ff7a59');
    world.marker.position.set(toWX(c.x), 4.6 * PLAYER_SCALE, toWZ(c.y));
    world.chargeRing.position.set(toWX(c.x), 0.07, toWZ(c.y));
    const ch = view.charge ?? 0;
    world.chargeRing.scale.setScalar(0.8 + 0.4 * ch);
    world.chargeMat.color.set(ch < 0.65 ? '#7ef0b0' : ch < 0.95 ? '#ffe066' : '#ff6a4d');
  }
  const s = match.shootout;
  const aiming = match.phase === PHASE_PENALTIES && s && s.stage === 'aim' && c === s.taker;
  world.aim.visible = !!aiming;
  if (aiming) {
    world.aim.position.set(PITCH.length / 2 - 0.05, 1.2, toWZ(PITCH.width / 2 + s.aim * PENALTY.aimWidth));
    const wide = Math.abs(s.aim * PENALTY.aimWidth) > PITCH.goalWidth / 2 - BALL.radius;
    world.aim.material.color.set(wide ? '#ff7a59' : '#ffd166');
    world.aim.scale.setScalar(1 + 0.12 * Math.sin(time * 8));
  }

  // Nets bulge when the ball hits them; the scoring side's umbrellas bounce and spin.
  const penGoal = match.phase === PHASE_PENALTIES && s && s.stage === 'result' && s.outcome === 'goal';
  const goalTime = match.phase === PHASE_GOAL ? match.phaseTime : penGoal ? s.t : null;
  const netSide = penGoal ? 1 : match.goalTeam === 0 ? 1 : 0;
  for (const side of [0, 1]) {
    const bulge = goalTime !== null && side === netSide ? Math.exp(-goalTime * 3) * Math.sin(Math.min(goalTime * 12, Math.PI)) : 0;
    world.stadium.nets[side].scale.x = 1 + 0.45 * bulge;
  }
  for (let team = 0; team < 2; team += 1) {
    const cheer = team === (match.goalTeam ?? -1) ? match.roar : 0;
    for (const u of world.stadium.crowd[team]) {
      u.position.y = u.userData.baseY + Math.abs(Math.sin(time * 9 + u.userData.phase)) * 0.7 * cheer + Math.sin(time * 2 + u.userData.phase) * 0.05 * match.excitement;
      u.children[2].rotation.y = time * 4 * cheer;
    }
  }
  for (const pool of world.stadium.puddles) pool.material.uniforms.uTime.value = time;
  const flash = match.weather ? match.weather.lightning : 0;
  world.ambient.intensity = 0.9 + flash * 1.6;

  // The camera glides toward where the moment wants it.
  const t = cameraTarget(match, time);
  const k = view.snap ? 1 : 1 - Math.exp(-dt * 3.2);
  world.cam.pos.lerp(new THREE.Vector3(...t.pos), k);
  world.cam.look.lerp(new THREE.Vector3(...t.look), k);
  world.cam.fov += (t.fov - world.cam.fov) * k;
  world.cam.focus += (t.focus - world.cam.focus) * k;
  world.camera.position.copy(world.cam.pos);
  world.camera.fov = world.cam.fov;
  world.camera.updateProjectionMatrix();
  world.camera.lookAt(world.cam.look);

  // Render, blur, grade.
  const { renderer, post } = world;
  renderer.setRenderTarget(post.sceneRT);
  renderer.render(world.scene, world.camera);
  post.blurX.uniforms.tDiffuse.value = post.sceneRT.texture;
  post.blurX.uniforms.uFocus.value = world.cam.focus;
  post.quad.material = post.blurX;
  renderer.setRenderTarget(post.blurA);
  renderer.render(post.postScene, post.postCam);
  post.blurY.uniforms.tDiffuse.value = post.blurA.texture;
  post.blurY.uniforms.uFocus.value = world.cam.focus;
  post.quad.material = post.blurY;
  renderer.setRenderTarget(post.blurB);
  renderer.render(post.postScene, post.postCam);
  post.grade.uniforms.uFocus.value = world.cam.focus;
  post.grade.uniforms.uFlash.value = reducedMotion ? 0 : flash * 0.35;
  post.quad.material = post.grade;
  renderer.setRenderTarget(null);
  renderer.render(post.postScene, post.postCam);
}

/** Where a pitch point at height h (metres) lands on the screen, for HUD labels over the 3D world. */
export function projectToScreen(world, mx, my, h = 0) {
  const v = new THREE.Vector3(toWX(mx), h, toWZ(my)).project(world.camera);
  return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, visible: v.z < 1 };
}
