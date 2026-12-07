import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PlaneFrame } from './labelmap';
import type { ProbeSpec } from './usSim';

export interface SweepStep {
  t: number; // 0..1
  slide: number; shift: number; rotate: number; tilt: number; rock: number;
  note: string;
}

export interface NeedleSpec {
  entry: [number, number];    // plane (u, v) metres
  tip: [number, number];      // plane (u, v) metres
  injRadii: [number, number]; // bolus semi-axes (ru, rv) metres at 20 mL
}

export interface Preset {
  id: string;
  name: string;
  short: string;
  probe: 'convex' | 'linear';
  depth: number;               // m
  gain: number;
  press: number;               // mm
  // pose from landmarks (three.js coords, metres)
  pose: (lm: Record<string, THREE.Vector3>) => { anchor: THREE.Vector3; lat: THREE.Vector3; beam: THREE.Vector3 };
  caption: string;
  labels: string[];            // structure ids to label (priority order)
  boneLabels: string[];        // bony landmark short names allowed for this preset
  camera: { pos: [number, number, number]; target: [number, number, number] };
  ready: boolean;
  sweep: SweepStep[];
  needle: NeedleSpec;
}

// True anatomical AIIS anterior ridge peak relative to the Z-Anatomy AIIS pin
const aiisPeak = (lm: Record<string, THREE.Vector3>) =>
  lm['Anterior inferior iliac spine'].clone().add(new THREE.Vector3(0.0073, 0.0084, 0.0053));

export const PRESETS: Preset[] = [
  {
    id: 'peng', name: 'PENG block', short: 'PENG', probe: 'convex', depth: 0.065, gain: -15, press: 12, ready: true,
    pose: (lm) => {
      const aiis = aiisPeak(lm), ipe = lm['Iliopubic eminence'];
      const lat = ipe.clone().sub(aiis).normalize();            // lateral (AIIS) -> medial (IPE)
      const beam = new THREE.Vector3(0, -0.08, -1).normalize(); // posterior, slight caudal tilt
      beam.sub(lat.clone().multiplyScalar(beam.dot(lat))).normalize();
      const anchor = aiis.clone().lerp(ipe, 0.5);
      return { anchor, lat, beam };
    },
    caption: 'Transverse-oblique view along the superior pubic ramus. Bright cortical line runs from the AIIS (lateral) to the iliopubic eminence (medial). The psoas tendon lies directly on the bone in the groove between them, deep to the iliopsoas. Femoral vessels and nerve sit medially and superficially. Target: deep to psoas tendon on the ramus periosteum.',
    labels: ['fa', 'fv', 'fn', 'iliacus', 'psoas', 'psoas_tendon', 'pectineus', 'sartorius', 'rectus_fem', 'fascia_iliaca', 'fascia_lata', 'hip_bone'],
    boneLabels: ['AIIS', 'IPE'],
    camera: { pos: [-0.16, 0.12, 0.42], target: [-0.005, 0.015, 0.03] },
    sweep: [
      { t: 0.0, slide: 12, shift: -18, rotate: -22, tilt: 0, rock: 0, note: '1. Start transverse over the lateral AIIS (bright hyperechoic bump below sartorius).' },
      { t: 0.35, slide: 6, shift: -6, rotate: -10, tilt: 0, rock: 0, note: '2. Align oblique-transverse between AIIS (lateral) and iliopubic eminence (medial).' },
      { t: 0.7, slide: 0, shift: 0, rotate: 0, tilt: 0, rock: 0, note: '3. Identify the hyperechoic psoas tendon on the ramus beneath iliopsoas, medial to AIIS.' },
      { t: 1.0, slide: -2, shift: 2, rotate: 2, tilt: -4, rock: 0, note: '4. Fine tilt keeps femoral nerve & artery safely medial/superficial while exposing the bony target.' },
    ],
    needle: { entry: [-0.036, 0.020], tip: [-0.002, 0.048], injRadii: [0.011, 0.0038] },
  },
  {
    id: 'ificb', name: 'Infra-inguinal fascia iliaca', short: 'I-FICB', probe: 'linear', depth: 0.045, gain: -8, press: 8, ready: true,
    pose: () => ({
      anchor: new THREE.Vector3(0.008, -0.008, 0.025),
      lat: new THREE.Vector3(1, 0, 0),
      beam: new THREE.Vector3(0, 0, -1),
    }),
    caption: 'Transverse inguinal crease view with linear transducer. Two fascial planes (fascia lata superficially, fascia iliaca deeper) overlie the wedge-shaped iliacus laterally and femoral nerve/vessels medially. Target: lateral to the femoral nerve, immediately deep to fascia iliaca.',
    labels: ['fa', 'fv', 'fn', 'iliacus', 'psoas', 'psoas_tendon', 'sartorius', 'pectineus', 'fascia_iliaca', 'fascia_lata'],
    boneLabels: [],
    camera: { pos: [-0.14, 0.08, 0.42], target: [0.0, -0.005, 0.03] },
    sweep: [
      { t: 0.0, slide: 0, shift: 16, rotate: 0, tilt: 0, rock: 0, note: '1. Locate pulsatile femoral artery and compressible femoral vein medially.' },
      { t: 0.5, slide: 0, shift: 6, rotate: 0, tilt: 0, rock: 0, note: '2. Slide laterally across the femoral nerve sitting under fascia iliaca.' },
      { t: 1.0, slide: 0, shift: 0, rotate: 0, tilt: 0, rock: 0, note: '3. Center lateral to femoral nerve over iliacus; deposit spread beneath fascia iliaca.' },
    ],
    needle: { entry: [-0.018, 0.012], tip: [-0.001, 0.028], injRadii: [0.009, 0.003] },
  },
  {
    id: 'sficb', name: 'Supra-inguinal fascia iliaca', short: 'S-FICB', probe: 'linear', depth: 0.055, gain: -8, press: 6, ready: true,
    pose: (lm) => {
      const asis = lm['Anterior superior iliac spine'];
      const anchor = asis.clone().add(new THREE.Vector3(0.012, -0.022, -0.015));
      const lat = new THREE.Vector3(0.18, 0.98, 0.0).normalize(); // caudal (left) -> cranial (right)
      const beam = new THREE.Vector3(-0.25, 0.0, -0.97).normalize();
      beam.sub(lat.clone().multiplyScalar(beam.dot(lat))).normalize();
      return { anchor, lat, beam };
    },
    caption: 'Parasagittal-oblique view just medial to the ASIS showing the classic "bowtie sign": sartorius caudally (left) meeting internal oblique cranially (right) over iliacus. Fascia iliaca separates them from iliacus; the deep circumflex iliac artery (DCIA) courses superficial to fascia iliaca.',
    labels: ['sartorius', 'int_oblique', 'ext_oblique', 'iliacus', 'fascia_iliaca', 'fascia_lata', 'inguinal_lig', 'dcia', 'hip_bone'],
    boneLabels: ['ASIS'],
    camera: { pos: [-0.16, 0.16, 0.42], target: [-0.01, 0.04, 0.04] },
    sweep: [
      { t: 0.0, slide: 0, shift: -16, rotate: 20, tilt: 0, rock: 0, note: '1. Start near the ASIS shadow with the probe oriented along the thigh.' },
      { t: 0.4, slide: 12, shift: -4, rotate: 6, tilt: 0, rock: 0, note: '2. Slide medially into the iliac fossa until iliacus is framed under the bowtie.' },
      { t: 0.8, slide: 0, shift: 0, rotate: 0, tilt: 0, rock: 0, note: '3. Classic bowtie sign: sartorius caudally, internal oblique cranially over fascia iliaca.' },
      { t: 1.0, slide: 0, shift: 2, rotate: 0, tilt: 3, rock: 0, note: '4. Confirm DCIA superficial to fascia iliaca; target deep to fascia iliaca above the iliacus.' },
    ],
    needle: { entry: [-0.018, 0.014], tip: [0.005, 0.032], injRadii: [0.010, 0.003] },
  },
  {
    id: 'iahj', name: 'Intra-articular hip', short: 'IA Hip', probe: 'convex', depth: 0.080, gain: -14, press: 12, ready: true,
    pose: (lm) => {
      const fh = lm['Head of femur'], fnk = lm['Neck of femur'];
      const lat = fh.clone().sub(fnk).normalize(); // caudal-lateral neck (left) -> cranial-medial head (right)
      const beam = new THREE.Vector3(0.1, 0, -1).normalize();
      beam.sub(lat.clone().multiplyScalar(beam.dot(lat))).normalize();
      const anchor = fh.clone().lerp(fnk, 0.5);
      return { anchor, lat, beam };
    },
    caption: 'Anterior longitudinal parasagittal-oblique view along the femoral neck axis. Rounded echogenic femoral head and sloped neck meet beneath the labrum and anterior joint capsule. Target: anterior synovial recess at the head–neck junction.',
    labels: ['femur', 'hip_bone', 'labrum', 'capsule', 'iliacus', 'psoas', 'psoas_tendon', 'sartorius', 'rectus_fem', 'fascia_iliaca'],
    boneLabels: ['Femoral head', 'Femoral neck'],
    camera: { pos: [-0.15, 0.08, 0.44], target: [0.0, -0.01, 0.03] },
    sweep: [
      { t: 0.0, slide: 0, shift: 0, rotate: -45, tilt: 0, rock: 0, note: '1. Locate the bright round femoral head on transverse scan.' },
      { t: 0.5, slide: 0, shift: 0, rotate: -18, tilt: 0, rock: 0, note: '2. Rotate obliquely until aligned with the long axis of the femoral neck.' },
      { t: 1.0, slide: 0, shift: 0, rotate: 0, tilt: 0, rock: 0, note: '3. Visualize acetabular rim, hyperechoic labrum, and anterior capsule recess at the head-neck junction.' },
    ],
    needle: { entry: [-0.042, 0.020], tip: [-0.008, 0.052], injRadii: [0.008, 0.0035] },
  },
  {
    id: 'phpn', name: 'Posterior hip neurolysis', short: 'PHPN', probe: 'convex', depth: 0.100, gain: -12, press: 18, ready: true,
    pose: () => {
      const anchor = new THREE.Vector3(-0.010, -0.042, -0.025);
      const lat = new THREE.Vector3(0.96, -0.25, 0.1).normalize(); // GT (left) -> ischial tuberosity (right)
      const beam = new THREE.Vector3(-0.15, 0, 0.99).normalize();   // posterior -> anterior
      beam.sub(lat.clone().multiplyScalar(beam.dot(lat))).normalize();
      return { anchor, lat, beam };
    },
    caption: 'Posterior subgluteal transverse view between the greater trochanter (lateral) and ischial tuberosity (medial). Beneath gluteus maximus, the honeycomb sciatic nerve crosses quadratus femoris; deeper lies the posterior capsule and obturator externus.',
    labels: ['glut_max', 'qf', 'sciatic', 'femur', 'hip_bone', 'capsule', 'obt_ext'],
    boneLabels: ['Greater troch.', 'Ischial tub.'],
    camera: { pos: [-0.18, 0.08, -0.46], target: [0.0, -0.03, -0.03] },
    sweep: [
      { t: 0.0, slide: 18, shift: -14, rotate: 0, tilt: 0, rock: 0, note: '1. Start cranially over gluteus maximus to find the greater trochanter & ischial spine level.' },
      { t: 0.5, slide: 6, shift: -6, rotate: 0, tilt: 0, rock: 0, note: '2. Scan caudally between greater trochanter (lateral) and ischial tuberosity (medial).' },
      { t: 1.0, slide: 0, shift: 0, rotate: 0, tilt: 0, rock: 0, note: '3. Identify sciatic nerve superficial to quadratus femoris; target deep to QF along posterior capsule.' },
    ],
    needle: { entry: [-0.042, 0.028], tip: [-0.005, 0.078], injRadii: [0.009, 0.004] },
  },
  {
    id: 'ima', name: 'Inferomedial acetabulum', short: 'IMA', probe: 'convex', depth: 0.080, gain: -14, press: 8, ready: true,
    pose: () => {
      const anchor = new THREE.Vector3(0.008, -0.024, 0.005);
      const lat = new THREE.Vector3(0.92, -0.25, -0.28).normalize();
      const beam = new THREE.Vector3(0.10, -0.05, -0.99).normalize();
      beam.sub(lat.clone().multiplyScalar(beam.dot(lat))).normalize();
      return { anchor, lat, beam };
    },
    caption: 'Anteromedial sub-pectineal oblique view targeting articular branches from the obturator and accessory obturator nerves. Deep to pectineus and obturator externus lies the inferomedial acetabulum/pubic ramus groove.',
    labels: ['pectineus', 'obt_ext', 'fa', 'fv', 'fn', 'capsule', 'labrum', 'femur', 'hip_bone', 'iliacus', 'psoas'],
    boneLabels: ['Femoral neck'],
    camera: { pos: [0.16, 0.08, 0.42], target: [0.01, -0.02, 0.02] },
    sweep: [
      { t: 0.0, slide: 14, shift: -10, rotate: 0, tilt: 0, rock: 0, note: '1. Identify femoral artery and vein superficially over the pectineus.' },
      { t: 0.5, slide: 6, shift: 0, rotate: 0, tilt: 4, rock: 0, note: '2. Slide inferomedially along pectineus towards the obturator groove and acetabular notch.' },
      { t: 1.0, slide: 0, shift: 0, rotate: 0, tilt: 0, rock: 0, note: '3. Visualize inferomedial acetabular bone contour deep to pectineus & obturator externus.' },
    ],
    needle: { entry: [-0.036, 0.016], tip: [-0.006, 0.045], injRadii: [0.008, 0.0035] },
  },
];

/** Barycentrically interpolated outward skin normal at a Raycaster intersection. */
export function smoothSkinNormal(hit: THREE.Intersection, rayDir: THREE.Vector3): THREE.Vector3 {
  const mesh = hit.object as THREE.Mesh;
  const geom = mesh.geometry;
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  let out = new THREE.Vector3();
  if (hit.face && norm && pos) {
    const { a, b, c } = hit.face;
    const va = new THREE.Vector3().fromBufferAttribute(pos, a);
    const vb = new THREE.Vector3().fromBufferAttribute(pos, b);
    const vc = new THREE.Vector3().fromBufferAttribute(pos, c);
    const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    const lp = hit.point.clone().applyMatrix4(inv);
    const bary = new THREE.Vector3();
    THREE.Triangle.getBarycoord(lp, va, vb, vc, bary);
    const na = new THREE.Vector3().fromBufferAttribute(norm, a);
    const nb = new THREE.Vector3().fromBufferAttribute(norm, b);
    const nc = new THREE.Vector3().fromBufferAttribute(norm, c);
    out.addScaledVector(na, bary.x).addScaledVector(nb, bary.y).addScaledVector(nc, bary.z);
    const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    out.applyMatrix3(nm).normalize();
  } else if (hit.face) {
    const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    out.copy(hit.face.normal).applyMatrix3(nm).normalize();
  } else {
    out.copy(rayDir).negate();
  }
  if (out.lengthSq() < 1e-6) out.copy(rayDir).negate();
  if (out.dot(rayDir) > 0) out.negate();
  return out;
}

/** Probe pose: surface-hugging local basis + free sliding, tilting, rocking, and rotating. */
export class ProbePose {
  anchor = new THREE.Vector3();
  lat = new THREE.Vector3(1, 0, 0);
  beam = new THREE.Vector3(0, 0, -1);
  private base = {
    anchor: new THREE.Vector3(),
    surfacePoint: new THREE.Vector3(),
    lat: new THREE.Vector3(1, 0, 0),
    beam: new THREE.Vector3(0, 0, -1),
    hasSurface: false,
  };
  slide = 0; shift = 0; rotate = 0; tilt = 0; rock = 0;   // mm, mm, deg, deg, deg
  press = 10;                                              // mm of subcutaneous compression under the probe

  setBase(anchor: THREE.Vector3, lat: THREE.Vector3, beam: THREE.Vector3, press = 10) {
    this.base.anchor.copy(anchor);
    this.base.beam.copy(beam).normalize();
    this.base.lat.copy(lat).addScaledVector(this.base.beam, -lat.dot(this.base.beam)).normalize();
    this.base.hasSurface = false;
    this.slide = this.shift = this.rotate = this.tilt = this.rock = 0;
    this.press = press;
    this.apply();
  }

  /** Place and orient the probe directly onto any clicked/dragged skin surface point. */
  placeOnSurface(point: THREE.Vector3, outwardNormal: THREE.Vector3, smooth = false) {
    const oldBeam = this.base.beam.clone().normalize();
    let newBeam = outwardNormal.clone().negate().normalize();
    if (smooth && this.base.hasSurface) {
      newBeam = oldBeam.clone().lerp(newBeam, 0.45).normalize();
    }
    const q = new THREE.Quaternion().setFromUnitVectors(oldBeam, newBeam);
    const newLat = this.base.lat.clone().applyQuaternion(q);
    newLat.addScaledVector(newBeam, -newLat.dot(newBeam));
    if (newLat.lengthSq() < 1e-6) {
      newLat.set(1, 0, 0).addScaledVector(newBeam, -newBeam.x);
    }
    newLat.normalize();
    this.base.beam.copy(newBeam);
    this.base.lat.copy(newLat);
    this.base.surfacePoint.copy(point);
    this.base.anchor.copy(point).addScaledVector(newBeam, 0.04);
    this.base.hasSurface = true;
    this.slide = 0;
    this.shift = 0;
    this.apply();
  }

  /** Snap base lateral axis to the anatomical horizontal plane and set rotation (deg). */
  setAnatomicalAngle(deg: number) {
    const b = this.base.beam.clone().normalize();
    const ref = new THREE.Vector3().crossVectors(b, new THREE.Vector3(0, 1, 0));
    if (ref.lengthSq() < 1e-4) ref.set(1, 0, 0);
    ref.addScaledVector(b, -ref.dot(b)).normalize();
    this.base.lat.copy(ref);
    this.rotate = deg;
    this.apply();
  }

  /** Orient probe on any Anterior/Lateral/Posterior right-hip surface so angleDeg=0 keeps Lateral (-X) on left and Medial (+X) on right. */
  setBodySurfacePose(
    point: THREE.Vector3,
    outwardNormal: THREE.Vector3,
    angleDeg: number,
    tiltDeg: number,
    rockDeg: number,
    pressMm?: number,
    smooth = true
  ) {
    const oldBeam = this.base.beam.clone().normalize();
    let newBeam = outwardNormal.clone().negate().normalize();
    if (smooth && this.base.hasSurface) {
      newBeam = oldBeam.clone().lerp(newBeam, 0.45).normalize();
    }
    const horiz = new THREE.Vector3().crossVectors(newBeam, new THREE.Vector3(0, 1, 0));
    if (horiz.lengthSq() < 1e-4) horiz.set(1, 0, 0);
    horiz.normalize();
    // Posterior hip (PHPN): keep Greater Trochanter (-X, left) -> Ischial Tuberosity (+X, right)
    if (newBeam.z > 0.25 && horiz.x < 0) horiz.negate();
    this.base.beam.copy(newBeam);
    this.base.lat.copy(horiz);
    if (smooth && this.base.hasSurface && this.base.surfacePoint.distanceTo(point) < 0.06) {
      this.base.surfacePoint.lerp(point, 0.5);
    } else {
      this.base.surfacePoint.copy(point);
    }
    this.base.anchor.copy(this.base.surfacePoint).addScaledVector(newBeam, 0.04);
    this.base.hasSurface = true;
    this.slide = 0;
    this.shift = 0;
    this.rotate = angleDeg;
    this.tilt = tiltDeg;
    this.rock = rockDeg;
    if (pressMm !== undefined) this.press = pressMm;
    this.apply();
  }

  private applyAngles(baseLat: THREE.Vector3, baseBeam: THREE.Vector3) {
    const L = baseLat.clone().normalize();
    const D = baseBeam.clone().normalize();
    const qRot = new THREE.Quaternion().setFromAxisAngle(D, THREE.MathUtils.degToRad(this.rotate));
    L.applyQuaternion(qRot);
    const E = new THREE.Vector3().crossVectors(L, D).normalize();
    const qTilt = new THREE.Quaternion().setFromAxisAngle(L, THREE.MathUtils.degToRad(this.tilt));   // fan (cranio-caudal)
    D.applyQuaternion(qTilt); E.applyQuaternion(qTilt);
    const qRock = new THREE.Quaternion().setFromAxisAngle(E, THREE.MathUtils.degToRad(this.rock));    // heel-toe in plane
    D.applyQuaternion(qRock); L.applyQuaternion(qRock);
    return {
      lat: L.normalize(),
      depth: D.normalize(),
      elev: new THREE.Vector3().crossVectors(L, D).normalize(),
    };
  }

  apply() {
    const { anchor, surfacePoint, hasSurface, lat, beam } = this.base;
    const baseElev = new THREE.Vector3().crossVectors(lat, beam).normalize();
    const ang = this.applyAngles(lat, beam);
    this.lat.copy(ang.lat);
    this.beam.copy(ang.depth);
    const ref = hasSurface ? surfacePoint : anchor;
    this.anchor.copy(ref).addScaledVector(baseElev, this.slide / 1000).addScaledVector(lat, this.shift / 1000);
  }

  frame(skin: THREE.Object3D | null, ext: { uMin: number; uMax: number; vMin: number; vMax: number }): PlaneFrame {
    const baseElev = new THREE.Vector3().crossVectors(this.base.lat, this.base.beam).normalize();
    let ang = this.applyAngles(this.base.lat, this.base.beam);

    if (this.slide === 0 && this.shift === 0 && this.base.hasSurface) {
      const origin = this.base.surfacePoint.clone().addScaledVector(ang.depth, this.press / 1000);
      this.lat.copy(ang.lat);
      this.beam.copy(ang.depth);
      return { origin, lat: ang.lat, depth: ang.depth, elev: ang.elev, ...ext };
    }

    const refPt = this.base.hasSurface ? this.base.surfacePoint : this.base.anchor;
    const p = refPt.clone().addScaledVector(baseElev, this.slide / 1000).addScaledVector(this.base.lat, this.shift / 1000);
    let hit: THREE.Intersection | null = null;
    let usedDir = this.base.beam.clone().normalize();

    if (skin) {
      const rc = new THREE.Raycaster(p.clone().addScaledVector(usedDir, -0.35), usedDir, 0, 0.7);
      const hits = rc.intersectObject(skin, true);
      if (hits.length) {
        hit = hits[0];
      } else {
        // Curved flank/gluteal fallback: cast radially inward toward the trunk axis
        const outXZ = new THREE.Vector3(p.x - (-0.01), 0, p.z);
        if (outXZ.lengthSq() > 1e-6) {
          outXZ.normalize();
          const inDir = outXZ.clone().negate();
          const rc2 = new THREE.Raycaster(p.clone().addScaledVector(outXZ, 0.25), inDir, 0, 0.5);
          const hits2 = rc2.intersectObject(skin, true);
          if (hits2.length) { hit = hits2[0]; usedDir = inDir; }
        }
      }
    }

    let origin: THREE.Vector3;
    if (hit) {
      if (!this.base.hasSurface && this.slide === 0 && this.shift === 0) {
        this.base.surfacePoint.copy(hit.point);
        this.base.hasSurface = true;
      }
      const dist = Math.hypot(this.slide, this.shift);
      if (dist > 15) {
        const nOut = smoothSkinNormal(hit, usedDir);
        const surfBeam = nOut.clone().negate();
        const t = THREE.MathUtils.clamp((dist - 15) / 30, 0, 1);
        const blend = t * t * (3 - 2 * t);
        const adaptedBeam = this.base.beam.clone().lerp(surfBeam, blend).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(this.base.beam, adaptedBeam);
        const adaptedLat = this.base.lat.clone().applyQuaternion(q);
        adaptedLat.addScaledVector(adaptedBeam, -adaptedLat.dot(adaptedBeam)).normalize();
        ang = this.applyAngles(adaptedLat, adaptedBeam);
      }
      origin = hit.point.clone().addScaledVector(ang.depth, this.press / 1000);
    } else {
      origin = p.clone().addScaledVector(ang.depth, this.base.hasSurface ? this.press / 1000 : -0.035);
    }
    this.lat.copy(ang.lat);
    this.beam.copy(ang.depth);
    return { origin, lat: ang.lat, depth: ang.depth, elev: ang.elev, ...ext };
  }
}

/** Sleek transducer model (convex C5-2 or linear L12-5) with orientation marker & interactive rings. */
export function buildProbe(spec: ProbeSpec): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: '#e9ecef', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const grip = new THREE.MeshPhysicalMaterial({ color: '#9aa3ad', roughness: 0.55 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#2b3036', roughness: 0.4, clearcoat: 1 });
  const marker = new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#ff5a00', emissiveIntensity: 0.6 });
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#ff8a3d', emissive: '#ff6a1a', emissiveIntensity: 0.25, transparent: true, opacity: 0.38, roughness: 0.3,
  });
  const contactMat = new THREE.MeshBasicMaterial({
    color: '#ff8a3d', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false,
  });

  const W = spec.kind === 'convex' ? 0.052 : 0.044;
  const T = spec.kind === 'convex' ? 0.020 : 0.014;
  // lens / footprint
  if (spec.kind === 'convex') {
    const r = spec.radius;
    const geo = new THREE.CylinderGeometry(r, r, T * 0.92, 64, 1, false, -spec.thetaMax * 0.85, spec.thetaMax * 1.7);
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, lens);
    m.position.set(0, r - 0.0005, 0);
    m.rotation.z = Math.PI;
    g.add(m);
  } else {
    const m = new THREE.Mesh(new RoundedBoxGeometry(W * 0.9, 0.004, T * 0.9, 3, 0.0015), lens);
    m.position.y = 0.002; g.add(m);
  }
  const head = new THREE.Mesh(new RoundedBoxGeometry(W, 0.026, T, 6, 0.006), shell);
  head.position.y = 0.017; g.add(head);
  const neck = new THREE.Mesh(new RoundedBoxGeometry(W * 0.62, 0.03, T * 0.92, 6, 0.007), shell);
  neck.position.y = 0.042; g.add(neck);
  const handle = new THREE.Mesh(new RoundedBoxGeometry(W * 0.5, 0.06, T * 0.95, 6, 0.008), grip);
  handle.position.y = 0.084; g.add(handle);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.02, 24), shell);
  tail.position.y = 0.122; g.add(tail);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.13, 0), new THREE.Vector3(0, 0.18, 0.01), new THREE.Vector3(0.02, 0.24, 0.05), new THREE.Vector3(0.06, 0.28, 0.12),
  ]), 40, 0.0028, 12, false), grip);
  g.add(cable);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 16, 12), marker);
  dot.position.set(-W / 2 - 0.0006, 0.02, 0); g.add(dot);   // marker on the lateral (-lat) side

  // Interactive hover/drag collar ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0013, 12, 36), ringMat);
  ring.name = 'probeRing';
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1.15, 0.65, 1);
  ring.position.y = 0.032;
  g.add(ring);

  // Skin footprint contact ring
  const cRing = new THREE.Mesh(new THREE.RingGeometry(0.020, 0.0225, 36), contactMat);
  cRing.name = 'contactRing';
  cRing.rotation.x = -Math.PI / 2;
  cRing.scale.set(spec.kind === 'convex' ? 1.18 : 1.0, spec.kind === 'convex' ? 0.52 : 0.40, 1);
  cRing.position.y = 0.0005;
  g.add(cRing);

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== 'probeRing' && o.name !== 'contactRing') {
      o.castShadow = true;
    }
  });
  return g;
}

/** Place probe group so its face sits on the skin contact with axes (lat, -beam, elev). */
export function placeProbe(g: THREE.Group, f: PlaneFrame) {
  const y = f.depth.clone().negate();
  const m = new THREE.Matrix4().makeBasis(f.lat, y, f.elev).setPosition(f.origin);
  g.matrix.copy(m);
  g.matrixAutoUpdate = false;
  g.matrixWorldNeedsUpdate = true;
}
