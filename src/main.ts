import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadAnatomy, type Structure } from './anatomy';
import { buildTissueTable, tissueFor, type StructureMeta } from './tissues';
import { LabelMap, type PlaneFrame } from './labelmap';
import { USSim, PROBES, LABEL_W, LABEL_H, NL, NS, type ProbeSpec } from './usSim';
import { USDisplay, MODES } from './display';
import { PRESETS, ProbePose, buildProbe, placeProbe, smoothSkinNormal, type Preset } from './probe';
import { isControllerMode, bootControllerUI, HostPhoneTracker } from './phoneProbe';

/* ------------------------------------------------------------------ data */
interface Manifest { structures: StructureMeta[]; landmarks: Record<string, number[]> }
declare global { interface Window { __SP_GLB_B64?: string; __SP_GLB_GZ_B64?: string; __SP_MANIFEST?: Manifest; __SP_STATE?: any; __SP_APP?: any } }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const loadMsg = (m: string) => { $('loadMsg').textContent = m; };
const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

const SHORT: Record<string, string> = {
  fa: 'Femoral a.', fv: 'Femoral v.', fn: 'Femoral n.', iliacus: 'Iliacus', psoas: 'Psoas major',
  psoas_tendon: 'Psoas tendon', pectineus: 'Pectineus', sartorius: 'Sartorius', rectus_fem: 'Rectus femoris',
  fascia_iliaca: 'Fascia iliaca', fascia_lata: 'Fascia lata', hip_bone: 'Pelvis', tfl: 'TFL',
  glut_min: 'Gluteus minimus', glut_med: 'Gluteus medius', glut_max: 'Gluteus maximus',
  capsule: 'Capsule', labrum: 'Labrum', femur: 'Femur', lfcn: 'LFCN', obn: 'Obturator n.',
  dfa: 'Deep femoral a.', lcfa: 'Lat. circumflex a.', iliopect_bursa: 'Iliopectineal bursa',
  it_tract: 'IT tract', inguinal_lig: 'Inguinal lig.', int_oblique: 'Internal oblique',
  ext_oblique: 'External oblique', transversus: 'Transversus abd.', dcia: 'DCIA', scia: 'SCIA',
  sciatic: 'Sciatic n.', qf: 'Quadratus femoris', obt_ext: 'Obturator externus', obt_int: 'Obturator internus',
  piriformis: 'Piriformis', piriformis_fascia: 'Piriformis fascia', gem_sup: 'Superior gemellus', gem_inf: 'Inferior gemellus',
  sgn: 'Sup. gluteal n.', nqf: 'N. to quadratus fem.', pfcn: 'Post. fem. cut. n.',
  obn_ant: 'Obturator n. (ant.)', obn_post: 'Obturator n. (post.)',
  add_longus: 'Adductor longus', add_brevis: 'Adductor brevis',
  add_magnus: 'Adductor magnus', gracilis: 'Gracilis', vastus_lat: 'Vastus lateralis',
  vastus_int: 'Vastus intermedius', vastus_med: 'Vastus medialis', eia: 'Ext. iliac a.', eiv: 'Ext. iliac v.',
  sga: 'Sup. gluteal a.', iga: 'Inf. gluteal a.', gsv: 'Great saphenous v.',
  iflig_t: 'Iliofemoral lig.', iflig_d: 'Iliofemoral lig.', pflig: 'Pubofemoral lig.', isflig: 'Ischiofemoral lig.',
  fn_art_1: 'FN art. br.', fn_art_2: 'FN art. br.', aon: 'Acc. obturator n.',
  obn_art: 'Obturator art. br.', nqf_art: 'NQF art. br.', sgn_art: 'SGN art. br.',
};

async function loadData(): Promise<{ manifest: Manifest; glb: string | ArrayBuffer }> {
  if (window.__SP_GLB_GZ_B64 && window.__SP_MANIFEST) {
    const bin = atob(window.__SP_GLB_GZ_B64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    const ab = await new Response(stream).arrayBuffer();
    return { manifest: window.__SP_MANIFEST, glb: ab };
  }
  if (window.__SP_GLB_B64 && window.__SP_MANIFEST) {
    const bin = atob(window.__SP_GLB_B64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return { manifest: window.__SP_MANIFEST, glb: buf.buffer };
  }
  const manifest = await (await fetch('models/hip_v2_manifest.json')).json();
  return { manifest, glb: 'models/hip_v2.glb' };
}

/* ------------------------------------------------------------- renderer */
const canvas = $<HTMLCanvasElement>('gl');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let renderer!: THREE.WebGLRenderer;
let pmrem!: THREE.PMREMGenerator;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.005, 5);
let controls!: OrbitControls;

function initRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(DPR);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  renderer.autoClear = false;
  pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  controls = new OrbitControls(camera, $('view3d'));
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.zoomSpeed = 0.8;
}

scene.add(new THREE.HemisphereLight(0xf4f1ec, 0x5c4a40, 0.6));
const key = new THREE.DirectionalLight(0xfff4e6, 2.7);
key.position.set(-0.35, 0.55, 0.65);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.0015;
(key.shadow as any).intensity = 0.55;  // softer textbook shadows; thin nerve shadows otherwise read as dark stripes
Object.assign(key.shadow.camera, { left: -0.22, right: 0.22, top: 0.22, bottom: -0.22, near: 0.05, far: 1.6 });
scene.add(key, key.target);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.6);
fill.position.set(0.5, 0.1, 0.4);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.7);
rim.position.set(0.1, 0.4, -0.6);
scene.add(rim);

const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e3);

/* ----------------------------------------------------------------- state */
let structs: StructureMeta[] = [];
let anatomy: { root: THREE.Group; structures: Structure[] };
let label: LabelMap, boneLabel: LabelMap, sim: USSim, display: USDisplay;
let skin: THREE.Mesh | null = null;
let landmarks: Record<string, THREE.Vector3> = {};
const pose = new ProbePose();
let preset: Preset = PRESETS[0];
let frame: PlaneFrame | null = null;
let probeGroup = new THREE.Group();
const probeHolder = new THREE.Group();
scene.add(probeHolder);

let rtPlane = new THREE.WebGLRenderTarget(16, 16);
const planeMat = new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: { tMap: { value: rtPlane.texture } },
  vertexShader: /* glsl */ `
    precision highp float;
    uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
    in vec3 position; in vec2 uv; out vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * (viewMatrix * (modelMatrix * vec4(position, 1.0))); }`,
  fragmentShader: /* glsl */ `
    precision highp float; precision highp sampler2D;
    uniform sampler2D tMap; in vec2 vUv; out vec4 fragColor;
    void main(){ fragColor = texture(tMap, vUv); }`,
  transparent: true, side: THREE.DoubleSide, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
const planeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), planeMat);
planeMesh.matrixAutoUpdate = false;
planeMesh.renderOrder = 5;
scene.add(planeMesh);

const outline = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.85 }));
outline.matrixAutoUpdate = false;
scene.add(outline);

// 3D needle + local anaesthetic fluid bolus meshes
const needleGeo = new THREE.CylinderGeometry(0.00055, 0.00055, 1, 12);
const needleMesh = new THREE.Mesh(needleGeo, new THREE.MeshStandardMaterial({ color: '#eef3f7', metalness: 0.85, roughness: 0.22 }));
const needleHub = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0018, 0.012, 14), new THREE.MeshStandardMaterial({ color: '#2ea86f', roughness: 0.35 }));
needleMesh.add(needleHub);
needleMesh.visible = false;
needleMesh.renderOrder = 6;
scene.add(needleMesh);

const injMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshPhysicalMaterial({
  color: '#46cfff', emissive: '#10506b', emissiveIntensity: 0.25, transparent: true, opacity: 0.45, roughness: 0.15, depthWrite: false,
}));
injMesh.visible = false;
injMesh.renderOrder = 6;
scene.add(injMesh);

let dirty3D = true, dirtySim = true, dirtyUS = true;
let showLabels = true, cutOn = false, camAuto = true;
let probeMode: 'orbit' | 'probe' = 'orbit';
let draggingProbe = false, hoveringProbe = false, userMovedProbe = false;
let sweepPlaying = false, sweepT = 1, lastTick = performance.now();
let phoneTracker: HostPhoneTracker | null = null;
let frozen = false;
const ui = { depthCm: 6.5, gain: -4, kind: 'convex' as 'convex' | 'linear' };
const needleState = { on: false, adv: 95, injMl: 0 };
let infoBuf = new Float32Array(LABEL_W * LABEL_H * 4);
type Lab = { text: string; ax: number; ay: number; color: string; pri: number };
let labels: Lab[] = [];
const prevLabelState = new Map<string, { ax: number; ay: number; dirIdx: number; dist: number }>();

/* ------------------------------------------------------------------ boot */
async function boot() {
  if (isControllerMode()) {
    bootControllerUI();
    return;
  }
  initRenderer();
  loadMsg('Loading anatomy model…');
  const { manifest, glb } = await loadData();
  structs = manifest.structures;
  for (const [k, v] of Object.entries(manifest.landmarks)) landmarks[k] = new THREE.Vector3(v[0], v[1], v[2]);
  anatomy = await loadAnatomy(glb, structs, [clipPlane]);
  scene.add(anatomy.root);
  scene.updateMatrixWorld(true);
  for (const s of anatomy.structures) if (s.meta.id === 'skin') skin = s.mesh;
  applySkinDisplay();

  loadMsg('Building ultrasound simulator…');
  // anatomical rank: where closed meshes overlap, the more specific tissue wins
  const RANK: Record<string, number> = { skin: -1, articular_nerve: 0, muscle: 1, node: 2, bursa: 3, cartilage: 4,
    capsule: 4, ligament: 4, labrum: 5, fascia: 5, nerve: 6, vein: 7, artery: 7, bone: 8 };
  label = new LabelMap(anatomy.structures.map((s) => ({
    mesh: s.mesh, index: s.index, rank: s.meta.id === 'psoas_tendon' ? 5 : (RANK[s.meta.category] ?? 1),
  })), 1024);
  label.setVisibility((m) => m.userData.sid !== 'skin');
  label.syncTransforms();
  boneLabel = new LabelMap(anatomy.structures.filter((s) => s.meta.category === 'bone').map((s) => ({ mesh: s.mesh, index: s.index })), 1024);
  boneLabel.syncTransforms();
  sim = new USSim(buildTissueTable(structs), label, boneLabel);
  display = new USDisplay(sim);

  buildUI();
  initProbeDrag();
  initSplitDrag();

  const phoneBtn = $('phoneBtn');
  if (skin) {
    phoneTracker = new HostPhoneTracker($('phoneDrawer'), {
      pose,
      skin,
      camera,
      onUserMovedProbe: () => {
        userMovedProbe = true;
        camAuto = false;
        syncSliders();
      },
      onPoseChanged: () => {
        dirtySim = true;
        dirty3D = true;
        dirtyUS = true;
      },
      onFreezeChanged: (f) => {
        frozen = f;
        dirtyUS = true;
      },
      onTrackingChanged: () => {
        applySkinDisplay();
        dirty3D = true;
      },
      onBodyAspectChanged: (_aspect, pos, target) => {
        camera.position.fromArray(pos);
        controls.target.fromArray(target);
        controls.update();
        dirty3D = true;
      },
    });
    const setRightTab = (tab: 'controls' | 'phone') => {
      if (!phoneTracker) return;
      const isPhone = tab === 'phone';
      $('controlsPane').hidden = isPhone;
      phoneTracker.setOpen(isPhone);
      $('tabControlsBtn').classList.toggle('on', !isPhone);
      $('tabPhoneBtn').classList.toggle('on', isPhone);
      phoneBtn.classList.toggle('on', isPhone);
    };
    $('tabControlsBtn').onclick = () => setRightTab('controls');
    $('tabPhoneBtn').onclick = () => setRightTab('phone');
    phoneBtn.onclick = () => {
      if (!phoneTracker) return;
      setRightTab(phoneTracker.isOpen() ? 'controls' : 'phone');
    };
    $('phoneDrawer').querySelector('#ppClose')?.addEventListener('click', () => {
      setRightTab('controls');
    });
  }

  applyPreset(PRESETS[0]);
  const studio = new URLSearchParams(location.search).get('studio');
  if (studio) {
    document.body.classList.add('studio');
    cutOn = false; planeMesh.visible = false; outline.visible = false; probeHolder.visible = false;
    camAuto = false;
    const cams: Record<string, [number[], number[]]> = {
      ant: [[-0.025, 0.02, 0.60], [-0.025, -0.025, 0.0]],
      antlat: [[-0.26, 0.06, 0.30], [0.0, 0.0, 0.0]],
      close: [[-0.05, 0.03, 0.24], [0.0, 0.0, 0.01]],
      deep: [[-0.06, 0.03, 0.30], [-0.005, 0.005, 0.0]],
      sup: [[-0.08, 0.36, 0.20], [0.0, 0.0, 0.0]],
    };
    const [pos, tgt] = cams[studio] ?? cams.ant;
    camera.position.fromArray(pos); controls.target.fromArray(tgt); controls.update();
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
  }
  $('loading').style.display = 'none';
  window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight, false); layoutUS(); dirty3D = dirtyUS = true; });
  controls.addEventListener('change', () => { dirty3D = true; });

  window.__SP_APP = {
    setPreset: (id: string) => { const p = PRESETS.find((x) => x.id === id); if (p) applyPreset(p); },
    setMode: (m: number) => {
      display.mode = m;
      document.querySelectorAll('#modes button').forEach((b, i) => b.classList.toggle('on', i === m));
      dirtyUS = true; dirtySim = true;
    },
    setProbeMode: (m: 'orbit' | 'probe') => setProbeMode(m),
    setNeedle: (on: boolean, adv = 95, injMl = 0) => {
      needleState.on = on; needleState.adv = adv; needleState.injMl = injMl;
      ($('needleOn') as HTMLInputElement).checked = on;
      ($('needleAdv') as HTMLInputElement).value = String(adv); $('needleAdvOut').textContent = `${adv}%`;
      ($('injMl') as HTMLInputElement).value = String(injMl); $('injMlOut').textContent = `${injMl}mL`;
      syncNeedle(); dirtySim = true; dirtyUS = true; dirty3D = true;
    },
    pose, display, presets: PRESETS, phoneTracker,
  };
  requestAnimationFrame(loop);
}

/* -------------------------------------------------------------------- UI */
const ABD_WALL = ['ext_oblique', 'int_oblique', 'transversus', 'rectus_abd', 'pyramidalis'];
const LAYERS: { name: string; cats: string[]; ids?: string[]; color: string; on: boolean }[] = [
  { name: 'Bone', cats: ['bone', 'cartilage'], color: '#ece1c8', on: true },
  { name: 'Muscle', cats: ['muscle'], color: '#b8473f', on: true },
  { name: 'Abdominal wall', cats: [], ids: ABD_WALL, color: '#9a4a42', on: false },
  { name: 'Fascia iliaca', cats: [], ids: ['fascia_iliaca', 'iliopect_arch'], color: '#cfe0f0', on: true },
  { name: 'Fascia lata & septa', cats: ['fascia'], color: '#dfe8ef', on: false },
  { name: 'Ligament / capsule', cats: ['ligament', 'capsule', 'labrum'], color: '#e3dac4', on: true },
  { name: 'Arteries', cats: ['artery'], color: '#c42f29', on: true },
  { name: 'Veins', cats: ['vein'], color: '#3553a3', on: true },
  { name: 'Nerves', cats: ['nerve', 'articular_nerve'], color: '#efc531', on: true },
  { name: 'Bursae', cats: ['bursa'], color: '#9fd7ee', on: false },
  { name: 'Lymph nodes', cats: ['node'], color: '#c8a3c2', on: false },
  { name: 'Skin', cats: ['skin'], color: '#e9c4aa', on: false },
];

// Textbook layered dissection (3D only): structures removed at each level
const DISSECT_LEVELS: [string, string][] = [['0', 'Superficial'], ['1', 'Intermediate'], ['2', 'Deep (capsule)']];
const DISSECT_HIDE: string[][] = [
  [],
  ['sartorius', 'rectus_fem', 'tfl', 'gracilis', 'add_longus', 'fascia_iliaca', 'iliopect_arch'],
  ['sartorius', 'rectus_fem', 'tfl', 'gracilis', 'add_longus', 'fascia_iliaca', 'iliopect_arch',
    'iliacus', 'psoas', 'psoas_tendon', 'pectineus', 'add_brevis', 'vastus_med', 'vastus_int', 'inguinal_lig'],
];
const DEEP_HIDE_CATS = ['artery', 'vein', 'node'];
let dissect = Number(new URLSearchParams(location.search).get('dissect') ?? 0);

function applySkinDisplay() {
  if (!skin) return;
  const anyOn = LAYERS.some((l) => l.on);
  const skinLayerOn = LAYERS.find((l) => l.name === 'Skin')?.on ?? false;
  const ghost = anyOn && !skinLayerOn && (probeMode === 'probe' || draggingProbe || (phoneTracker?.isTracking() ?? false));
  skin.visible = skinLayerOn || ghost;
  (skin.material as THREE.MeshPhysicalMaterial).opacity = ghost ? 0.13 : 0.22;
}

function applyLayers() {
  const vis = new Map<string, boolean>(), visId = new Map<string, boolean>();
  for (const l of LAYERS) { for (const c of l.cats) vis.set(c, l.on); for (const i of l.ids ?? []) visId.set(i, l.on); }
  const hide = new Set(DISSECT_HIDE[dissect] ?? []);
  for (const s of anatomy.structures) {
    let v = visId.get(s.meta.id) ?? vis.get(s.meta.category) ?? true;
    if (hide.has(s.meta.id) || (dissect >= 2 && DEEP_HIDE_CATS.includes(s.meta.category))) v = false;
    s.mesh.visible = v;
  }
  applySkinDisplay();
  dirty3D = true;
}

function seg(host: HTMLElement, items: [string, string][], cur: string, on: (v: string) => void) {
  host.innerHTML = '';
  for (const [v, t] of items) {
    const b = document.createElement('button');
    b.textContent = t; b.dataset.v = v;
    if (v === cur) b.classList.add('on');
    b.onclick = () => { host.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); on(v); };
    host.appendChild(b);
  }
}

function setProbeMode(m: 'orbit' | 'probe') {
  probeMode = m;
  document.querySelectorAll('#viewMode button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.v === m));
  $('view3d').classList.toggle('probe-mode', m === 'probe');
  $('probeHint').textContent = m === 'probe'
    ? 'Click/drag anywhere on body to scan · Right-drag or wheel to rotate · [P] Orbit mode'
    : 'Drag probe to move · Right-drag or wheel on probe to rotate · [P] Move Probe mode';
  applySkinDisplay();
  dirty3D = true;
}

function setProbeGlow(on: boolean) {
  const ring = probeGroup.getObjectByName('probeRing') as THREE.Mesh | undefined;
  if (ring) {
    const mat = ring.material as THREE.MeshStandardMaterial;
    mat.opacity = on ? 0.92 : 0.38;
    mat.emissiveIntensity = on ? 1.1 : 0.25;
  }
  const cRing = probeGroup.getObjectByName('contactRing') as THREE.Mesh | undefined;
  if (cRing) (cRing.material as THREE.MeshBasicMaterial).opacity = on ? 0.85 : 0.45;
  dirty3D = true;
}

const SLIDERS: { key: string; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: 'slide', label: 'Slide', min: -120, max: 120, step: 1, unit: 'mm' },
  { key: 'shift', label: 'Shift', min: -120, max: 120, step: 1, unit: 'mm' },
  { key: 'rotate', label: 'Rotate', min: -180, max: 180, step: 1, unit: '°' },
  { key: 'tilt', label: 'Tilt', min: -45, max: 45, step: 0.5, unit: '°' },
  { key: 'rock', label: 'Rock', min: -35, max: 35, step: 0.5, unit: '°' },
  { key: 'press', label: 'Pressure', min: 0, max: 25, step: 1, unit: 'mm' },
  { key: 'depthCm', label: 'Depth', min: 3, max: 12, step: 0.5, unit: 'cm' },
  { key: 'gain', label: 'Gain', min: -24, max: 16, step: 1, unit: 'dB' },
];
const sliderEls: Record<string, { input: HTMLInputElement; out: HTMLOutputElement }> = {};

function buildUI() {
  const nav = $('presets');
  for (const p of PRESETS) {
    const b = document.createElement('button');
    b.className = 'chip'; b.dataset.id = p.id;
    b.innerHTML = p.short;
    b.title = p.name;
    b.onclick = () => applyPreset(p);
    nav.appendChild(b);
  }
  seg($('viewMode'), [['orbit', '🔄 Orbit'], ['probe', '✋ Move Probe']], probeMode, (v) => setProbeMode(v as 'orbit' | 'probe'));
  seg($('modes'), [['0', 'SONO'], ['1', 'ANATOMY'], ['2', 'OVERLAY'], ['3', 'SPLIT']], '0', (v) => {
    display.mode = Number(v); dirtyUS = true; dirtySim = true;
  });
  seg($('probeKind'), [['convex', 'Curvilinear 2–5 MHz'], ['linear', 'Linear 6–13 MHz']], ui.kind, (v) => {
    ui.kind = v as 'convex' | 'linear';
    ui.depthCm = ui.kind === 'linear' ? 4.5 : 6.5;
    syncSliders(); setProbe(); dirtySim = true;
  });
  const ori = $('oriBtns');
  const oriItems: [string, () => void][] = [
    ['Transverse', () => { pose.setAnatomicalAngle(0); }],
    ['Oblique', () => { pose.setAnatomicalAngle(35); }],
    ['Sagittal', () => { pose.setAnatomicalAngle(90); }],
    ['Flip 180°', () => { pose.rotate = wrapDeg(pose.rotate + 180); pose.apply(); }],
  ];
  for (const [labelTxt, fn] of oriItems) {
    const b = document.createElement('button');
    b.textContent = labelTxt;
    b.onclick = () => { sweepPlaying = false; updateSweepBtn(); fn(); syncSliders(); dirtySim = true; };
    ori.appendChild(b);
  }

  const host = $('sliders');
  for (const s of SLIDERS) {
    const row = document.createElement('div'); row.className = 'sl';
    row.innerHTML = `<span>${s.label}</span><input type="range" min="${s.min}" max="${s.max}" step="${s.step}"><output></output>`;
    const input = row.querySelector('input')!, out = row.querySelector('output')!;
    input.oninput = () => {
      sweepPlaying = false; updateSweepBtn();
      const v = Number(input.value);
      if (s.key === 'depthCm' || s.key === 'gain') { (ui as any)[s.key] = v; if (s.key === 'depthCm') setProbe(); }
      else { (pose as any)[s.key] = v; pose.apply(); }
      out.textContent = `${v}${s.unit}`;
      if (s.key === 'gain') { display.gain = v; dirtyUS = true; } else dirtySim = true;
    };
    sliderEls[s.key] = { input, out };
    host.appendChild(row);
  }
  const reset = document.createElement('button');
  reset.textContent = 'Reset probe'; reset.className = 'chip';
  reset.onclick = () => applyPreset(preset);
  host.appendChild(reset);

  // Needle & injectate controls
  ($('needleOn') as HTMLInputElement).onchange = (e) => {
    needleState.on = (e.target as HTMLInputElement).checked;
    syncNeedle(); dirtySim = true; dirtyUS = true; dirty3D = true;
  };
  ($('needleAdv') as HTMLInputElement).oninput = (e) => {
    needleState.adv = Number((e.target as HTMLInputElement).value);
    $('needleAdvOut').textContent = `${needleState.adv}%`;
    syncNeedle(); if (needleState.on) { dirtySim = true; dirtyUS = true; dirty3D = true; }
  };
  ($('injMl') as HTMLInputElement).oninput = (e) => {
    needleState.injMl = Number((e.target as HTMLInputElement).value);
    $('injMlOut').textContent = `${needleState.injMl}mL`;
    syncNeedle(); if (needleState.on) { dirtySim = true; dirtyUS = true; dirty3D = true; }
  };

  // Sweep controls
  $('sweepPlay').onclick = () => {
    if (sweepPlaying) { sweepPlaying = false; updateSweepBtn(); return; }
    if (sweepT >= 0.995) { sweepT = 0; applySweep(0); }
    sweepPlaying = true; lastTick = performance.now(); updateSweepBtn();
  };
  ($('sweepScrub') as HTMLInputElement).oninput = (e) => {
    sweepPlaying = false; updateSweepBtn();
    sweepT = Number((e.target as HTMLInputElement).value);
    applySweep(sweepT);
  };

  const lay = $('layers');
  const ds = document.createElement('div'); ds.className = 'seg dissect'; ds.title = 'Layered dissection (3D view only)';
  lay.appendChild(ds);
  seg(ds, DISSECT_LEVELS, String(dissect), (v) => { dissect = Number(v); applyLayers(); });

  const allSeg = document.createElement('div'); allSeg.className = 'seg'; allSeg.title = 'Select or remove all 3D anatomy layers';
  const btnAll = document.createElement('button'); btnAll.id = 'layersAllBtn'; btnAll.textContent = '☑ Select All';
  const btnNone = document.createElement('button'); btnNone.id = 'layersNoneBtn'; btnNone.textContent = '✕ Clear All';
  allSeg.append(btnAll, btnNone);
  lay.appendChild(allSeg);

  const layerChecks: HTMLInputElement[] = [];
  const syncLayerAllBtns = () => {
    const allOn = LAYERS.every((x) => x.on) && dissect === 0;
    const allOff = LAYERS.every((x) => !x.on);
    btnAll.classList.toggle('on', allOn);
    btnNone.classList.toggle('on', allOff);
  };
  const setAllLayers = (on: boolean) => {
    if (on) {
      dissect = 0;
      ds.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.v === '0'));
    }
    LAYERS.forEach((x, idx) => {
      x.on = on;
      if (layerChecks[idx]) layerChecks[idx].checked = on;
    });
    syncLayerAllBtns();
    applyLayers();
  };
  btnAll.onclick = () => {
    const alreadyAll = LAYERS.every((x) => x.on) && dissect === 0;
    setAllLayers(!alreadyAll);
  };
  btnNone.onclick = () => {
    const alreadyNone = LAYERS.every((x) => !x.on);
    setAllLayers(alreadyNone);
  };

  for (const l of LAYERS) {
    const lb = document.createElement('label');
    lb.innerHTML = `<input type="checkbox" ${l.on ? 'checked' : ''}><i style="background:${l.color}"></i>${l.name}`;
    const inp = lb.querySelector('input')!;
    inp.onchange = (e) => {
      l.on = (e.target as HTMLInputElement).checked;
      syncLayerAllBtns();
      applyLayers();
    };
    layerChecks.push(inp);
    lay.appendChild(lb);
  }
  syncLayerAllBtns();
  applyLayers();
  const cutEl = $('cut') as HTMLInputElement;
  cutEl.checked = cutOn;
  cutEl.closest('.tool-pill')?.classList.toggle('on', cutOn);
  cutEl.onchange = () => {
    cutOn = cutEl.checked;
    cutEl.closest('.tool-pill')?.classList.toggle('on', cutOn);
    dirty3D = true;
  };
  const showPlaneEl = $('showPlane') as HTMLInputElement;
  showPlaneEl.closest('.tool-pill')?.classList.toggle('on', showPlaneEl.checked);
  showPlaneEl.onchange = () => {
    planeMesh.visible = showPlaneEl.checked;
    showPlaneEl.closest('.tool-pill')?.classList.toggle('on', planeMesh.visible);
    dirty3D = true;
  };
  ($('labels') as HTMLInputElement).onchange = (e) => {
    showLabels = (e.target as HTMLInputElement).checked;
    if (showLabels && frame) computeLabels();
    dirtyUS = true;
  };
  $('resetCam').onclick = () => setCamera(preset);
  const dlBtn = $('dlHtml');
  if (window.__SP_GLB_GZ_B64 || window.__SP_GLB_B64) {
    dlBtn.onclick = () => {
      const clone = document.documentElement.cloneNode(true) as HTMLElement;
      for (const id of ['presets', 'viewMode', 'modes', 'probeKind', 'oriBtns', 'sliders', 'layers', 'phoneDrawer']) {
        const el = clone.querySelector('#' + id);
        if (el) el.innerHTML = '';
      }
      const pd = clone.querySelector('#phoneDrawer') as HTMLElement | null;
      if (pd) pd.hidden = true;
      const pb = clone.querySelector('#phoneBtn');
      pb?.classList.remove('on');
      const ld = clone.querySelector('#loading') as HTMLElement | null;
      if (ld) ld.style.display = '';
      const blob = new Blob(['<!doctype html>\n' + clone.outerHTML], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'sonopelvis_v2.html';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
  } else {
    dlBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = './sonopelvis_v2.html';
      a.download = 'sonopelvis_v2.html';
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
  }
  for (const el of $('view3d').querySelectorAll('.panel-tools, .layers, .probe-hint')) {
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('wheel', (e) => e.stopPropagation());
  }
}

function updateSweepBtn() {
  $('sweepPlay').textContent = sweepPlaying ? '❚❚' : '▶';
}

function applySweep(t: number) {
  const keys = preset.sweep;
  if (!keys.length) return;
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  }
  const f = b.t > a.t ? THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1) : 1;
  pose.slide = Math.round(THREE.MathUtils.lerp(a.slide, b.slide, f));
  pose.shift = Math.round(THREE.MathUtils.lerp(a.shift, b.shift, f));
  pose.rotate = Math.round(THREE.MathUtils.lerp(a.rotate, b.rotate, f));
  pose.tilt = Number(THREE.MathUtils.lerp(a.tilt, b.tilt, f).toFixed(1));
  pose.rock = Number(THREE.MathUtils.lerp(a.rock, b.rock, f).toFixed(1));
  pose.apply();
  syncSliders();
  let active = keys[0];
  for (const k of keys) if (t + 0.05 >= k.t) active = k;
  $('sweepNote').textContent = active.note;
  ($('sweepScrub') as HTMLInputElement).value = String(t);
  if (needleState.on) syncNeedle();
  dirtySim = true;
}

function syncSliders() {
  for (const s of SLIDERS) {
    const v = s.key === 'depthCm' || s.key === 'gain' ? (ui as any)[s.key] : (pose as any)[s.key];
    sliderEls[s.key].input.value = String(Math.round(v * 10) / 10);
    sliderEls[s.key].out.textContent = `${Math.round(v * 10) / 10}${s.unit}`;
  }
}

/* --------------------------------------------------- interactive 3D probe */
function initProbeDrag() {
  const view3d = $('view3d');
  const rc = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let dragAction: null | 'move' | 'rot' | 'rock' = null;
  let startXY: [number, number] = [0, 0];
  let startPose = { rotate: 0, tilt: 0, rock: 0, press: 10 };

  const setRay = (clientX: number, clientY: number) => {
    const r = view3d.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(ndc, camera);
  };

  const castSkin = (clientX: number, clientY: number) => {
    if (!skin) return null;
    setRay(clientX, clientY);
    const prevVis = skin.visible;
    skin.visible = true;
    const hits = rc.intersectObject(skin, false);
    skin.visible = prevVis;
    return hits.length ? hits[0] : null;
  };

  view3d.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('.panel-tools, .layers, .probe-hint')) return;
    setRay(e.clientX, e.clientY);
    const probeHits = probeHolder.visible ? rc.intersectObject(probeHolder, true) : [];
    const onProbe = probeHits.length > 0;
    let action: typeof dragAction = null;
    if (e.button === 0 && (onProbe || probeMode === 'probe')) {
      action = e.altKey ? 'rock' : e.shiftKey ? 'rot' : 'move';
    } else if ((e.button === 2 || e.button === 1) && (onProbe || probeMode === 'probe')) {
      action = 'rot';
    }
    if (!action) return;

    e.stopPropagation();
    e.preventDefault();
    dragAction = action;
    draggingProbe = true;
    sweepPlaying = false; updateSweepBtn();
    controls.enabled = false;
    view3d.classList.add('probe-dragging');
    applySkinDisplay();
    setProbeGlow(true);
    try { view3d.setPointerCapture(e.pointerId); } catch {}
    startXY = [e.clientX, e.clientY];
    startPose = { rotate: pose.rotate, tilt: pose.tilt, rock: pose.rock, press: pose.press };
    if (action === 'move') {
      const hit = castSkin(e.clientX, e.clientY);
      if (hit) {
        userMovedProbe = true;
        pose.placeOnSurface(hit.point, smoothSkinNormal(hit, rc.ray.direction), false);
        syncSliders(); dirtySim = true;
      }
    }
  }, { capture: true });

  view3d.addEventListener('pointermove', (e) => {
    if (dragAction) {
      e.stopPropagation();
      if (dragAction === 'move') {
        const hit = castSkin(e.clientX, e.clientY);
        if (hit) {
          pose.placeOnSurface(hit.point, smoothSkinNormal(hit, rc.ray.direction), true);
          syncSliders(); dirtySim = true;
        }
      } else if (dragAction === 'rot') {
        pose.rotate = Math.round(wrapDeg(startPose.rotate + (e.clientX - startXY[0]) * 0.65));
        pose.tilt = Number(THREE.MathUtils.clamp(startPose.tilt + (e.clientY - startXY[1]) * 0.35, -45, 45).toFixed(1));
        pose.apply(); syncSliders(); dirtySim = true;
      } else {
        pose.rock = Number(THREE.MathUtils.clamp(startPose.rock + (e.clientX - startXY[0]) * 0.35, -35, 35).toFixed(1));
        pose.press = THREE.MathUtils.clamp(Math.round(startPose.press + (e.clientY - startXY[1]) * 0.15), 0, 25);
        pose.apply(); syncSliders(); dirtySim = true;
      }
      return;
    }
    if ((e.target as HTMLElement).closest('.panel-tools, .layers')) {
      if (hoveringProbe) { hoveringProbe = false; view3d.classList.remove('probe-hover'); setProbeGlow(false); }
      return;
    }
    setRay(e.clientX, e.clientY);
    const over = probeHolder.visible && rc.intersectObject(probeHolder, true).length > 0;
    if (over !== hoveringProbe) {
      hoveringProbe = over;
      view3d.classList.toggle('probe-hover', over);
      setProbeGlow(over);
    }
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragAction) return;
    dragAction = null;
    draggingProbe = false;
    controls.enabled = true;
    view3d.classList.remove('probe-dragging');
    applySkinDisplay();
    setProbeGlow(hoveringProbe);
    try { view3d.releasePointerCapture(e.pointerId); } catch {}
    dirtySim = true;
    dirty3D = true;
  };
  view3d.addEventListener('pointerup', endDrag);
  view3d.addEventListener('pointercancel', endDrag);

  view3d.addEventListener('wheel', (e) => {
    if (!(hoveringProbe || probeMode === 'probe')) return;
    if ((e.target as HTMLElement).closest('.layers, .panel-tools')) return;
    e.preventDefault(); e.stopPropagation();
    sweepPlaying = false; updateSweepBtn();
    const step = Math.sign(e.deltaY);
    if (e.shiftKey) pose.tilt = Number(THREE.MathUtils.clamp(pose.tilt - step * 2, -45, 45).toFixed(1));
    else pose.rotate = Math.round(wrapDeg(pose.rotate + step * 5));
    pose.apply(); syncSliders(); dirtySim = true;
  }, { capture: true, passive: false });

  view3d.addEventListener('contextmenu', (e) => {
    if (hoveringProbe || probeMode === 'probe' || dragAction) e.preventDefault();
  });

  window.addEventListener('keydown', (e) => {
    const ae = document.activeElement as HTMLInputElement | null;
    if (ae && ae.tagName === 'INPUT' && ae.type === 'range') return;
    const k = e.key.toLowerCase();
    if (k === 'p') { setProbeMode(probeMode === 'orbit' ? 'probe' : 'orbit'); return; }
    let used = true;
    if (k === 'w' || e.key === 'ArrowUp') pose.slide = THREE.MathUtils.clamp(pose.slide + 3, -120, 120);
    else if (k === 's' || e.key === 'ArrowDown') pose.slide = THREE.MathUtils.clamp(pose.slide - 3, -120, 120);
    else if (k === 'd' || e.key === 'ArrowRight') pose.shift = THREE.MathUtils.clamp(pose.shift + 3, -120, 120);
    else if (k === 'a' || e.key === 'ArrowLeft') pose.shift = THREE.MathUtils.clamp(pose.shift - 3, -120, 120);
    else if (k === 'e') pose.rotate = wrapDeg(pose.rotate + 5);
    else if (k === 'q') pose.rotate = wrapDeg(pose.rotate - 5);
    else if (k === 'r') pose.tilt = THREE.MathUtils.clamp(pose.tilt + 2, -45, 45);
    else if (k === 'f') pose.tilt = THREE.MathUtils.clamp(pose.tilt - 2, -45, 45);
    else used = false;
    if (used) {
      e.preventDefault();
      sweepPlaying = false; updateSweepBtn();
      pose.apply(); syncSliders(); dirtySim = true;
    }
  });
}

function initSplitDrag() {
  const viewUS = $('viewUS');
  let down = false;
  const upd = (clientX: number) => {
    const r = viewUS.getBoundingClientRect();
    display.split = THREE.MathUtils.clamp((clientX - r.left) / r.width, 0.05, 0.95);
    dirtyUS = true;
  };
  viewUS.addEventListener('pointerdown', (e) => {
    if (display.mode !== MODES.SPLIT || (e.target as HTMLElement).closest('.panel-tools, .sweep-bar')) return;
    down = true;
    try { viewUS.setPointerCapture(e.pointerId); } catch {}
    upd(e.clientX);
  });
  viewUS.addEventListener('pointermove', (e) => { if (down) upd(e.clientX); });
  const stop = (e: PointerEvent) => { if (!down) return; down = false; try { viewUS.releasePointerCapture(e.pointerId); } catch {} };
  viewUS.addEventListener('pointerup', stop);
  viewUS.addEventListener('pointercancel', stop);
}

/* ------------------------------------------------------ needle & injectate */
function syncNeedle() {
  if (!sim || !frame) return;
  const c = sim.common;
  const on = needleState.on && !sweepPlaying && sweepT >= 0.96;
  const [eu, ev] = preset.needle.entry;
  const [tu, tv] = preset.needle.tip;
  const t = THREE.MathUtils.clamp(needleState.adv / 100, 0.1, 1);
  const bu = THREE.MathUtils.lerp(eu, tu, t);
  const bv = THREE.MathUtils.lerp(ev, tv, t);

  c.uNeedleOn.value = on ? 1 : 0;
  (c.uNeedleA.value as THREE.Vector2).set(eu, ev);
  (c.uNeedleB.value as THREE.Vector2).set(bu, bv);

  const sc = Math.cbrt(Math.max(0, needleState.injMl) / 20);
  const injOn = on && needleState.injMl > 0.1;
  c.uInjOn.value = injOn ? 1 : 0;
  (c.uInjC.value as THREE.Vector2).set(bu, bv);
  (c.uInjR.value as THREE.Vector2).set(preset.needle.injRadii[0] * sc, preset.needle.injRadii[1] * sc);

  if (on) {
    const pA = frame.origin.clone().addScaledVector(frame.lat, eu).addScaledVector(frame.depth, ev);
    const pB = frame.origin.clone().addScaledVector(frame.lat, bu).addScaledVector(frame.depth, bv);
    const dir = pB.clone().sub(pA);
    const len = Math.max(dir.length(), 1e-4);
    needleMesh.position.copy(pA).addScaledVector(dir, 0.5);
    needleMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    needleMesh.scale.set(1, len, 1);
    needleHub.scale.set(1, 1 / len, 1);
    needleHub.position.set(0, -0.5 - 0.006 / len, 0);
    needleMesh.visible = true;
    if (injOn) {
      const [ru, rv] = preset.needle.injRadii;
      const m = new THREE.Matrix4().makeBasis(frame.lat, frame.depth, frame.elev).setPosition(pB);
      m.multiply(new THREE.Matrix4().makeScale(ru * sc, rv * sc, Math.max(ru, rv) * 0.75 * sc));
      injMesh.matrixAutoUpdate = false;
      injMesh.matrix.copy(m);
      injMesh.matrixWorldNeedsUpdate = true;
      injMesh.visible = true;
    } else {
      injMesh.visible = false;
    }
  } else {
    needleMesh.visible = false;
    injMesh.visible = false;
  }
}

/* ------------------------------------------------------------------ camera */
function setCamera(_p: Preset) {
  camAuto = true;
  dirtySim = true;
}

function autoCamera(f: PlaneFrame) {
  const cp = (new URLSearchParams(location.search).get('cam') || '').split(',').map(Number);
  if (cp.length === 4 && cp.every(isFinite)) {
    const [ce, cd, cl, ct] = cp;
    const tgt = f.origin.clone().addScaledVector(f.depth, ct);
    const pos = tgt.clone().addScaledVector(f.elev, ce).addScaledVector(f.depth, cd).addScaledVector(f.lat, cl);
    camera.position.copy(pos);
    controls.target.copy(tgt);
    controls.update();
    dirty3D = true;
    return;
  }
  const tgt = f.origin.clone().addScaledVector(f.depth, 0.04);
  const pos = tgt.clone();
  if (Math.abs(f.elev.y) > 0.5) {
    // Transverse scan (PENG, I-FICB, PHPN, IMA): stay superior (+Y), exterior (-depth), and lateral (-X)
    const upElev = f.elev.y >= 0 ? f.elev : f.elev.clone().negate();
    const latSide = f.lat.x >= 0 ? f.lat.clone().negate() : f.lat;
    pos.addScaledVector(upElev, 0.38).addScaledVector(f.depth, -0.52).addScaledVector(latSide, 0.36);
  } else {
    // Longitudinal / parasagittal scan (S-FICB, IA Hip): face the scan plane from lateral (-X) & superior (+Y)
    const latNorm = f.elev.x <= 0 ? f.elev : f.elev.clone().negate();
    const cran = f.lat.y >= 0 ? f.lat : f.lat.clone().negate();
    pos.addScaledVector(latNorm, 0.42).addScaledVector(cran, 0.24).addScaledVector(f.depth, -0.52);
  }
  camera.position.copy(pos);
  controls.target.copy(tgt);
  controls.update();
  dirty3D = true;
}

function setProbe() {
  const spec: ProbeSpec = { ...PROBES[ui.kind], depth: ui.depthCm / 100 };
  spec.focus = Math.min(spec.depth * 0.68, PROBES[ui.kind].focus * 1.4);
  sim.probe = spec;
  probeHolder.remove(probeGroup);
  probeGroup = buildProbe(spec);
  probeHolder.add(probeGroup);
  setProbeGlow(hoveringProbe || draggingProbe);
  const r = display.planeRect();
  const W = 1024, H = Math.round(W * (r.vBot - r.vTop) / (r.uMax - r.uMin));
  rtPlane.dispose();
  rtPlane = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  planeMat.uniforms.tMap.value = rtPlane.texture;
  layoutUS();
  dirtySim = true;
}

function applyPreset(p: Preset) {
  preset = p;
  userMovedProbe = false;
  prevLabelState.clear();
  sweepPlaying = false; sweepT = 1; updateSweepBtn();
  document.querySelectorAll('#presets .chip').forEach((c) => c.classList.toggle('on', (c as HTMLElement).dataset.id === p.id));
  const b = p.pose(landmarks);
  pose.setBase(b.anchor, b.lat, b.beam, p.press);
  const qp = (new URLSearchParams(location.search).get('pose') || '').split(',').map(Number);
  if (qp.length === 6 && qp.every(isFinite)) {
    [pose.slide, pose.shift, pose.rotate, pose.tilt, pose.rock, pose.press] = qp;
    pose.apply();
  }
  ui.kind = p.probe; ui.depthCm = p.depth * 100; ui.gain = p.gain;
  display.gain = p.gain;
  seg($('probeKind'), [['convex', 'Curvilinear 2–5 MHz'], ['linear', 'Linear 6–13 MHz']], ui.kind, (v) => {
    ui.kind = v as 'convex' | 'linear'; ui.depthCm = ui.kind === 'linear' ? 4.5 : 6.5; syncSliders(); setProbe();
  });
  syncSliders();
  setProbe();
  setCamera(p);
  $('capTitle').textContent = p.name;
  $('caption').textContent = p.caption;
  ($('sweepScrub') as HTMLInputElement).value = '1';
  $('sweepNote').textContent = p.sweep[p.sweep.length - 1]?.note ?? '';
  phoneTracker?.resetPresetAnchor();
}

/* ---------------------------------------------------------------- layout */
function rectOf(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: window.innerHeight - r.bottom, w: r.width, h: r.height, top: r.top, left: r.left };
}
function layoutUS() {
  if (!display) return;
  const r = rectOf($('viewUS'));
  display.layout(r.w, r.h - 30);
  display.padTop += 30;
  const hud = $<HTMLCanvasElement>('hud');
  hud.width = Math.round(r.w * DPR); hud.height = Math.round(r.h * DPR);
}

/* --------------------------------------------------------- simulation run */
function planeFromBeam(p: ProbeSpec, s: number, r: number): [number, number] {
  if (p.kind === 'convex') { const th = (s - 0.5) * 2 * p.thetaMax; return [(p.radius + r) * Math.sin(th), (p.radius + r) * Math.cos(th) - p.radius]; }
  return [(s - 0.5) * p.width, r];
}

function runSim() {
  if (frozen) {
    dirtySim = false;
    dirtyUS = true;
    return;
  }
  if (skin) skin.visible = true;
  frame = pose.frame(skin, sim.planeExtents());
  applySkinDisplay();
  placeProbe(probeHolder, frame);
  if (camAuto) { autoCamera(frame); camAuto = false; }
  syncNeedle();
  scene.updateMatrixWorld(true);
  label.render(renderer, frame);
  boneLabel.render(renderer, frame);
  sim.run(renderer, frame);
  display.renderPlane(renderer, rtPlane);
  // 3D scan-plane quad
  const r = display.planeRect();
  const w = r.uMax - r.uMin, h = r.vBot - r.vTop;
  const c = frame.origin.clone().addScaledVector(frame.lat, (r.uMin + r.uMax) / 2).addScaledVector(frame.depth, (r.vTop + r.vBot) / 2);
  const m = new THREE.Matrix4().makeBasis(frame.lat, frame.depth.clone().negate(), frame.elev).setPosition(c);
  m.multiply(new THREE.Matrix4().makeScale(w, h, 1));
  planeMesh.matrix.copy(m); planeMesh.matrixWorldNeedsUpdate = true;
  // sector outline
  const pts: THREE.Vector3[] = [];
  const toW = (u: number, v: number) => frame!.origin.clone().addScaledVector(frame!.lat, u).addScaledVector(frame!.depth, v);
  const N = 48;
  for (let i = 0; i <= N; i++) { const [u, v] = planeFromBeam(sim.probe, i / N, 0); pts.push(toW(u, v)); }
  for (let i = N; i >= 0; i--) { const [u, v] = planeFromBeam(sim.probe, i / N, sim.probe.depth); pts.push(toW(u, v)); }
  outline.geometry.dispose();
  outline.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  if (showLabels) computeLabels();
  else labels = [];
  dirtySim = false; dirtyUS = true; dirty3D = true;
  window.__SP_STATE = { frame: { o: frame.origin.toArray(), l: frame.lat.toArray(), d: frame.depth.toArray(), e: frame.elev.toArray() }, labels };
}

function computeLabels() {
  renderer.readRenderTargetPixels(sim.rtLabel, 0, 0, LABEL_W, LABEL_H, infoBuf);
  const p = sim.probe;
  const idx = new Map(structs.map((s, i) => [s.id, i + 1]));
  const wantSet = new Set(preset.labels);
  const psoasK = idx.get('psoas') ?? -9, boneK = idx.get('hip_bone') ?? -9, femurK = idx.get('femur') ?? -9;
  type Acc = { su: number; sv: number; n: number; pts: number[] };
  const acc = new Map<string, Acc>();
  const bonePts: number[] = [];
  const seenBone = new Uint8Array(LABEL_W);
  const add = (key: string, u: number, v: number) => {
    let a = acc.get(key); if (!a) { a = { su: 0, sv: 0, n: 0, pts: [] }; acc.set(key, a); }
    a.su += u; a.sv += v; a.n++; a.pts.push(u, v);
  };
  for (let j = 1; j < LABEL_H; j++) {
    const r = (j + 0.5) / LABEL_H * p.depth;
    for (let i = 0; i < LABEL_W; i++) {
      const o = (j * LABEL_W + i) * 4;
      const id = Math.round(infoBuf[o]);
      if (!id) continue;
      const s = structs[id - 1];
      if (!s || s.category === 'skin') continue;
      const [u, v] = planeFromBeam(p, (i + 0.5) / LABEL_W, r);
      if ((id === boneK || id === femurK) && !seenBone[i]) { bonePts.push(u, v); seenBone[i] = 1; }
      if (id === psoasK && infoBuf[o + 1] > 0.55 && (preset.labels.includes('psoas_tendon') || userMovedProbe)) {
        add('psoas_tendon', u, v);
      }
      add(s.id, u, v);
    }
  }
  const nearest = (pts: number[], cu: number, cv: number) => {
    let best = -1, bd = 1e9;
    for (let k = 0; k < pts.length; k += 2) { const d = (pts[k] - cu) ** 2 + (pts[k + 1] - cv) ** 2; if (d < bd) { bd = d; best = k; } }
    return best < 0 ? null : [pts[best], pts[best + 1], Math.sqrt(bd)];
  };
  const catColor: Record<string, string> = {
    nerve: '#ffd84a', articular_nerve: '#4ce69e', artery: '#ff6a5c', vein: '#7aa2ff',
    muscle: '#ffb1a1', fascia: '#bfe7ff', bone: '#fff2d6', ligament: '#f1e6cc', capsule: '#f1e6cc', labrum: '#d3eef7',
  };
  const soft: Lab[] = [];
  for (const [key, a] of acc) {
    if (key === 'hip_bone' || key === 'femur') continue;    // bones are labelled by their landmarks
    const meta = structs[(idx.get(key) ?? 1) - 1];
    if (!meta) continue;
    if (meta.category === 'articular_nerve' && display.mode === MODES.SONO) continue; // Track A: never label invisible articular branches in SONO
    const inPreset = wantSet.has(key);
    const minN = inPreset ? 3 : 10;
    if (a.n < minN) continue;
    const q = nearest(a.pts, a.su / a.n, a.sv / a.n)!;
    const t = tissueFor(meta);
    const basePri = key === 'psoas_tendon' ? 9.5 : (t.priority ?? 1);
    const pri = basePri + (inPreset && !userMovedProbe ? 3.0 : (inPreset ? 1.0 : 0)) + Math.min(1.5, a.n / 120);
    soft.push({
      text: SHORT[key] ?? meta.name,
      ax: q[0], ay: q[1],
      color: key === 'psoas_tendon' ? '#f6f0e0' : (catColor[meta.category] ?? '#ffffff'),
      pri,
    });
  }
  const out = soft.sort((a, b) => b.pri - a.pri).slice(0, 11);

  // cortical bony landmarks projected onto the shallowest cortical contour
  const wideScan = userMovedProbe || sweepPlaying || sweepT < 0.98 || Math.hypot(pose.slide, pose.shift) > 20;
  if (frame && bonePts.length && (preset.boneLabels.length || wideScan)) {
    const aiisTrue = landmarks['Anterior inferior iliac spine']?.clone().add(new THREE.Vector3(0.0073, 0.0084, 0.0053));
    const LMS: [string, THREE.Vector3 | undefined][] = [
      ['AIIS', aiisTrue],
      ['IPE', landmarks['Iliopubic eminence']],
      ['ASIS', landmarks['Anterior superior iliac spine']],
      ['Greater troch.', new THREE.Vector3(-0.048, -0.012, -0.025)],
      ['Greater troch.', new THREE.Vector3(-0.035, -0.042, -0.037)],
      ['Ischial tub.', new THREE.Vector3(0.028, -0.045, -0.054)],
      ['Post. ilium', new THREE.Vector3(-0.014, 0.050, -0.036)],
      ['Post. acetabulum', new THREE.Vector3(-0.008, 0.006, -0.022)],
      ['Inf.-med. acetabulum', new THREE.Vector3(0.025, -0.018, 0.010)],
      ['Femoral head', new THREE.Vector3(0.007, 0.012, 0.020)],
      ['Femoral neck', new THREE.Vector3(-0.012, -0.024, 0.012)],
    ];
    const seenLm = new Set<string>();
    for (const [short, P] of LMS) {
      if (seenLm.has(short)) continue;
      if (!wideScan && !preset.boneLabels.includes(short)) continue;
      if (!P) continue;
      const d = P.clone().sub(frame.origin);
      if (Math.abs(d.dot(frame.elev)) > 0.018) continue;
      const q = nearest(bonePts, d.dot(frame.lat), d.dot(frame.depth));
      if (q && q[2] < 0.018) {
        seenLm.add(short);
        out.push({ text: short, ax: q[0], ay: q[1], color: '#fff2d6', pri: preset.boneLabels.includes(short) ? 14 : 11 });
      }
    }
  }
  for (const l of out) {
    const prev = prevLabelState.get(l.text);
    if (prev && Math.hypot(l.ax - prev.ax, l.ay - prev.ay) < 0.025) {
      l.ax = prev.ax * 0.42 + l.ax * 0.58;
      l.ay = prev.ay * 0.42 + l.ay * 0.58;
      prev.ax = l.ax;
      prev.ay = l.ay;
    } else {
      prevLabelState.set(l.text, { ax: l.ax, ay: l.ay, dirIdx: prev?.dirIdx ?? -1, dist: prev?.dist ?? 36 });
    }
  }
  if (prevLabelState.size > 48) {
    const keep = new Set(out.map((l) => l.text));
    for (const k of prevLabelState.keys()) if (!keep.has(k)) prevLabelState.delete(k);
  }
  labels = out.sort((a, b) => b.pri - a.pri);
}

/* ------------------------------------------------- calibration statistics */
(window as any).__spStats = () => {
  const env = new Uint16Array(NL * NS * 4);
  const fullInfo = new Float32Array(NL * NS * 4);
  renderer.readRenderTargetPixels(sim.rtEnv, 0, 0, NL, NS, env);
  renderer.readRenderTargetPixels(sim.rtScat, 0, 0, NL, NS, fullInfo, undefined, 1);
  const p = sim.probe, groups = new Map<string, number[]>();
  for (let j = 0; j < NS; j += 2) {
    const rcm = (j + 0.5) / NS * p.depth * 100;
    const tgc = Math.pow(10, (2 * p.freq * 0.62 * rcm) / 20);
    for (let i = 0; i < NL; i += 2) {
      const o = (j * NL + i) * 4;
      const e = THREE.DataUtils.fromHalfFloat(env[o]) * tgc;
      const db = 20 * Math.log10(Math.max(e, 1e-7)) + display.gain;
      const g = Math.pow(Math.min(1, Math.max(0, (db + display.dr) / display.dr)), 1.45);
      const id = Math.round(fullInfo[o]);
      const key = id === 0 ? 'fat(bg)' : structs[id - 1].category + (fullInfo[o + 1] > 0.55 ? '+tendon' : '');
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(g);
    }
  }
  const out: Record<string, string> = {};
  for (const [k, v] of groups) {
    v.sort((a, b) => a - b);
    const q = (f: number) => v[Math.min(v.length - 1, Math.floor(f * v.length))].toFixed(2);
    out[k] = `n=${v.length} mean=${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} p50=${q(0.5)} p95=${q(0.95)} p99=${q(0.99)}`;
  }
  return out;
};

/* ------------------------------------------------------------------- HUD */
function oriLabels(lat: THREE.Vector3): [string, string] {
  const ax = Math.abs(lat.x), ay = Math.abs(lat.y), az = Math.abs(lat.z);
  if (ay >= ax && ay >= az) return lat.y > 0 ? ['CAUDAL', 'CRANIAL'] : ['CRANIAL', 'CAUDAL'];
  if (az >= ax && az >= ay) return lat.z > 0 ? ['POSTERIOR', 'ANTERIOR'] : ['ANTERIOR', 'POSTERIOR'];
  return lat.x > 0 ? ['LATERAL', 'MEDIAL'] : ['MEDIAL', 'LATERAL'];
}

function drawHUD() {
  const hud = $<HTMLCanvasElement>('hud');
  const g = hud.getContext('2d')!;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const W = hud.width / DPR, H = hud.height / DPR;
  g.clearRect(0, 0, W, H);
  const p = sim.probe;
  g.font = '600 11px Inter, system-ui, sans-serif';
  g.fillStyle = '#9fb0c0';
  g.textBaseline = 'middle';
  const name = p.kind === 'convex' ? 'C5-2' : 'L12-5';
  g.fillText(`${name} · ${p.freq.toFixed(1)} MHz · D ${(p.depth * 100).toFixed(1)} cm · G ${display.gain} dB · DR ${display.dr}`, 12, 44);
  if (frozen) {
    g.fillStyle = '#49b6ff';
    g.fillRect(W - 88, 34, 76, 19);
    g.fillStyle = '#07131e';
    g.font = '700 11px Inter, system-ui, sans-serif';
    g.fillText('❄ FROZEN', W - 82, 44);
    g.font = '600 11px Inter, system-ui, sans-serif';
  }
  // depth scale (along the central beam)
  const r = display.planeRect();
  const right = display.planeToCss(r.uMax, 0, W).x + 8;
  g.strokeStyle = '#7d8a96'; g.fillStyle = '#9fb0c0'; g.lineWidth = 1;
  g.beginPath();
  const y0 = display.planeToCss(0, 0, W).y, y1 = display.planeToCss(0, p.depth, W).y;
  g.moveTo(right, y0); g.lineTo(right, y1);
  for (let mm = 0; mm <= p.depth * 1000 + 0.1; mm += 5) {
    const y = display.planeToCss(0, mm / 1000, W).y;
    const big = mm % 10 === 0;
    g.moveTo(right, y); g.lineTo(right + (big ? 7 : 4), y);
    if (big) g.fillText(`${mm / 10}`, right + 10, y);
  }
  g.stroke();
  // focus marker
  const fy = display.planeToCss(0, p.focus, W).y;
  g.fillStyle = '#ff8a3d';
  g.beginPath(); g.moveTo(right - 2, fy); g.lineTo(right - 9, fy - 5); g.lineTo(right - 9, fy + 5); g.fill();
  // orientation derived from current transducer lateral vector
  const [leftLab, rightLab] = frame ? oriLabels(frame.lat) : ['LATERAL', 'MEDIAL'];
  const tl = display.planeToCss(r.uMin, r.vTop, W);
  g.fillStyle = '#ff8a3d';
  g.beginPath(); g.arc(tl.x + 6, y0 - 8, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#9fb0c0';
  g.fillText(leftLab, tl.x + 14, y0 - 8);
  const tr = display.planeToCss(r.uMax, r.vTop, W);
  g.textAlign = 'right'; g.fillText(rightLab, tr.x, y0 - 8); g.textAlign = 'left';

  if (showLabels && labels.length) drawLabels(g, W, H);
}

function drawLabels(g: CanvasRenderingContext2D, W: number, H: number) {
  g.font = '600 12px Inter, system-ui, sans-serif';
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  const anchors = labels.map((l) => display.planeToCss(l.ax, l.ay, W));
  const hit = (b: { x: number; y: number; w: number; h: number }) =>
    b.x < 4 || b.y < 58 || b.x + b.w > W - 30 || b.y + b.h > H - 48 ||
    boxes.some((o) => !(b.x + b.w + 3 < o.x || o.x + o.w + 3 < b.x || b.y + b.h + 2 < o.y || o.y + o.h + 2 < b.y)) ||
    anchors.some((a) => a.x > b.x - 3 && a.x < b.x + b.w + 3 && a.y > b.y - 3 && a.y < b.y + b.h + 3);
  const dirs = [[1, -1], [-1, -1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [0, 1]];
  labels.forEach((l, i) => {
    const a = anchors[i];
    const tw = g.measureText(l.text).width + 10, th = 18;
    const makeBox = (di: number, dist: number) => {
      const [dx, dy] = dirs[di];
      const cx = a.x + dx * dist, cy = a.y + dy * dist * 0.7;
      return { x: dx > 0 ? cx : dx < 0 ? cx - tw : cx - tw / 2, y: cy - th / 2, w: tw, h: th };
    };
    const st = prevLabelState.get(l.text);
    let placed: { x: number; y: number; w: number; h: number } | null = null;
    if (st && st.dirIdx >= 0 && st.dirIdx < dirs.length) {
      const bPrev = makeBox(st.dirIdx, st.dist);
      if (!hit(bPrev)) placed = bPrev;
    }
    if (!placed) {
      for (const dist of [22, 36, 54, 76, 100]) {
        for (let di = 0; di < dirs.length; di++) {
          const b = makeBox(di, dist);
          if (!hit(b)) {
            placed = b;
            if (st) { st.dirIdx = di; st.dist = dist; }
            break;
          }
        }
        if (placed) break;
      }
    }
    if (!placed) return;
    boxes.push(placed);
    const ex = Math.max(placed.x, Math.min(a.x, placed.x + placed.w)), ey = Math.max(placed.y, Math.min(a.y, placed.y + placed.h));
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(ex, ey); g.stroke();
    g.fillStyle = l.color; g.beginPath(); g.arc(a.x, a.y, 2.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(10,13,17,0.72)';
    g.beginPath(); g.roundRect(placed.x, placed.y, placed.w, placed.h, 4); g.fill();
    g.fillStyle = l.color; g.textBaseline = 'middle';
    g.fillText(l.text, placed.x + 5, placed.y + th / 2 + 0.5);
  });
}

/* ------------------------------------------------------------------ loop */
function updateClip() {
  if (!frame || !cutOn) { clipPlane.set(new THREE.Vector3(0, 1, 0), 1e3); return; }
  const s = Math.sign(camera.position.clone().sub(frame.origin).dot(frame.elev)) || 1;
  const n = frame.elev.clone().multiplyScalar(-s);
  clipPlane.setFromNormalAndCoplanarPoint(n, frame.origin.clone().addScaledVector(n, -0.0004));
}

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  if (sweepPlaying) {
    sweepT = Math.min(1, sweepT + dt * 0.18);
    applySweep(sweepT);
    if (sweepT >= 1) { sweepPlaying = false; updateSweepBtn(); syncNeedle(); dirtySim = true; }
  }
  controls.update();
  const t0 = performance.now();
  if (dirtySim) { runSim(); (window as any).__SP_T_SIM = performance.now() - t0; }
  if (!dirty3D && !dirtyUS) return;
  const t1 = performance.now();
  const full = { w: window.innerWidth, h: window.innerHeight };
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, full.w, full.h);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  // 3D
  const r3 = rectOf($('view3d'));
  updateClip();
  camera.aspect = r3.w / r3.h; camera.updateProjectionMatrix();
  key.target.position.copy(controls.target);
  renderer.setViewport(r3.x, r3.y, r3.w, r3.h);
  renderer.setScissor(r3.x, r3.y, r3.w, r3.h);
  renderer.setScissorTest(true);
  renderer.render(scene, camera);
  // US
  const ru = rectOf($('viewUS'));
  renderer.setViewport(ru.x, ru.y, ru.w, ru.h);
  renderer.setScissor(ru.x, ru.y, ru.w, ru.h);
  display.render(renderer, null, ru.w, ru.h, DPR);
  renderer.setScissorTest(false);
  drawHUD();
  dirty3D = dirtyUS = false;
  (window as any).__SP_T_FRAME = performance.now() - t1;
  (window as any).__SP_FRAMES = ((window as any).__SP_FRAMES ?? 0) + 1;
}

boot().catch((e) => { console.error(e); loadMsg('Failed to load: ' + (e?.message ?? e)); });
