import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";

import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  VignetteEffect,
  SMAAEffect,
} from "postprocessing";

/* =========================================================
   UI
========================================================= */
function ensureUI() {
  let ui = document.getElementById("ui");
  if (ui) return ui;

  ui = document.createElement("div");
  ui.id = "ui";
  ui.style.cssText = `
    position: fixed; inset: 0;
    font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial;
    color: white;
    pointer-events: none;
  `;

  // Loading overlay
  const loading = document.createElement("div");
  loading.id = "loading";
  loading.style.cssText = `
    position:absolute; inset:0;
    display:flex; align-items:center; justify-content:center;
    background: radial-gradient(1200px 800px at 50% 40%, rgba(22,28,40,.95), rgba(5,7,10,.98));
    pointer-events:auto;
  `;
  loading.innerHTML = `
    <div style="width:min(520px, calc(100vw - 48px));">
      <div style="font-weight:900; letter-spacing:.4px; font-size:18px;">Loading experience…</div>
      <div style="opacity:.7; margin-top:6px; font-size:13px;">Preparing the world & galleries</div>
      <div style="margin-top:16px; height:10px; border-radius:999px; background:rgba(255,255,255,.12); overflow:hidden;">
        <div id="loadingBar" style="height:100%; width:0%; background:rgba(255,255,255,.85);"></div>
      </div>
      <div id="loadingPct" style="margin-top:10px; font-size:12px; opacity:.75;">0%</div>
      <div style="margin-top:14px; font-size:12px; opacity:.65;">
        Tip: Drive with <b>W/S</b>, steer <b>A/D</b>, enter galleries with <b>E</b>
      </div>
    </div>
  `;

  // Fade overlay
  const fade = document.createElement("div");
  fade.id = "fade";
  fade.style.cssText = `
    position:absolute; inset:0;
    background:#000;
    opacity:0;
    transition: opacity 280ms ease;
    pointer-events:none;
  `;

  // Panel (info)
  const panel = document.createElement("div");
  panel.id = "panel";
  panel.style.cssText = `
    position: absolute; right: 18px; top: 18px;
    width: min(560px, calc(100vw - 36px));
    background: rgba(10,14,20,.88);
    border: 1px solid rgba(255,255,255,.12);
    border-radius: 16px;
    padding: 14px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.35);
    backdrop-filter: blur(12px);
    display: none;
    pointer-events: auto;
  `;
  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
      <div>
        <div id="panelTitle" style="font-size:18px;font-weight:900"></div>
        <div style="font-size:12px;opacity:.7">Interactive Artist Portfolio</div>
      </div>
      <button id="closeBtn" style="
        border:1px solid rgba(255,255,255,.15);
        background:rgba(255,255,255,.06);
        color:white;
        border-radius:12px;
        padding:8px 10px;
        cursor:pointer;
      ">Esc ✕</button>
    </div>
    <div id="panelBody" style="margin-top:12px;line-height:1.55;font-size:14px;"></div>
  `;

  // Fullscreen photo viewer
  const viewer = document.createElement("div");
  viewer.id = "viewer";
  viewer.style.cssText = `
    position:absolute; inset:0;
    display:none;
    align-items:center;
    justify-content:center;
    background: rgba(0,0,0,.78);
    backdrop-filter: blur(10px);
    pointer-events:auto;
    padding: 22px;
    z-index: 50;
  `;
  viewer.innerHTML = `
    <div style="width:min(980px, 100%);">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px;">
        <div>
          <div id="viewerTitle" style="font-weight:900; font-size:16px;"></div>
          <div id="viewerSub" style="opacity:.75; font-size:12px; margin-top:2px;"></div>
        </div>
        <button id="viewerClose" style="
          border:1px solid rgba(255,255,255,.15);
          background:rgba(255,255,255,.06);
          color:white;
          border-radius:12px;
          padding:8px 10px;
          cursor:pointer;
        ">Esc ✕</button>
      </div>
      <div style="border:1px solid rgba(255,255,255,.12); border-radius:18px; overflow:hidden; background:rgba(255,255,255,.04);">
        <img id="viewerImg" src="" style="display:block; width:100%; height:min(72vh, 620px); object-fit:contain; background:rgba(0,0,0,.25);" />
      </div>
      <div style="margin-top:10px; opacity:.7; font-size:12px;">Tip: Press ESC to close</div>
    </div>
  `;

  // Hint
  const hint = document.createElement("div");
  hint.id = "hint";
  hint.style.cssText = `
    position:absolute; left:18px; bottom:18px;
    background:rgba(10,14,20,.72);
    border:1px solid rgba(255,255,255,.12);
    border-radius:14px;
    padding:10px 12px;
    font-size:13px;
    line-height:1.35;
    z-index: 30;
  `;
  hint.innerHTML = `<b>W/S</b> drive • <b>A/D</b> steer • <b>E</b> interact • click objects`;

  // Mini-map
  const minimap = document.createElement("canvas");
  minimap.id = "minimap";
  minimap.width = 240;
  minimap.height = 240;
  minimap.style.cssText = `
    position:absolute; left:18px; top:18px;
    border-radius:16px;
    border:1px solid rgba(255,255,255,.12);
    background:rgba(10,14,20,.55);
    box-shadow: 0 14px 40px rgba(0,0,0,.25);
    pointer-events:none;
    z-index: 25;
  `;

  // Crosshair (gallery mode)
  const cross = document.createElement("div");
  cross.id = "crosshair";
  cross.style.cssText = `
    position:absolute; left:50%; top:50%;
    width:14px; height:14px; transform:translate(-50%,-50%);
    display:none; pointer-events:none;
    z-index: 20;
  `;
  cross.innerHTML = `
    <div style="position:absolute;left:50%;top:0;width:2px;height:14px;background:rgba(255,255,255,.7);transform:translateX(-50%);"></div>
    <div style="position:absolute;top:50%;left:0;width:14px;height:2px;background:rgba(255,255,255,.7);transform:translateY(-50%);"></div>
  `;

  // Comic bubble greeting (UI)
  const greet = document.createElement("div");
  greet.id = "greet";
  greet.style.cssText = `
    position:absolute; left:18px; top:270px;
    width: min(380px, calc(100vw - 36px));
    display:none;
    pointer-events:none;
    z-index: 40;
  `;
  greet.innerHTML = `
    <div style="
      position:relative;
      background: rgba(255,255,255,.10);
      border: 1px solid rgba(255,255,255,.18);
      border-radius: 18px;
      padding: 12px 14px;
      backdrop-filter: blur(10px);
      box-shadow: 0 20px 60px rgba(0,0,0,.25);
    ">
      <div style="font-weight:900; font-size:14px; letter-spacing:.2px;">Penguin Guide</div>
      <div id="greetText" style="margin-top:6px; font-size:13px; opacity:.9; line-height:1.45;"></div>
      <div style="
        position:absolute;
        left: 28px; bottom: -10px;
        width: 18px; height: 18px;
        background: rgba(255,255,255,.10);
        border-left: 1px solid rgba(255,255,255,.18);
        border-bottom: 1px solid rgba(255,255,255,.18);
        transform: rotate(45deg);
        border-bottom-left-radius: 4px;
      "></div>
    </div>
  `;

  ui.append(loading, fade, panel, viewer, hint, minimap, cross, greet);
  document.body.appendChild(ui);

  panel.querySelector("#closeBtn").onclick = () => hidePanel();
  viewer.querySelector("#viewerClose").onclick = () => hideViewer();

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      hidePanel();
      hideViewer();
      hideGreeting();
    }
  });

  return ui;
}

function setLoadingProgress(pct) {
  const bar = document.getElementById("loadingBar");
  const txt = document.getElementById("loadingPct");
  if (!bar || !txt) return;
  const clamped = Math.max(0, Math.min(100, pct));
  bar.style.width = `${clamped}%`;
  txt.textContent = `${Math.round(clamped)}%`;
}
function hideLoading() {
  const el = document.getElementById("loading");
  if (el) el.style.display = "none";
}

function showPanel(title, html) {
  ensureUI();
  const p = document.getElementById("panel");
  p.style.display = "block";
  p.querySelector("#panelTitle").innerText = title;
  p.querySelector("#panelBody").innerHTML = html;
}
function hidePanel() {
  const p = document.getElementById("panel");
  if (p) p.style.display = "none";
}

function showViewer({ title, sub, src }) {
  ensureUI();
  const v = document.getElementById("viewer");
  v.style.display = "flex";
  v.querySelector("#viewerTitle").textContent = title || "Artwork";
  v.querySelector("#viewerSub").textContent = sub || "";
  v.querySelector("#viewerImg").src = src || "";
}
function hideViewer() {
  const v = document.getElementById("viewer");
  if (v) v.style.display = "none";
}

function showGreeting(text, ms = 3200) {
  ensureUI();
  const g = document.getElementById("greet");
  const t = document.getElementById("greetText");
  if (!g || !t) return;
  t.innerHTML = text;
  g.style.display = "block";
  clearTimeout(showGreeting._t);
  showGreeting._t = setTimeout(() => {
    g.style.display = "none";
  }, ms);
}
function hideGreeting() {
  const g = document.getElementById("greet");
  if (g) g.style.display = "none";
}

let lastHint = "";
function setHint(html) {
  const hint = document.getElementById("hint");
  if (!hint) return;
  if (html === lastHint) return;
  lastHint = html;

  if (!html) {
    hint.innerHTML = `<b>W/S</b> drive • <b>A/D</b> steer • <b>E</b> interact • click objects`;
    return;
  }
  hint.innerHTML = `
    <div style="font-weight:900">${html}</div>
    <div style="opacity:.75;margin-top:4px">ESC close/exit • click/tap to interact</div>
  `;
}

function showCrosshair(on) {
  const el = document.getElementById("crosshair");
  if (el) el.style.display = on ? "block" : "none";
}

function fadeOut(ms = 260) {
  return new Promise((res) => {
    const f = document.getElementById("fade");
    if (!f) return res();
    f.style.transition = `opacity ${ms}ms ease`;
    f.style.opacity = "1";
    setTimeout(res, ms + 20);
  });
}
function fadeIn(ms = 260) {
  return new Promise((res) => {
    const f = document.getElementById("fade");
    if (!f) return res();
    f.style.transition = `opacity ${ms}ms ease`;
    f.style.opacity = "0";
    setTimeout(res, ms + 20);
  });
}

/* =========================================================
   SIMPLE AUDIO (whoosh only)
========================================================= */
let audioStarted = false;
let audioCtx = null;
function startAudio() {
  if (audioStarted) return;
  audioStarted = true;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  audioCtx = new Ctx();
}
function whoosh() {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  o.type = "sine";
  const g = audioCtx.createGain();
  g.gain.value = 0.0;
  const bp = audioCtx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 500;
  bp.Q.value = 2.0;

  o.connect(bp);
  bp.connect(g);
  g.connect(audioCtx.destination);
  const t = audioCtx.currentTime;
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(1200, t + 0.18);
  g.gain.setValueAtTime(0.0, t);
  g.gain.linearRampToValueAtTime(0.14, t + 0.05);
  g.gain.linearRampToValueAtTime(0.0, t + 0.22);
  o.start(t);
  o.stop(t + 0.25);
}
["pointerdown", "keydown", "touchstart"].forEach((evt) => {
  window.addEventListener(evt, () => startAudio(), { once: true, passive: true });
});

/* =========================================================
   THREE SETUP
========================================================= */
ensureUI();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe9f6);
scene.fog = new THREE.Fog(0xdfe9f6, 12, 110);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 300);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.body.style.margin = 0;
document.body.appendChild(renderer.domElement);

/* =========================================================
   LAYERS (fix headings showing in gallery)
========================================================= */
const LAYER = { OUTSIDE: "outside", GALLERY: "gallery" };

function markLayer(obj, layer) {
  obj.userData = obj.userData || {};
  obj.userData.__layer = layer;
  return obj;
}

function setLayerVisible(layer, visible) {
  scene.traverse((o) => {
    if (o?.userData?.__layer === layer) o.visible = visible;
  });
}

/* =========================================================
   LIGHTS (outside)
========================================================= */
scene.add(new THREE.AmbientLight(0xaec5df, 0.55));

const sun = new THREE.DirectionalLight(0xffffff, 1.25);
sun.position.set(12, 18, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 140;
sun.shadow.camera.left = -60;
sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.02;
scene.add(sun);

/* =========================================================
   SNOW WORLD GROUND + ICE PATCHES
========================================================= */
function makeCanvasTexture(drawFn, size = 512) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  drawFn(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const snowTex = makeCanvasTexture((ctx, s) => {
  ctx.fillStyle = "#f4f7fb";
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const a = 0.03 + Math.random() * 0.08;
    const r = 0.5 + Math.random() * 1.6;
    ctx.fillStyle = `rgba(180,200,220,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = "#cbd9eb";
  for (let i = 0; i < 80; i++) {
    const y = Math.random() * s;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.lineTo(s + 20, y + (Math.random() * 18 - 9));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
});
snowTex.repeat.set(12, 12);

const iceTex = makeCanvasTexture((ctx, s) => {
  ctx.fillStyle = "#d9efff";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const w = 6 + Math.random() * 40;
    const h = 1 + Math.random() * 6;
    ctx.globalAlpha = 0.06 + Math.random() * 0.06;
    ctx.fillStyle = "#8fc3ff";
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;
});
iceTex.repeat.set(8, 8);

const outsideGround = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.MeshStandardMaterial({ map: snowTex, roughness: 1, metalness: 0 })
);
outsideGround.rotation.x = -Math.PI / 2;
outsideGround.receiveShadow = true;
scene.add(outsideGround);

function icePatch(x, z, w, d) {
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.25, metalness: 0.2 })
  );
  g.rotation.x = -Math.PI / 2;
  g.position.set(x, 0.002, z);
  g.receiveShadow = true;
  scene.add(g);
}
icePatch(0, -12, 52, 18);
icePatch(0, -28, 36, 14);
icePatch(-16, -12, 12, 28);
icePatch(16, -12, 12, 28);

/* =========================================================
   SNOWFALL (particles)
========================================================= */
const snowCount = 1200;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(snowCount * 3);
const snowVel = new Float32Array(snowCount);

for (let i = 0; i < snowCount; i++) {
  snowPos[i * 3 + 0] = (Math.random() - 0.5) * 260;
  snowPos[i * 3 + 1] = 8 + Math.random() * 70;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 260;
  snowVel[i] = 0.25 + Math.random() * 0.75;
}
snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));

const snowMat = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.09,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
});
const snowPoints = new THREE.Points(snowGeo, snowMat);
scene.add(snowPoints);

/* =========================================================
   POSTPROCESSING
========================================================= */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloom = new BloomEffect({
  intensity: 0.45,
  luminanceThreshold: 0.35,
  luminanceSmoothing: 0.35,
});
const vignette = new VignetteEffect({ eskil: false, offset: 0.2, darkness: 0.65 });
const smaa = new SMAAEffect();
const effectPass = new EffectPass(camera, bloom, vignette, smaa);
effectPass.renderToScreen = true;
composer.addPass(effectPass);

/* =========================================================
   INPUT
========================================================= */
const keys = new Set();
addEventListener("keydown", (e) => keys.add(e.key.toLowerCase()));
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
const key = (k) => keys.has(k);

/* =========================================================
   RAPIER (drive physics only)
========================================================= */
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
{
  const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(160, 0.1, 160).setTranslation(0, -0.1, 0), rb);
}

/* =========================================================
   PENGUIN BUILDER
========================================================= */
function createPenguin({ scale = 1, belly = true } = {}) {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.7 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.85 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf3b24c, roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 24), bodyMat);
  body.scale.set(1, 1.25, 1);
  body.position.y = 0.72;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 24), bodyMat);
  head.position.set(0, 1.45, 0.08);

  if (belly) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), bellyMat);
    b.scale.set(1, 1.2, 0.65);
    b.position.set(0, 0.72, 0.32);
    g.add(b);
  }

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.25, 18), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.42, 0.48);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), eyeMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.14, 1.52, 0.42);
  eyeR.position.set(0.14, 1.52, 0.42);

  const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const hl1 = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), hlMat);
  const hl2 = hl1.clone();
  hl1.position.set(-0.16, 1.55, 0.48);
  hl2.position.set(0.12, 1.55, 0.48);

  const flapGeo = new THREE.SphereGeometry(0.22, 18, 18);
  const flapL = new THREE.Mesh(flapGeo, bodyMat);
  const flapR = flapL.clone();
  flapL.scale.set(0.55, 1.25, 0.6);
  flapR.scale.set(0.55, 1.25, 0.6);
  flapL.position.set(-0.52, 0.9, 0.0);
  flapR.position.set(0.52, 0.9, 0.0);
  flapL.rotation.z = 0.4;
  flapR.rotation.z = -0.4;

  const footGeo = new THREE.BoxGeometry(0.22, 0.06, 0.28);
  const footL = new THREE.Mesh(footGeo, beakMat);
  const footR = footL.clone();
  footL.position.set(-0.18, 0.08, 0.2);
  footR.position.set(0.18, 0.08, 0.2);

  g.add(body, head, beak, eyeL, eyeR, hl1, hl2, flapL, flapR, footL, footR);
  g.scale.setScalar(scale);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/* =========================================================
   PLAYER
========================================================= */
const carGroup = new THREE.Group();
const playerPenguin = createPenguin({ scale: 0.55, belly: true });
playerPenguin.position.y = 0.0;
carGroup.add(playerPenguin);
scene.add(carGroup);

const carRB = world.createRigidBody(
  RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(0, 1, 10)
    .setLinearDamping(3.2)
    .setAngularDamping(9)
);
world.createCollider(RAPIER.ColliderDesc.cuboid(0.28, 0.52, 0.28), carRB);
carRB.setEnabledRotations(false, true, false, true);

/* =========================================================
   LOADER
========================================================= */
const manager = new THREE.LoadingManager();
manager.onProgress = (_, loaded, total) => total > 0 && setLoadingProgress((loaded / total) * 100);
manager.onLoad = () => {
  setLoadingProgress(100);
  setTimeout(() => hideLoading(), 250);
};

const gltfLoader = new GLTFLoader(manager);
const texLoader = new THREE.TextureLoader(manager);
const cache = new Map();

async function loadModel(path, pos, scale = 1, ry = 0, layer = null) {
  if (!cache.has(path)) {
    cache.set(
      path,
      new Promise((res, rej) => gltfLoader.load(path, (g) => res(g.scene), undefined, rej))
    );
  }
  const base = await cache.get(path);
  const obj = base.clone(true);
  obj.position.copy(pos);
  obj.scale.setScalar(scale);
  obj.rotation.y = ry;

  if (layer) markLayer(obj, layer);

  obj.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      if (c.material) c.material.side = THREE.DoubleSide;
      if (layer) markLayer(c, layer);
    }
  });

  scene.add(obj);

  // collider
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z));
  world.createCollider(RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2), rb);

  return obj;
}

/* =========================================================
   TEXT SPRITES (layer-aware)
========================================================= */
function makeTextSprite(
  text,
  {
    font = "700 46px system-ui",
    fill = "#ffffff",
    stroke = "rgba(0,0,0,.45)",
    bg = "rgba(10,14,20,.55)",
    radius = 18,
    w = 512,
    h = 256,
    layer = null,
  } = {}
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bg;
  ctx.strokeStyle = "rgba(255,255,255,.12)";
  ctx.lineWidth = 6;

  const r = radius;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r);
  ctx.arcTo(w, h, 0, h, r);
  ctx.arcTo(0, h, 0, 0, r);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.strokeStyle = stroke;
  ctx.lineWidth = 10;
  ctx.strokeText(text, w / 2, h / 2);
  ctx.fillStyle = fill;
  ctx.fillText(text, w / 2, h / 2);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(4.4, 2.2, 1);

  if (layer) markLayer(sp, layer);

  return sp;
}

/* =========================================================
   CONTENT
========================================================= */
const artistName = "Aish";
const content = {
  About: `
    <p style="margin:0 0 10px 0;"><b>${artistName}</b> — Visual Artist</p>
    <p style="margin:0 0 10px 0; opacity:.9;">
      Explore snowy campus → enter galleries → view artworks inside frames.
    </p>
  `,
  Projects: `
    <p style="margin:0 0 10px 0;"><b>Collections</b></p>
    <ul style="margin:0 0 10px 18px;">
      <li>Paintings</li><li>Sketches</li><li>Digital Art</li><li>Sculpture</li>
    </ul>
  `,
  Contact: `
    <p style="margin:0 0 10px 0;"><b>Contact</b></p>
    <div style="opacity:.85">Email: artist@email.com<br/>Instagram: @artist</div>
  `,
};

function numberedImages(basePath, count = 12, ext = "jpeg") {
  return Array.from({ length: count }, (_, i) => `${basePath}/${i + 1}.${ext}`);
}

const galleries = [
  { key: "Paintings Gallery", subtitle: "Paintings", images: numberedImages("/gallery/paintings", 12) },
  { key: "Sketchbook Room", subtitle: "Sketches", images: numberedImages("/gallery/sketches", 12) },
  { key: "Digital Studio", subtitle: "Digital Art", images: numberedImages("/gallery/digital", 12) },
  { key: "Sculpture Hall", subtitle: "Sculpture", images: numberedImages("/gallery/sculpture", 12) },
];

/* =========================================================
   INTERACTABLES + ROADS
========================================================= */
const interactables = [];
let nearby = null;

const roadSegments = [];
function addRoadSegment(ax, az, bx, bz, w = 1) {
  roadSegments.push({ a: { x: ax, z: az }, b: { x: bx, z: bz }, w });
}

/* =========================================================
   SIGNS (About/Projects/Contact) — OUTSIDE layer
========================================================= */
function makeSign({ title, x, z }) {
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.10, 0.10, 1.6, 12),
    new THREE.MeshStandardMaterial({ color: 0x9aa7bd, roughness: 0.85 })
  );
  post.position.set(x, 0.8, z);
  post.castShadow = true;
  markLayer(post, LAYER.OUTSIDE);

  const boardMat = new THREE.MeshStandardMaterial({
    color: 0x2b3f5a,
    roughness: 0.85,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 1.0,
  });

  const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 0.2), boardMat);
  board.position.set(x, 1.35, z);
  board.castShadow = true;
  board.userData = { kind: "panel", title };
  markLayer(board, LAYER.OUTSIDE);

  const txt = makeTextSprite(title, {
    font: "900 62px system-ui",
    w: 768,
    h: 384,
    layer: LAYER.OUTSIDE,
  });
  txt.position.set(x, 1.35, z - 0.18);
  txt.scale.set(3.8, 1.7, 1);

  scene.add(txt);
  scene.add(post, board);

  interactables.push({ title, type: "panel", mesh: board, x, z, radius: 3.2 });
}
makeSign({ title: "About", x: -8, z: -10 });
makeSign({ title: "Projects", x: 0, z: -18 });
makeSign({ title: "Contact", x: 8, z: -10 });

/* =========================================================
   GALLERY MODE
========================================================= */
let mode = "drive";
let currentGalleryIndex = -1;

const galleryRoot = new THREE.Group();
galleryRoot.visible = false;
markLayer(galleryRoot, LAYER.GALLERY);
scene.add(galleryRoot);

const galleryFrames = [];
const galleryFrameMeta = new Map();
let galleryBounds = null;

const plc = new PointerLockControls(camera, renderer.domElement);
const plcContainer = plc.object || (plc.getObject ? plc.getObject() : null);
const plcObj = () => plcContainer || camera;
if (plcContainer && !plcContainer.parent) scene.add(plcContainer);

let walkSpeed = 5.0;
let headBobT = 0;
let baseCamY = 1.7;

function clearGalleryInterior() {
  while (galleryRoot.children.length) galleryRoot.remove(galleryRoot.children[0]);
  galleryFrames.length = 0;
  galleryFrameMeta.clear();
  galleryBounds = null;
}

function buildFrame(src, title, index, w = 3.6, h = 2.2) {
  const group = new THREE.Group();
  markLayer(group, LAYER.GALLERY);

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d12,
    roughness: 0.78,
    metalness: 0.12,
  });
  const outer = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.18), outerMat);
  outer.castShadow = true;
  markLayer(outer, LAYER.GALLERY);

  const t = texLoader.load(src);
  t.colorSpace = THREE.SRGBColorSpace;

  const artMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat);
  art.position.z = 0.11;
  markLayer(art, LAYER.GALLERY);

  group.add(outer, art);

  outer.userData = { kind: "frame" };
  galleryFrames.push(outer);
  galleryFrameMeta.set(outer.uuid, { src, title, index });

  return { group, outer };
}

function buildGalleryInterior(galleryIndex) {
  const g = galleries[galleryIndex];
  clearGalleryInterior();

  // room size
  const W = 20, H = 7.0, D = 20;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x142033, roughness: 1 });
  const floorTex = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#0b111a";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.fillStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.04})`;
      ctx.fillRect(x, y, 2 + Math.random() * 10, 1 + Math.random() * 2);
    }
  });
  floorTex.repeat.set(4, 4);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.05 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  markLayer(floor, LAYER.GALLERY);
  galleryRoot.add(floor);

  // walls
  const wallBack = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
  wallBack.position.set(0, H / 2, -D / 2);
  markLayer(wallBack, LAYER.GALLERY);
  galleryRoot.add(wallBack);

  const wallFront = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMat);
  wallFront.position.set(0, H / 2, D / 2);
  wallFront.rotation.y = Math.PI;
  markLayer(wallFront, LAYER.GALLERY);
  galleryRoot.add(wallFront);

  const wallLeft = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  wallLeft.position.set(-W / 2, H / 2, 0);
  wallLeft.rotation.y = Math.PI / 2;
  markLayer(wallLeft, LAYER.GALLERY);
  galleryRoot.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat);
  wallRight.position.set(W / 2, H / 2, 0);
  wallRight.rotation.y = -Math.PI / 2;
  markLayer(wallRight, LAYER.GALLERY);
  galleryRoot.add(wallRight);

  // ceiling
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 1 })
  );
  ceiling.position.set(0, H, 0);
  ceiling.rotation.x = Math.PI / 2;
  markLayer(ceiling, LAYER.GALLERY);
  galleryRoot.add(ceiling);

  // ✅ inside title (GALLERY layer)
  const label = makeTextSprite(g.subtitle, {
    font: "900 76px system-ui",
    w: 1024,
    h: 384,
    bg: "rgba(255,255,255,.06)",
    layer: LAYER.GALLERY,
  });
  label.position.set(0, 6.1, -D / 2 + 0.08);
  label.scale.set(7.2, 2.5, 1);
  galleryRoot.add(label);

  // ✅ stable museum lighting (NO blink/shimmer)
  // Use one key spot + two fills; keep intensities constant and keep frame spots NO SHADOW.
  const keyLight = new THREE.SpotLight(0xffffff, 1.05, 55, Math.PI / 4, 0.55, 0.0);
  keyLight.position.set(0, 6.6, 2);
  keyLight.target.position.set(0, 1.8, -5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.02;
  markLayer(keyLight, LAYER.GALLERY);
  markLayer(keyLight.target, LAYER.GALLERY);
  galleryRoot.add(keyLight, keyLight.target);

  const warmFill = new THREE.PointLight(0xffe3bf, 0.28, 40);
  warmFill.position.set(4, 5.2, 3);
  markLayer(warmFill, LAYER.GALLERY);
  galleryRoot.add(warmFill);

  const coolFill = new THREE.PointLight(0x9cc6ff, 0.22, 45);
  coolFill.position.set(-4, 5.0, 3);
  markLayer(coolFill, LAYER.GALLERY);
  galleryRoot.add(coolFill);

  const images = g.images.slice(0, 12);

  const grids = [
    { rotY: 0, base: new THREE.Vector3(0, 3.25, -D / 2 + 0.02), cols: 3, rows: 2, dx: 5.6, dy: 3.0, wall: "back" },
    { rotY: Math.PI / 2, base: new THREE.Vector3(-W / 2 + 0.02, 3.25, -2.5), cols: 2, rows: 2, dx: 5.6, dy: 3.0, wall: "left" },
    { rotY: -Math.PI / 2, base: new THREE.Vector3(W / 2 - 0.02, 3.25, -2.5), cols: 2, rows: 2, dx: 5.6, dy: 3.0, wall: "right" },
  ];

  let idx = 0;
  for (const grid of grids) {
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        if (idx >= images.length) break;

        const { group } = buildFrame(images[idx], g.subtitle, idx + 1);

        const xOff = (c - (grid.cols - 1) / 2) * grid.dx;
        const yOff = (r - (grid.rows - 1) / 2) * -grid.dy;

        const p = grid.base.clone();
        if (grid.wall === "back") {
          p.x += xOff;
          p.y += yOff;
        } else {
          p.z += xOff;
          p.y += yOff;
        }

        group.position.copy(p);
        group.rotation.y = grid.rotY;
        group.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
          markLayer(o, LAYER.GALLERY);
        });
        galleryRoot.add(group);

        // Frame spot (NO SHADOW -> removes shimmer/blink artifacts)
        const s = new THREE.SpotLight(0xffffff, 0.75, 22, Math.PI / 7, 0.6, 0.0);
        const above = p.clone().add(
          new THREE.Vector3(0, 2.5, 2.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), grid.rotY)
        );
        s.position.copy(above);
        s.target.position.copy(p);
        s.castShadow = false;
        markLayer(s, LAYER.GALLERY);
        markLayer(s.target, LAYER.GALLERY);
        galleryRoot.add(s, s.target);

        idx++;
      }
      if (idx >= images.length) break;
    }
    if (idx >= images.length) break;
  }

  galleryBounds = {
    minX: -W / 2 + 1.4,
    maxX: W / 2 - 1.4,
    minZ: -D / 2 + 1.4,
    maxZ: D / 2 - 1.4,
  };
}

let driveReturn = { pos: new THREE.Vector3(), yaw: 0 };

/* =========================================================
   DOORS + HOUSES (building clickable; door trigger also clickable + glows)
========================================================= */
function makeDoor({ x, z, facing = "south" }) {
  const hinge = new THREE.Group();
  hinge.position.set(x, 0.0, z);

  if (facing === "south") hinge.rotation.y = 0;
  if (facing === "north") hinge.rotation.y = Math.PI;
  if (facing === "east") hinge.rotation.y = -Math.PI / 2;
  if (facing === "west") hinge.rotation.y = Math.PI / 2;

  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x101a28,
    roughness: 0.85,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.8,
  });

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.12), doorMat);
  door.position.set(0.6, 1.1, 0);
  door.castShadow = true;
  markLayer(hinge, LAYER.OUTSIDE);
  markLayer(door, LAYER.OUTSIDE);

  // Invisible trigger in front of door (raycast target + glow ring)
  const triggerMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0 });
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 1.2), triggerMat);
  trigger.position.set(0.8, 1.2, 0.8);
  markLayer(trigger, LAYER.OUTSIDE);

  // small glow plane (visible)
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x1b2e46,
    roughness: 0.4,
    metalness: 0.0,
    emissive: new THREE.Color(0x1a4cff),
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.55,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.8), glowMat);
  glow.position.set(0.8, 1.2, 0.78);
  glow.rotation.y = 0;
  markLayer(glow, LAYER.OUTSIDE);

  hinge.add(door, trigger, glow);
  scene.add(hinge);

  return { hinge, door, trigger, glow, glowMat, mat: doorMat, open: 0, target: 0, glowAmt: 0 };
}

async function makeGalleryHouse({ title, galleryIndex, modelPath, pos, scale, ry, doorFacing }) {
  const building = await loadModel(modelPath, pos, scale, ry, LAYER.OUTSIDE);

  // Name ABOVE building (OUTSIDE layer)
  const titleSprite = makeTextSprite(title, {
    font: "900 56px system-ui",
    w: 1100,
    h: 320,
    layer: LAYER.OUTSIDE,
  });
  titleSprite.position.set(pos.x, 5.35, pos.z);
  titleSprite.scale.set(6.4, 1.8, 1);
  scene.add(titleSprite);

  const door = makeDoor({ x: pos.x - 1.1, z: pos.z + 2.3, facing: doorFacing });

  // Make building clickable
  building.userData = { kind: "enterGallery", title, galleryIndex };
  building.traverse((o) => {
    if (o.isMesh) o.userData = { kind: "enterGallery", title, galleryIndex };
  });

  // Make door trigger clickable too
  door.trigger.userData = { kind: "enterGallery", title, galleryIndex };
  door.glow.userData = { kind: "enterGallery", title, galleryIndex };
  door.door.userData = { kind: "enterGallery", title, galleryIndex };

  // small penguin guide near door
  const guide = createPenguin({ scale: 0.35, belly: true });
  guide.position.set(pos.x + 1.7, 0, pos.z + 2.0);
  guide.rotation.y = Math.PI * 0.75;
  markLayer(guide, LAYER.OUTSIDE);
  guide.traverse((o) => markLayer(o, LAYER.OUTSIDE));
  scene.add(guide);

  interactables.push({
    title,
    type: "gallery",
    mesh: building, // building itself still clickable
    x: pos.x,
    z: pos.z,
    radius: 5.8,
    galleryIndex,
    door,
  });
}

/* =========================================================
   SNOWMAN
========================================================= */
function addSnowman(x, z) {
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f6fb, roughness: 0.95 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x222, roughness: 0.4 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.55 });

  const g = new THREE.Group();
  markLayer(g, LAYER.OUTSIDE);

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 20), snowMat);
  b1.position.y = 0.7;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 20), snowMat);
  b2.position.y = 1.65;
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 20), snowMat);
  b3.position.y = 2.35;

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), coalMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.1, 2.42, 0.28);
  eyeR.position.set(0.1, 2.42, 0.28);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 12), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.33, 0.38);

  const btn1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), coalMat);
  const btn2 = btn1.clone();
  const btn3 = btn1.clone();
  btn1.position.set(0, 1.75, 0.46);
  btn2.position.set(0, 1.55, 0.48);
  btn3.position.set(0, 1.35, 0.48);

  g.add(b1, b2, b3, eyeL, eyeR, nose, btn1, btn2, btn3);
  g.position.set(x, 0, z);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      markLayer(o, LAYER.OUTSIDE);
    }
  });
  scene.add(g);
}
addSnowman(-26, -34);

/* =========================================================
   CITY LAYOUT
========================================================= */
(async () => {
  const road = "/models/road-straight.glb";
  const corner = "/models/road-corner.glb";
  const inter = "/models/road-intersection.glb";

  const bA = "/models/building-small-a.glb";
  const bB = "/models/building-small-b.glb";
  const bC = "/models/building-small-c.glb";
  const bD = "/models/building-small-d.glb";

  for (let i = 0; i < 7; i++) await loadModel(road, new THREE.Vector3(0, 0, -i * 4), 1.2, 0, LAYER.OUTSIDE);
  await loadModel(inter, new THREE.Vector3(0, 0, -12), 1.2, 0, LAYER.OUTSIDE);

  addRoadSegment(0, 0, 0, -24, 3.2);
  addRoadSegment(-12, -12, 12, -12, 3.2);

  for (let i = 1; i <= 3; i++) {
    await loadModel(road, new THREE.Vector3(-i * 4, 0, -12), 1.2, Math.PI / 2, LAYER.OUTSIDE);
    await loadModel(road, new THREE.Vector3(i * 4, 0, -12), 1.2, Math.PI / 2, LAYER.OUTSIDE);
  }
  await loadModel(corner, new THREE.Vector3(-12, 0, -12), 1.2, 0, LAYER.OUTSIDE);
  await loadModel(corner, new THREE.Vector3(12, 0, -12), 1.2, Math.PI / 2, LAYER.OUTSIDE);

  const s = 1.55;
  await makeGalleryHouse({ title: "Paintings Gallery", galleryIndex: 0, modelPath: bA, pos: new THREE.Vector3(-10, 0, -7), scale: s, ry: 0, doorFacing: "south" });
  await makeGalleryHouse({ title: "Sketchbook Room", galleryIndex: 1, modelPath: bB, pos: new THREE.Vector3(10, 0, -7), scale: s, ry: 0, doorFacing: "south" });
  await makeGalleryHouse({ title: "Digital Studio", galleryIndex: 2, modelPath: bC, pos: new THREE.Vector3(-10, 0, -18), scale: s, ry: 0, doorFacing: "south" });
  await makeGalleryHouse({ title: "Sculpture Hall", galleryIndex: 3, modelPath: bD, pos: new THREE.Vector3(10, 0, -18), scale: s, ry: 0, doorFacing: "south" });

  // Ensure OUTSIDE layer is visible at start; hide gallery layer
  setLayerVisible(LAYER.OUTSIDE, true);
  setLayerVisible(LAYER.GALLERY, false);
})();

/* =========================================================
   MINIMAP
========================================================= */
const map = { scale: 7.2, centerX: 120, centerY: 120, worldCenter: new THREE.Vector2(0, -12) };

function drawMinimap(carX, carZ, yaw) {
  const canvas = document.getElementById("minimap");
  if (!canvas || canvas.style.display === "none") return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(10,14,20,.62)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255,255,255,.12)";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  const toMap = (x, z) => {
    const dx = x - map.worldCenter.x;
    const dz = z - map.worldCenter.y;
    return { x: map.centerX + dx * map.scale, y: map.centerY + dz * map.scale };
  };

  for (const seg of roadSegments) {
    const a = toMap(seg.a.x, seg.a.z);
    const b = toMap(seg.b.x, seg.b.z);
    ctx.strokeStyle = "rgba(170,190,220,.55)";
    ctx.lineWidth = Math.max(2, seg.w);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  for (const it of interactables) {
    const p = toMap(it.x, it.z);
    ctx.beginPath();
    ctx.fillStyle = it.type === "gallery" ? "rgba(120,200,255,.95)" : "rgba(255,255,255,.75)";
    ctx.arc(p.x, p.y, it.type === "gallery" ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const c = toMap(carX, carZ);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(-yaw);
  ctx.fillStyle = "rgba(255,255,255,.95)";
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, 7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(255,255,255,.65)";
  ctx.font = "12px system-ui";
  ctx.fillText("MAP", 16, 26);
}

/* =========================================================
   RAYCAST CLICK / TAP
========================================================= */
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function onPointer(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  mouse.set(x, y);
  raycaster.setFromCamera(mouse, camera);

  if (mode === "drive") {
    const targets = interactables.map((it) => it.mesh);
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return;

    const d = hits[0].object.userData || {};
    if (d.kind === "panel") showPanel(d.title, content[d.title] || "<p>Coming soon.</p>");
    if (d.kind === "enterGallery") enterGallery(d.galleryIndex);
    return;
  }

  if (mode === "gallery") {
    if (!document.pointerLockElement) {
      renderer.domElement.requestPointerLock();
      return;
    }
    const hits = raycaster.intersectObjects(galleryFrames, true);
    if (!hits.length) return;
    const m = hits[0].object;
    const meta = galleryFrameMeta.get(m.uuid);
    if (!meta) return;
    showViewer({ title: meta.title, sub: `Piece #${meta.index}`, src: meta.src });
  }
}
renderer.domElement.addEventListener("pointerdown", onPointer, { passive: true });

/* =========================================================
   PRESS E
========================================================= */
function getCenterFrameHit(maxDist = 1.8) {
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(galleryFrames, true);
  if (!hits.length) return null;
  const h = hits[0];
  if (h.distance > maxDist) return null;
  const m = h.object;
  const meta = galleryFrameMeta.get(m.uuid);
  if (!meta) return null;
  return { hit: h, meta };
}

addEventListener("keydown", async (e) => {
  const k = e.key.toLowerCase();

  if (k === "escape") {
    const viewerOpen = document.getElementById("viewer")?.style.display === "flex";
    if (viewerOpen) {
      hideViewer();
      return;
    }
    if (mode === "gallery") await exitGallery();
    return;
  }

  if (k !== "e") return;

  if (mode === "drive" && nearby) {
    if (nearby.type === "panel") showPanel(nearby.title, content[nearby.title] || "<p>Coming soon.</p>");
    if (nearby.type === "gallery") enterGallery(nearby.galleryIndex);
    return;
  }

  if (mode === "gallery") {
    const h = getCenterFrameHit(1.9);
    if (!h) return;
    showViewer({ title: h.meta.title, sub: `Piece #${h.meta.index}`, src: h.meta.src });
  }
});

/* =========================================================
   MOVEMENT + CAMERA
========================================================= */
let yaw = 0;
let speed = 0;

const camOffset = new THREE.Vector3(0, 2.4, 5.6);
const camPos = new THREE.Vector3();
const clock = new THREE.Clock();

function clampGalleryPosition() {
  if (!galleryBounds) return;
  const obj = plcObj();
  if (!obj) return;
  obj.position.x = Math.max(galleryBounds.minX, Math.min(galleryBounds.maxX, obj.position.x));
  obj.position.z = Math.max(galleryBounds.minZ, Math.min(galleryBounds.maxZ, obj.position.z));
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.033);
  const t = performance.now() * 0.001;

  // snowfall
  const pos = snowGeo.attributes.position.array;
  for (let i = 0; i < snowCount; i++) {
    pos[i * 3 + 1] -= snowVel[i] * dt * 6.5;
    pos[i * 3 + 0] += Math.sin(t * 0.7 + i) * dt * 0.22;
    if (pos[i * 3 + 1] < 0.5) {
      pos[i * 3 + 1] = 8 + Math.random() * 70;
      pos[i * 3 + 0] = (Math.random() - 0.5) * 260;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 260;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;

  if (mode === "drive") {
    if (key("w")) speed += 14 * dt;
    if (key("s")) speed -= 14 * dt;
    speed *= 0.96;
    speed = Math.max(-5.5, Math.min(9, speed));

    const steering = (key("a") ? 1 : 0) + (key("d") ? -1 : 0);
    yaw += steering * 2.1 * dt;

    const dir = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const v = carRB.linvel();
    carRB.setLinvel({ x: dir.x * speed, y: v.y, z: dir.z * speed }, true);

    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    carRB.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);

    world.step();

    const p = carRB.translation();
    carGroup.position.set(p.x, p.y, p.z);
    carGroup.quaternion.copy(q);

    nearby = null;
    let best = Infinity;

    for (const it of interactables) {
      const dx = it.x - p.x;
      const dz = it.z - p.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      // door open + glow when near
      if (it.type === "gallery" && it.door) {
        it.door.target = dist < 6.0 ? 1 : 0;

        it.door.open += (it.door.target - it.door.open) * Math.min(1, dt * 6.0);
        it.door.door.rotation.y = -it.door.open * 1.25;
        it.door.mat.emissive.setRGB(0.10 * it.door.open, 0.16 * it.door.open, 0.25 * it.door.open);

        it.door.glowAmt += (it.door.target - it.door.glowAmt) * Math.min(1, dt * 6.0);
        it.door.glowMat.emissiveIntensity = 1.2 * it.door.glowAmt;
        it.door.glow.material.opacity = 0.20 + 0.55 * it.door.glowAmt;
      }

      if (dist < it.radius && dist < best) {
        best = dist;
        nearby = it;
      }
    }

    if (nearby) {
      setHint(
        nearby.type === "gallery"
          ? `Press <span style="padding:2px 8px;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(255,255,255,.06)">E</span> to enter <b>${nearby.title}</b>`
          : `Press <span style="padding:2px 8px;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(255,255,255,.06)">E</span> to open <b>${nearby.title}</b>`
      );
    } else {
      setHint("");
    }

    const camTarget = new THREE.Vector3(p.x, p.y, p.z).add(
      camOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    );
    camPos.lerp(camTarget, 0.10);
    camera.position.copy(camPos);
    camera.lookAt(p.x, p.y + 0.65, p.z);

    drawMinimap(p.x, p.z, yaw);
    showCrosshair(false);
  }

  if (mode === "gallery") {
    showCrosshair(true);

    if (document.pointerLockElement !== renderer.domElement) {
      setHint(`Inside <b>${galleries[currentGalleryIndex]?.key || "Gallery"}</b> — Click to look • Press <b>E</b> to view`);
    } else {
      const h = getCenterFrameHit(1.9);
      if (h) {
        setHint(`Press <span style="padding:2px 8px;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(255,255,255,.06)">E</span> to view <b>${h.meta.title}</b> — #${h.meta.index}`);
      } else {
        setHint(`Explore <b>${galleries[currentGalleryIndex]?.subtitle || ""}</b> • ESC to exit`);
      }
    }

    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    let move = new THREE.Vector3();
    if (key("w")) move.add(forward);
    if (key("s")) move.sub(forward);
    if (key("d")) move.add(right);
    if (key("a")) move.sub(right);

    const moving = move.lengthSq() > 0;
    if (moving) {
      move.normalize().multiplyScalar(walkSpeed * dt);
      const obj = plcObj();
      if (obj) obj.position.add(move);
      else camera.position.add(move);
    }

    headBobT += (moving ? dt * 9.0 : dt * 2.0);
    const bob = moving ? Math.sin(headBobT) * 0.035 : Math.sin(headBobT) * 0.01;
    camera.position.y = baseCamY + bob;

    clampGalleryPosition();
  }

  composer.render(dt);
  requestAnimationFrame(tick);
}
tick();

/* =========================================================
   POINTER LOCK HOOKS
========================================================= */
renderer.domElement.addEventListener("click", () => {
  if (mode === "gallery" && document.getElementById("viewer")?.style.display !== "flex") {
    if (document.pointerLockElement !== renderer.domElement) renderer.domElement.requestPointerLock();
  }
});

/* =========================================================
   ENTER / EXIT gallery transitions
   ✅ Fix headings: hide OUTSIDE layer, show GALLERY layer
========================================================= */
async function enterGallery(galleryIndex) {
  driveReturn.pos.set(carGroup.position.x, carGroup.position.y, carGroup.position.z);
  driveReturn.yaw = yaw;

  whoosh();
  await fadeOut(220);

  mode = "gallery";
  currentGalleryIndex = galleryIndex;

  // ✅ hide any outside sprites/models that accidentally stayed visible
  setLayerVisible(LAYER.OUTSIDE, false);
  setLayerVisible(LAYER.GALLERY, true);

  const mm = document.getElementById("minimap");
  if (mm) mm.style.display = "none";
  hidePanel();
  hideViewer();

  buildGalleryInterior(galleryIndex);
  galleryRoot.visible = true;

  const obj = plcObj();
  if (obj) {
    obj.position.set(0, baseCamY, 7.2);
    camera.position.copy(obj.position);
  } else {
    camera.position.set(0, baseCamY, 7.2);
  }
  camera.rotation.set(0, 0, 0);
  headBobT = 0;

  showCrosshair(true);

  showGreeting(
    `Hey! Welcome to <b>${artistName}’s</b> <b>${galleries[galleryIndex].key}</b> ❄️🐧<br/>Walk around and press <b>E</b> near a frame to view art.`
  );

  await fadeIn(220);
}

async function exitGallery() {
  if (mode !== "gallery") return;

  whoosh();
  await fadeOut(220);

  mode = "drive";
  currentGalleryIndex = -1;

  galleryRoot.visible = false;
  showCrosshair(false);
  hideViewer();
  hideGreeting();

  // ✅ show outside again
  setLayerVisible(LAYER.OUTSIDE, true);
  setLayerVisible(LAYER.GALLERY, false);

  const mm = document.getElementById("minimap");
  if (mm) mm.style.display = "block";

  if (document.pointerLockElement) document.exitPointerLock();

  carRB.setTranslation({ x: driveReturn.pos.x, y: driveReturn.pos.y, z: driveReturn.pos.z }, true);
  carRB.setLinvel({ x: 0, y: 0, z: 0 }, true);
  yaw = driveReturn.yaw;

  setHint("");
  await fadeIn(220);
}

/* =========================================================
   RESIZE
========================================================= */
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
