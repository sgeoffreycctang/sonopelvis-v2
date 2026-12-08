import * as THREE from 'three';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { OneEuroFilter, type DetectedMarker } from './aruco';

/* ------------------------------------------------------------------ Pose Constants */

export const POSE_IDX = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_PINKY: 17,
  R_PINKY: 18,
  L_INDEX: 19,
  R_INDEX: 20,
  L_THUMB: 21,
  R_THUMB: 22,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
} as const;

export interface PoseLandmark2D {
  x: number; // normalized [0..1]
  y: number; // normalized [0..1]
  z: number;
  visibility?: number;
}

export interface PointXY {
  x: number;
  y: number;
}

export type BodyAspect = 'ANTERIOR' | 'LATERAL' | 'POSTERIOR';

export type BodyTrackingQuality = 'LOCKED' | 'ESTIMATED' | 'HELD';

export interface BodyScanEstimate {
  valid: boolean;
  calibratedLap: boolean;
  trackingQuality?: BodyTrackingQuality;
  aspect: BodyAspect;
  phiViewDeg: number; // 0 = Anterior, -90 = Right Lateral, +/-180 = Posterior
  pxPerMeter: number;
  hipCenterPx: PointXY;
  leftHipPx: PointXY;
  uCranPx: PointXY;
  uMedPx: PointXY;
  asisPx: PointXY;
  pubisPx: PointXY;
  probeTipPx: PointXY | null;
  probeSource: 'aruco' | 'hand' | 'none';
  handLandmarksPx: PointXY[];
  recommendedCamPos: [number, number, number];
  recommendedCamTarget: [number, number, number];
}

export interface RightHipTarget {
  point: THREE.Vector3;
  outwardNormal: THREE.Vector3;
  zone: string;
  autoPressMm: number;
  modelX: number;
  modelY: number;
}

// Anatomical reference dimensions from public/models/hip_v2_manifest.json (meters)
export const MODEL_RH_CENTER = new THREE.Vector3(0.0072, 0.0169, 0.0021); // Head of femur
const MODEL_INTER_HIP_M = 0.1456; // 2 * (midline 0.0800 - 0.0072)
const MODEL_TORSO_M = 0.44;
const MODEL_FEMUR_M = 0.41;
const MODEL_SHOULDER_SPAN_M = 0.285;
const MODEL_ASIS_2D = { x: -0.0386, y: 0.0800 };
const MODEL_PUBIS_2D = { x: 0.0780, y: -0.0150 };
const MODEL_AP_DIST_M = Math.hypot(MODEL_PUBIS_2D.x - MODEL_ASIS_2D.x, MODEL_PUBIS_2D.y - MODEL_ASIS_2D.y); // 0.1504 m
const MODEL_AP_ANGLE_RAD = Math.atan2(-(MODEL_PUBIS_2D.y - MODEL_ASIS_2D.y), MODEL_PUBIS_2D.x - MODEL_ASIS_2D.x); // +0.6836 rad

/* ------------------------------------------------------------------ Lazy MediaPipe Loader */

let cachedLandmarker: PoseLandmarker | null = null;
let loadingLandmarker: Promise<PoseLandmarker> | null = null;
let lastVideoMs = -1;

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 8;
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const ren = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic/i.test(ren)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

/** Lazy-initialize MediaPipe PoseLandmarker from local ./mediapipe/ if served via HTTP(S), or CDN fallback. */
export async function ensurePoseLandmarker(): Promise<PoseLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;
  if (loadingLandmarker) return loadingLandmarker;

  loadingLandmarker = (async () => {
    let useLocal = false;
    if (location.protocol.startsWith('http')) {
      try {
        const res = await fetch('./mediapipe/pose_landmarker_lite.task', { method: 'HEAD', cache: 'no-store' });
        useLocal = res.ok;
      } catch {
        useLocal = false;
      }
    }

    const wasmBase = useLocal
      ? './mediapipe'
      : 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
    const modelPath = useLocal
      ? './mediapipe/pose_landmarker_lite.task'
      : 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

    const vision = await FilesetResolver.forVisionTasks(wasmBase);
    const preferCpu = detectSoftwareWebGL();

    const make = (delegate: 'CPU' | 'GPU') =>
      PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelPath, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.20,
        minPosePresenceConfidence: 0.20,
        minTrackingConfidence: 0.20,
      });

    if (preferCpu) {
      cachedLandmarker = await make('CPU');
    } else {
      try {
        cachedLandmarker = await make('GPU');
      } catch {
        cachedLandmarker = await make('CPU');
      }
    }
    return cachedLandmarker;
  })().catch((err) => {
    loadingLandmarker = null;
    throw err;
  });

  return loadingLandmarker;
}

export function detectPoseLandmarks(
  landmarker: PoseLandmarker,
  src: TexImageSource,
  timestampMs: number
): { lm: PoseLandmark2D[]; worldLm: PoseLandmark2D[] } | null {
  const safeTs = timestampMs > lastVideoMs ? timestampMs : lastVideoMs + 1;
  lastVideoMs = safeTs;
  const res = landmarker.detectForVideo(src as any, safeTs);
  if (!res.landmarks?.length) return null;
  return {
    lm: res.landmarks[0] as PoseLandmark2D[],
    worldLm: (res.worldLandmarks?.[0] ?? res.landmarks[0]) as PoseLandmark2D[],
  };
}

/* ------------------------------------------------------------------ Helpers */

function norm2(x: number, y: number): PointXY {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function aspectCameraPose(aspect: BodyAspect): { pos: [number, number, number]; target: [number, number, number] } {
  if (aspect === 'POSTERIOR') {
    return { pos: [-0.18, 0.08, -0.46], target: [0.0, -0.02, -0.02] };
  }
  if (aspect === 'LATERAL') {
    return { pos: [-0.46, 0.08, 0.04], target: [-0.01, 0.0, 0.0] };
  }
  return { pos: [-0.15, 0.10, 0.43], target: [0.0, 0.005, 0.02] };
}

export function classifyRightHipZone(hitPt: THREE.Vector3, outNormal: THREE.Vector3): { zone: string; autoPressMm: number } {
  const x = hitPt.x, y = hitPt.y;
  if (outNormal.z < -0.35) {
    return { zone: 'Posterior Subgluteal · PHPN / Sciatic', autoPressMm: 17 };
  }
  if (outNormal.x < -0.68) {
    return { zone: 'Lateral Hip · Greater Trochanter', autoPressMm: 10 };
  }
  if (y > 0.045 && x < 0.012) {
    return { zone: 'Supra-Inguinal · S-FICB / ASIS', autoPressMm: 7 };
  }
  if (y >= 0.008 && y <= 0.048) {
    return { zone: 'Inguinal Brim · PENG (AIIS–IPE)', autoPressMm: 12 };
  }
  if (y >= -0.022 && y < 0.008 && x >= -0.025) {
    return { zone: 'Inguinal Crease · I-FICB / Femoral Triad', autoPressMm: 8 };
  }
  if (y < -0.015 && x > 0.008) {
    return { zone: 'Inferomedial · IMA / Pectineus', autoPressMm: 9 };
  }
  return { zone: 'Anterior Hip · Femoral Head–Neck (IA)', autoPressMm: 12 };
}

/* ------------------------------------------------------------------ BodyHipMapper */

interface PersistedPelvis {
  hipCenterPx: PointXY;
  leftHipPx: PointXY;
  uCranPx: PointXY;
  uMedPx: PointXY;
  pxPerMeter: number;
  phiRad: number;
  ts: number;
}

export class BodyHipMapper {
  private lapCal: { asis: PointXY; pubis: PointXY; w: number; h: number } | null = null;
  private tareOffsetM = new THREE.Vector3();
  private overridePose: { lm: PoseLandmark2D[]; worldLm?: PoseLandmark2D[] } | null = null;
  private flipLR = false;

  private lastPelvis: PersistedPelvis | null = null;
  private learnedHandOffset: PointXY | null = null;
  private fHipX = new OneEuroFilter(1.7, 0.03);
  private fHipY = new OneEuroFilter(1.7, 0.03);
  private fLHipX = new OneEuroFilter(1.7, 0.03);
  private fLHipY = new OneEuroFilter(1.7, 0.03);
  private fScale = new OneEuroFilter(1.5, 0.02);
  private fCosPhi = new OneEuroFilter(1.8, 0.03);
  private fSinPhi = new OneEuroFilter(1.8, 0.03);
  private fProbeX = new OneEuroFilter(1.4, 0.04);
  private fProbeY = new OneEuroFilter(1.4, 0.04);
  private ray = new THREE.Raycaster();

  setFlipLR(v: boolean): void {
    this.flipLR = v;
    this.resetFilters();
  }

  getFlipLR(): boolean {
    return this.flipLR;
  }

  setLapCalibration(asisPx: PointXY, pubisPx: PointXY, width: number, height: number): void {
    this.lapCal = { asis: { ...asisPx }, pubis: { ...pubisPx }, w: width, h: height };
    this.tareOffsetM.set(0, 0, 0);
  }

  clearLapCalibration(): void {
    this.lapCal = null;
  }

  hasLapCalibration(): boolean {
    return this.lapCal !== null;
  }

  setOverrideLandmarks(lm: PoseLandmark2D[] | null, worldLm?: PoseLandmark2D[]): void {
    this.overridePose = lm ? { lm, worldLm } : null;
  }

  getOverrideLandmarks(): { lm: PoseLandmark2D[]; worldLm?: PoseLandmark2D[] } | null {
    return this.overridePose;
  }

  resetFilters(): void {
    this.lastPelvis = null;
    this.fHipX.reset();
    this.fHipY.reset();
    this.fLHipX.reset();
    this.fLHipY.reset();
    this.fScale.reset();
    this.fCosPhi.reset();
    this.fSinPhi.reset();
    this.fProbeX.reset();
    this.fProbeY.reset();
    this.tareOffsetM.set(0, 0, 0);
  }

  /** Capture a fine body positional offset (e.g. if user presses Tare over a known region). */
  setTareOffset(offset: THREE.Vector3): void {
    this.tareOffsetM.copy(offset);
  }

  estimate(
    lmRaw: PoseLandmark2D[] | null,
    worldLmRaw: PoseLandmark2D[] | null,
    markers: DetectedMarker[],
    width: number,
    height: number,
    nowSec = performance.now() / 1000
  ): BodyScanEstimate | null {
    const lm = this.overridePose?.lm ?? lmRaw;
    const worldLm = this.overridePose?.worldLm ?? worldLmRaw ?? lm;

    // 1. Compute anatomical pelvic coordinate frame in image pixels (4-tier resilient solver)
    let hipCenterPx: PointXY;
    let leftHipPx: PointXY;
    let uCranPx: PointXY;
    let uMedPx: PointXY;
    let pxPerMeter: number;
    let phiRad = 0;
    let trackingQuality: BodyTrackingQuality = 'LOCKED';

    if (this.lapCal) {
      const sx = width / this.lapCal.w;
      const sy = height / this.lapCal.h;
      const asis = { x: this.lapCal.asis.x * sx, y: this.lapCal.asis.y * sy };
      const pubis = { x: this.lapCal.pubis.x * sx, y: this.lapCal.pubis.y * sy };
      const dx = pubis.x - asis.x;
      const dy = pubis.y - asis.y;
      const distPx = Math.hypot(dx, dy);
      if (distPx < 16) return null;

      pxPerMeter = distPx / MODEL_AP_DIST_M;
      const e1 = { x: dx / distPx, y: dy / distPx };
      // Support both unmirrored raw webcam (dx >= 0) and pre-mirrored webcam (dx < 0) ASIS->Pubis vectors
      const rotAng = dx >= 0 ? -MODEL_AP_ANGLE_RAD : MODEL_AP_ANGLE_RAD;
      const c = Math.cos(rotAng);
      const s = Math.sin(rotAng);
      uMedPx = norm2(e1.x * c - e1.y * s, e1.x * s + e1.y * c);
      // Cranial (Up in image) stays upward relative to horizontal uMedPx
      uCranPx = dx >= 0 ? norm2(uMedPx.y, -uMedPx.x) : norm2(-uMedPx.y, uMedPx.x);

      const dMedM = MODEL_RH_CENTER.x - MODEL_ASIS_2D.x;  // +0.0458 m
      const dCranM = MODEL_RH_CENTER.y - MODEL_ASIS_2D.y; // -0.0631 m
      hipCenterPx = {
        x: asis.x + uMedPx.x * dMedM * pxPerMeter + uCranPx.x * dCranM * pxPerMeter,
        y: asis.y + uMedPx.y * dMedM * pxPerMeter + uCranPx.y * dCranM * pxPerMeter,
      };
      leftHipPx = {
        x: hipCenterPx.x + uMedPx.x * MODEL_INTER_HIP_M * pxPerMeter,
        y: hipCenterPx.y + uMedPx.y * MODEL_INTER_HIP_M * pxPerMeter,
      };
      phiRad = 0;
      trackingQuality = 'LOCKED';
    } else if (lm && lm.length >= 25) {
      let rh: PoseLandmark2D | undefined = lm[POSE_IDX.R_HIP];
      let lh: PoseLandmark2D | undefined = lm[POSE_IDX.L_HIP];
      let rs: PoseLandmark2D | undefined = lm[POSE_IDX.R_SHOULDER];
      let ls: PoseLandmark2D | undefined = lm[POSE_IDX.L_SHOULDER];
      const nose = lm[POSE_IDX.NOSE];

      const lsVis = ls ? (ls.visibility ?? 1) : 0;
      const rsVis = rs ? (rs.visibility ?? 1) : 0;
      const shouldersVisible = !!ls && !!rs && lsVis >= 0.22 && rsVis >= 0.22;
      const shouldersWellInFrame =
        !!ls && !!rs &&
        lsVis > 0.55 && rsVis > 0.55 &&
        ls.y > 0.10 && rs.y > 0.10 && ls.y < 0.78 && rs.y < 0.78;
      const wNoseZ = worldLm?.[POSE_IDX.NOSE]?.z ?? nose?.z ?? -0.2;
      const wShMidZ = ((worldLm?.[POSE_IDX.L_SHOULDER]?.z ?? ls?.z ?? 0) + (worldLm?.[POSE_IDX.R_SHOULDER]?.z ?? rs?.z ?? 0)) * 0.5;
      const isGenuinePosterior =
        shouldersWellInFrame &&
        !!nose && (nose.visibility ?? 0) > 0.55 && nose.y > 0.03 &&
        wNoseZ > wShMidZ + 0.08;

      const wantRightSmallerX = isGenuinePosterior ? this.flipLR : !this.flipLR;
      if (rs && ls) {
        if ((wantRightSmallerX && rs.x > ls.x) || (!wantRightSmallerX && rs.x < ls.x)) {
          const tmpS = rs; rs = ls; ls = tmpS;
        }
      }
      if (rh && lh) {
        if ((wantRightSmallerX && rh.x > lh.x) || (!wantRightSmallerX && rh.x < lh.x)) {
          const tmpH = rh; rh = lh; lh = tmpH;
        }
      }

      const rhVis = rh ? (rh.visibility ?? 1) : 0;
      const lhVis = lh ? (lh.visibility ?? 1) : 0;
      const shDistPx = (shouldersVisible && rs && ls)
        ? Math.hypot((ls.x - rs.x) * width, (ls.y - rs.y) * height)
        : 0;

      let rawRhPx: PointXY | null = null;
      let rawLhPx: PointXY | null = null;

      if (rh && lh && rhVis >= 0.12 && lhVis >= 0.12) {
        // Tier 1: Direct Dual-Hip lock
        rawRhPx = { x: rh.x * width, y: rh.y * height };
        rawLhPx = { x: lh.x * width, y: lh.y * height };
        trackingQuality = 'LOCKED';
      } else if (rh && lh && (rhVis >= 0.14 || lhVis >= 0.14)) {
        // Tier 2: Single-Hip Hand/Phone Occlusion Recovery (e.g. scanning hand covering Right Hip!)
        const medSign = wantRightSmallerX ? 1 : -1;
        let interVec: PointXY;
        if (shouldersVisible && rs && ls && shDistPx > 22) {
          const shUnit = norm2((ls.x - rs.x) * width, (ls.y - rs.y) * height);
          const estHipSpan = shDistPx * (MODEL_INTER_HIP_M / MODEL_SHOULDER_SPAN_M);
          interVec = { x: shUnit.x * estHipSpan, y: shUnit.y * estHipSpan };
        } else if (this.lastPelvis && nowSec - this.lastPelvis.ts < 5.0) {
          interVec = {
            x: this.lastPelvis.leftHipPx.x - this.lastPelvis.hipCenterPx.x,
            y: this.lastPelvis.leftHipPx.y - this.lastPelvis.hipCenterPx.y,
          };
        } else {
          interVec = { x: medSign * width * 0.16, y: 0 };
        }

        if (lhVis >= rhVis) {
          rawLhPx = { x: lh.x * width, y: lh.y * height };
          const synthRh = { x: rawLhPx.x - interVec.x, y: rawLhPx.y - interVec.y };
          const predRh = { x: rh.x * width, y: rh.y * height };
          const predOk = Math.hypot(predRh.x - synthRh.x, predRh.y - synthRh.y) < Math.hypot(interVec.x, interVec.y) * 1.1;
          rawRhPx = predOk
            ? { x: synthRh.x * 0.72 + predRh.x * 0.28, y: synthRh.y * 0.72 + predRh.y * 0.28 }
            : synthRh;
        } else {
          rawRhPx = { x: rh.x * width, y: rh.y * height };
          const synthLh = { x: rawRhPx.x + interVec.x, y: rawRhPx.y + interVec.y };
          const predLh = { x: lh.x * width, y: lh.y * height };
          const predOk = Math.hypot(predLh.x - synthLh.x, predLh.y - synthLh.y) < Math.hypot(interVec.x, interVec.y) * 1.1;
          rawLhPx = predOk
            ? { x: synthLh.x * 0.72 + predLh.x * 0.28, y: synthLh.y * 0.72 + predLh.y * 0.28 }
            : synthLh;
        }
        trackingQuality = 'LOCKED';
      } else if (shouldersVisible && rs && ls && shDistPx >= 24) {
        // Tier 3: Seated / Laptop Desk Upper-Body Pelvis Synthesis
        const shMid = { x: (rs.x + ls.x) * 0.5 * width, y: (rs.y + ls.y) * 0.5 * height };
        const shMed = norm2((ls.x - rs.x) * width, (ls.y - rs.y) * height);
        const c1 = { x: shMed.y, y: -shMed.x };
        const c2 = { x: -shMed.y, y: shMed.x };
        const upAxis = c1.y <= c2.y ? c1 : c2; // image upward (-Y)

        const estPxPerM = Math.max(shDistPx / MODEL_SHOULDER_SPAN_M, width * 0.16);
        const torsoDropPx = MODEL_TORSO_M * estPxPerM * 0.94;
        const halfHipPx = MODEL_INTER_HIP_M * 0.5 * estPxPerM;

        const synthMid = {
          x: shMid.x - upAxis.x * torsoDropPx,
          y: shMid.y - upAxis.y * torsoDropPx,
        };
        let sRh = { x: synthMid.x - shMed.x * halfHipPx, y: synthMid.y - shMed.y * halfHipPx };
        let sLh = { x: synthMid.x + shMed.x * halfHipPx, y: synthMid.y + shMed.y * halfHipPx };

        // Blend with BlazePose's low-visibility hip regression when anatomically below shoulders
        if (rh && lh && rh.y > Math.max(rs.y, ls.y) + 0.14 && rh.y < 1.38 && lh.y < 1.38) {
          sRh = { x: sRh.x * 0.55 + rh.x * width * 0.45, y: sRh.y * 0.55 + rh.y * height * 0.45 };
          sLh = { x: sLh.x * 0.55 + lh.x * width * 0.45, y: sLh.y * 0.55 + lh.y * height * 0.45 };
        }
        rawRhPx = sRh;
        rawLhPx = sLh;
        trackingQuality = 'ESTIMATED';
      }

      if (rawRhPx && rawLhPx) {
        hipCenterPx = {
          x: this.fHipX.filter(rawRhPx.x, nowSec),
          y: this.fHipY.filter(rawRhPx.y, nowSec),
        };
        leftHipPx = {
          x: this.fLHipX.filter(rawLhPx.x, nowSec),
          y: this.fLHipY.filter(rawLhPx.y, nowSec),
        };

        const rkCand = lm[POSE_IDX.R_KNEE];
        const lkCand = lm[POSE_IDX.L_KNEE];
        const rk = (rkCand && lkCand && rh && Math.abs(lkCand.x - rh.x) < Math.abs(rkCand.x - rh.x)) ? lkCand : rkCand;

        let rawCran: PointXY = { x: 0, y: -1 };
        let torsoPx = 0;
        let femurPx = 0;

        if (shouldersVisible && ls && rs) {
          const shMidX = (ls.x + rs.x) * 0.5 * width;
          const shMidY = (ls.y + rs.y) * 0.5 * height;
          const hipMidX = (hipCenterPx.x + leftHipPx.x) * 0.5;
          const hipMidY = (hipCenterPx.y + leftHipPx.y) * 0.5;
          torsoPx = Math.hypot(shMidX - hipMidX, shMidY - hipMidY);
          if (torsoPx > 20) rawCran = norm2(shMidX - hipMidX, shMidY - hipMidY);
        } else if (rk && (rk.visibility ?? 1) >= 0.20) {
          femurPx = Math.hypot(hipCenterPx.x - rk.x * width, hipCenterPx.y - rk.y * height);
          if (femurPx > 20) rawCran = norm2(hipCenterPx.x - rk.x * width, hipCenterPx.y - rk.y * height);
        }
        if (!femurPx && rk && (rk.visibility ?? 1) >= 0.20) {
          femurPx = Math.hypot(hipCenterPx.x - rk.x * width, hipCenterPx.y - rk.y * height);
        }
        uCranPx = rawCran;

        const hipDistPx = Math.hypot(leftHipPx.x - hipCenterPx.x, leftHipPx.y - hipCenterPx.y);
        const scaleEst = Math.max(
          hipDistPx / MODEL_INTER_HIP_M,
          shDistPx > 22 ? shDistPx / MODEL_SHOULDER_SPAN_M : 0,
          torsoPx > 24 ? torsoPx / MODEL_TORSO_M : 0,
          femurPx > 24 ? femurPx / MODEL_FEMUR_M : 0,
          width * 0.14
        );
        pxPerMeter = this.fScale.filter(scaleEst, nowSec);

        const hipVecX = leftHipPx.x - hipCenterPx.x;
        const hipVecY = leftHipPx.y - hipCenterPx.y;
        const orthoX = hipVecX - (hipVecX * uCranPx.x + hipVecY * uCranPx.y) * uCranPx.x;
        const orthoY = hipVecY - (hipVecX * uCranPx.x + hipVecY * uCranPx.y) * uCranPx.y;
        const orthoLen = Math.hypot(orthoX, orthoY);

        if (orthoLen > 10) {
          uMedPx = { x: orthoX / orthoLen, y: orthoY / orthoLen };
        } else {
          uMedPx = { x: -uCranPx.y, y: uCranPx.x };
        }

        const parity = this.flipLR ? -1 : 1;
        const dxNorm = clamp((parity * (leftHipPx.x - hipCenterPx.x)) / (MODEL_INTER_HIP_M * pxPerMeter), -1, 1);
        const wRhZ = worldLm?.[POSE_IDX.R_HIP]?.z ?? rh?.z ?? 0;
        const wLhZ = worldLm?.[POSE_IDX.L_HIP]?.z ?? lh?.z ?? 0;
        const rightCloser = isGenuinePosterior ? (wRhZ <= wLhZ + 0.04) : (dxNorm < 0.85 ? (wRhZ <= wLhZ + 0.04) : true);
        const rawSin = (rightCloser ? -1 : 1) * Math.sqrt(Math.max(0, 1 - dxNorm * dxNorm));
        const fCos = this.fCosPhi.filter(dxNorm, nowSec);
        const fSin = this.fSinPhi.filter(rawSin, nowSec);
        phiRad = Math.atan2(fSin, fCos);

        this.lastPelvis = {
          hipCenterPx: { ...hipCenterPx },
          leftHipPx: { ...leftHipPx },
          uCranPx: { ...uCranPx },
          uMedPx: { ...uMedPx },
          pxPerMeter,
          phiRad,
          ts: nowSec,
        };
      } else if (this.lastPelvis && nowSec - this.lastPelvis.ts <= 2.5) {
        // Tier 4a: Hold last locked pelvic frame across brief self-occlusion
        hipCenterPx = this.lastPelvis.hipCenterPx;
        leftHipPx = this.lastPelvis.leftHipPx;
        uCranPx = this.lastPelvis.uCranPx;
        uMedPx = this.lastPelvis.uMedPx;
        pxPerMeter = this.lastPelvis.pxPerMeter;
        phiRad = this.lastPelvis.phiRad;
        trackingQuality = 'HELD';
      } else {
        return null;
      }
    } else if (this.lastPelvis && nowSec - this.lastPelvis.ts <= 2.5) {
      // Tier 4b: Temporal Pelvis Hold across momentary MediaPipe frame dropouts (keeps ArUco tracking continuous!)
      hipCenterPx = this.lastPelvis.hipCenterPx;
      leftHipPx = this.lastPelvis.leftHipPx;
      uCranPx = this.lastPelvis.uCranPx;
      uMedPx = this.lastPelvis.uMedPx;
      pxPerMeter = this.lastPelvis.pxPerMeter;
      phiRad = this.lastPelvis.phiRad;
      trackingQuality = 'HELD';
    } else {
      return null;
    }

    const phiViewDeg = THREE.MathUtils.radToDeg(phiRad);
    const aspect: BodyAspect =
      Math.cos(phiRad) < -0.35 ? 'POSTERIOR' : Math.abs(Math.sin(phiRad)) > 0.72 ? 'LATERAL' : 'ANTERIOR';

    // 2. Hybrid ArUco + Scanning Hand Probe Tip localization
    let arucoTip: PointXY | null = null;
    if (markers.length) {
      const m0 = markers.find((m) => m.id === 0);
      const m1 = markers.find((m) => m.id === 1);
      if (m1) {
        const downX = ((m1.corners[3].x - m1.corners[0].x) + (m1.corners[2].x - m1.corners[1].x)) * 0.5;
        const downY = ((m1.corners[3].y - m1.corners[0].y) + (m1.corners[2].y - m1.corners[1].y)) * 0.5;
        const botMidX = (m1.corners[3].x + m1.corners[2].x) * 0.5;
        const botMidY = (m1.corners[3].y + m1.corners[2].y) * 0.5;
        arucoTip = { x: botMidX + downX * 0.25, y: botMidY + downY * 0.25 };
      } else if (m0) {
        const downX = ((m0.corners[3].x - m0.corners[0].x) + (m0.corners[2].x - m0.corners[1].x)) * 0.5;
        const downY = ((m0.corners[3].y - m0.corners[0].y) + (m0.corners[2].y - m0.corners[1].y)) * 0.5;
        const botMidX = (m0.corners[3].x + m0.corners[2].x) * 0.5;
        const botMidY = (m0.corners[3].y + m0.corners[2].y) * 0.5;
        arucoTip = { x: botMidX + downX * 1.15, y: botMidY + downY * 1.15 };
      }
    }

    let bestHandGrasp: PointXY | null = null;
    let bestHandTip: PointXY | null = null;
    let handLandmarksPx: PointXY[] = [];

    if (lm && lm.length >= 23) {
      const candidates = [
        [POSE_IDX.R_WRIST, POSE_IDX.R_PINKY, POSE_IDX.R_INDEX, POSE_IDX.R_THUMB],
        [POSE_IDX.L_WRIST, POSE_IDX.L_PINKY, POSE_IDX.L_INDEX, POSE_IDX.L_THUMB],
      ];
      let bestDist = Infinity;
      for (const [iw, ip, ii, it] of candidates) {
        const w = lm[iw];
        if (!w || (w.visibility ?? 1) < 0.14) continue;
        const idx = (lm[ii] && (lm[ii].visibility ?? 1) >= 0.12) ? lm[ii] : w;
        const pnk = (lm[ip] && (lm[ip].visibility ?? 1) >= 0.12) ? lm[ip] : w;
        const thm = (lm[it] && (lm[it].visibility ?? 1) >= 0.12) ? lm[it] : idx;

        const wx = w.x * width, wy = w.y * height;
        const gx = (idx.x * 0.40 + pnk.x * 0.35 + thm.x * 0.25) * width;
        const gy = (idx.y * 0.40 + pnk.y * 0.35 + thm.y * 0.25) * height;
        const d = Math.hypot(gx - hipCenterPx.x, gy - hipCenterPx.y);
        if (d < bestDist) {
          bestDist = d;
          bestHandGrasp = { x: gx, y: gy };
          bestHandTip = { x: gx + (gx - wx) * 0.25, y: gy + (gy - wy) * 0.25 };
          handLandmarksPx = [
            { x: wx, y: wy },
            { x: pnk.x * width, y: pnk.y * height },
            { x: idx.x * width, y: idx.y * height },
            { x: thm.x * width, y: thm.y * height },
          ];
        }
      }
    }

    let rawProbeTip: PointXY | null = null;
    let probeSource: 'aruco' | 'hand' | 'none' = 'none';
    if (arucoTip) {
      rawProbeTip = arucoTip;
      probeSource = 'aruco';
      if (bestHandGrasp) {
        const off = { x: arucoTip.x - bestHandGrasp.x, y: arucoTip.y - bestHandGrasp.y };
        if (Math.hypot(off.x, off.y) < 150) {
          this.learnedHandOffset = this.learnedHandOffset
            ? {
                x: this.learnedHandOffset.x * 0.8 + off.x * 0.2,
                y: this.learnedHandOffset.y * 0.8 + off.y * 0.2,
              }
            : off;
        }
      }
    } else if (bestHandGrasp && bestHandTip) {
      probeSource = 'hand';
      rawProbeTip = this.learnedHandOffset
        ? { x: bestHandGrasp.x + this.learnedHandOffset.x, y: bestHandGrasp.y + this.learnedHandOffset.y }
        : bestHandTip;
    }

    const probeTipPx = rawProbeTip
      ? { x: this.fProbeX.filter(rawProbeTip.x, nowSec), y: this.fProbeY.filter(rawProbeTip.y, nowSec) }
      : null;

    // Anatomical overlay guides anchored to user's right hip frame
    const asisPx = {
      x: hipCenterPx.x + uMedPx.x * (MODEL_ASIS_2D.x - MODEL_RH_CENTER.x) * pxPerMeter + uCranPx.x * (MODEL_ASIS_2D.y - MODEL_RH_CENTER.y) * pxPerMeter,
      y: hipCenterPx.y + uMedPx.y * (MODEL_ASIS_2D.x - MODEL_RH_CENTER.x) * pxPerMeter + uCranPx.y * (MODEL_ASIS_2D.y - MODEL_RH_CENTER.y) * pxPerMeter,
    };
    const pubisPx = {
      x: hipCenterPx.x + uMedPx.x * (MODEL_PUBIS_2D.x - MODEL_RH_CENTER.x) * pxPerMeter + uCranPx.x * (MODEL_PUBIS_2D.y - MODEL_RH_CENTER.y) * pxPerMeter,
      y: hipCenterPx.y + uMedPx.y * (MODEL_PUBIS_2D.x - MODEL_RH_CENTER.x) * pxPerMeter + uCranPx.y * (MODEL_PUBIS_2D.y - MODEL_RH_CENTER.y) * pxPerMeter,
    };
    const camPose = aspectCameraPose(aspect);

    return {
      valid: true,
      calibratedLap: this.lapCal !== null,
      trackingQuality,
      aspect,
      phiViewDeg,
      pxPerMeter,
      hipCenterPx,
      leftHipPx,
      uCranPx,
      uMedPx,
      asisPx,
      pubisPx,
      probeTipPx,
      probeSource,
      handLandmarksPx,
      recommendedCamPos: camPose.pos,
      recommendedCamTarget: camPose.target,
    };
  }

  /** Project the user's real-body probe position onto the 3D Right Hip `skin` mesh. */
  projectToRightHipSkin(
    est: BodyScanEstimate,
    skin: THREE.Object3D,
    smoothNormalFn: (hit: THREE.Intersection, rayDir: THREE.Vector3) => THREE.Vector3
  ): RightHipTarget | null {
    if (!est.valid || !est.probeTipPx) return null;

    const dxPx = est.probeTipPx.x - est.hipCenterPx.x;
    const dyPx = est.probeTipPx.y - est.hipCenterPx.y;

    const yRelM = (dxPx * est.uCranPx.x + dyPx * est.uCranPx.y) / est.pxPerMeter;
    const sHorizM = (dxPx * est.uMedPx.x + dyPx * est.uMedPx.y) / est.pxPerMeter;

    const phiRad = THREE.MathUtils.degToRad(est.phiViewDeg);
    const cosP = Math.cos(phiRad);
    const sinP = Math.sin(phiRad);

    const modelY = clamp(MODEL_RH_CENTER.y + yRelM + this.tareOffsetM.y, -0.185, 0.165);
    const modelX = clamp(
      MODEL_RH_CENTER.x + sHorizM * Math.abs(cosP) + (-0.048) * Math.abs(sinP) + this.tareOffsetM.x,
      -0.090,
      0.072
    );
    const zShiftLateral = sHorizM * (-sinP);
    const modelZ = 0.012 * cosP + zShiftLateral + this.tareOffsetM.z;

    const outDir = new THREE.Vector3(sinP * 0.96, 0, cosP).normalize();
    const inDir = outDir.clone().negate();
    const rayStart = new THREE.Vector3(modelX, modelY, modelZ).addScaledVector(outDir, 0.28);

    const prevVis = skin.visible;
    skin.visible = true;
    this.ray.set(rayStart, inDir);
    let hits = this.ray.intersectObject(skin, true);

    if (!hits.length) {
      // Radial fallback toward pelvic core so even far lateral or subgluteal edges hug the skin
      const core = new THREE.Vector3(-0.008, modelY, -0.010);
      const radialStart = new THREE.Vector3(modelX, modelY, modelZ).addScaledVector(outDir, 0.25);
      const radialDir = core.clone().sub(radialStart).normalize();
      this.ray.set(radialStart, radialDir);
      hits = this.ray.intersectObject(skin, true);
    }
    skin.visible = prevVis;

    if (!hits.length) return null;
    const hitPt = hits[0].point.clone();
    const usedDir = this.ray.ray.direction;
    const outNormal = smoothNormalFn(hits[0], usedDir);
    const cls = classifyRightHipZone(hitPt, outNormal);

    return {
      point: hitPt,
      outwardNormal: outNormal,
      zone: cls.zone,
      autoPressMm: cls.autoPressMm,
      modelX: hitPt.x,
      modelY: hitPt.y,
    };
  }
}

/* ------------------------------------------------------------------ AR Preview Overlay */

export function drawBodyAROverlay(
  ctx: CanvasRenderingContext2D,
  videoSrc: CanvasImageSource,
  rawW: number,
  rawH: number,
  outW: number,
  outH: number,
  mirror: boolean,
  est: BodyScanEstimate | null,
  target: RightHipTarget | null,
  markers: DetectedMarker[],
  lapClick1: PointXY | null,
  lapPrompt: string | null
): void {
  ctx.save();
  ctx.clearRect(0, 0, outW, outH);
  if (mirror) {
    ctx.translate(outW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(videoSrc, 0, 0, outW, outH);
  ctx.restore();

  const sx = outW / rawW;
  const sy = outH / rawH;
  const mapPt = (p: PointXY): PointXY => ({
    x: mirror ? outW - p.x * sx : p.x * sx,
    y: p.y * sy,
  });

  // Draw ArUco marker boxes + crisp ID tags if visible
  for (const m of markers) {
    ctx.strokeStyle = '#3ef095';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const c0 = mapPt(m.corners[0]);
    ctx.moveTo(c0.x, c0.y);
    for (let i = 1; i < 4; i++) {
      const ci = mapPt(m.corners[i]);
      ctx.lineTo(ci.x, ci.y);
    }
    ctx.closePath();
    ctx.stroke();
    const mc = mapPt(m.center);
    ctx.fillStyle = 'rgba(8, 22, 14, 0.85)';
    ctx.fillRect(mc.x - 14, mc.y - 7, 28, 13);
    ctx.font = '700 9px monospace';
    ctx.fillStyle = '#3ef095';
    ctx.fillText(`ID${m.id}✓`, mc.x - 11, mc.y + 3);
  }

  if (est?.valid) {
    const rh = mapPt(est.hipCenterPx);
    const lh = mapPt(est.leftHipPx);
    const asis = mapPt(est.asisPx);
    const pubis = mapPt(est.pubisPx);

    // Pelvic baseline bar
    ctx.strokeStyle = 'rgba(73, 182, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rh.x, rh.y);
    ctx.lineTo(lh.x, lh.y);
    ctx.stroke();

    // Dashed Inguinal Ligament (Anterior) or Subgluteal line (Posterior)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = est.aspect === 'POSTERIOR' ? 'rgba(255, 198, 92, 0.85)' : 'rgba(255, 138, 61, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(asis.x, asis.y);
    ctx.lineTo(pubis.x, pubis.y);
    ctx.stroke();
    ctx.restore();

    // Anatomical Landmark Dots + Micro Labels
    const drawDot = (pt: PointXY, col: string, lbl?: string) => {
      const cx = clamp(pt.x, 6, outW - 36);
      const cy = clamp(pt.y, 28, outH - 8);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      if (lbl) {
        ctx.font = '700 9px Inter, sans-serif';
        ctx.fillStyle = 'rgba(8, 12, 18, 0.78)';
        const tw = ctx.measureText(lbl).width + 6;
        ctx.fillRect(cx + 5, cy - 7, tw, 13);
        ctx.fillStyle = col;
        ctx.fillText(lbl, cx + 8, cy + 3);
      }
    };
    drawDot(rh, '#49b6ff', 'R.Hip');
    drawDot(lh, 'rgba(155, 170, 185, 0.78)', 'L.Hip');
    drawDot(asis, '#ff8a3d', est.aspect === 'POSTERIOR' ? 'GT' : 'ASIS');
    drawDot(pubis, '#ffd84a', est.aspect === 'POSTERIOR' ? 'IT' : 'Pubis');

    // Hand wrist-grasp rays
    if (est.handLandmarksPx.length >= 2) {
      ctx.strokeStyle = 'rgba(130, 230, 255, 0.55)';
      ctx.lineWidth = 1.5;
      const w = mapPt(est.handLandmarksPx[0]);
      for (let i = 1; i < est.handLandmarksPx.length; i++) {
        const f = mapPt(est.handLandmarksPx[i]);
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(f.x, f.y);
        ctx.stroke();
      }
    }

    // Glowing Transducer Contact Reticle
    if (est.probeTipPx) {
      const tip = mapPt(est.probeTipPx);
      ctx.strokeStyle = '#ff8a3d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (!markers.length && !lapPrompt) {
    // Subtle torso/pelvis framing guide when searching
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(130, 175, 220, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(outW * 0.22, outH * 0.16, outW * 0.56, outH * 0.74);
    ctx.restore();
    ctx.fillStyle = 'rgba(10, 15, 22, 0.76)';
    ctx.fillRect(14, outH - 27, outW - 28, 19);
    ctx.fillStyle = '#b9d4ee';
    ctx.font = '600 9.5px Inter, system-ui, sans-serif';
    ctx.fillText('Show shoulders or waist (~65 cm) · or click 📍 Calibrate Lap', 20, outH - 14);
  }

  // First click point during Lap Calibration
  if (lapClick1) {
    const p1 = mapPt(lapClick1);
    ctx.strokeStyle = '#ffd84a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p1.x, p1.y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Top badge: Aspect + Fiducial status + Detected Zone
  ctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
  ctx.fillRect(6, 6, outW - 12, 20);
  ctx.font = '700 10px Inter, system-ui, sans-serif';
  const mkSuffix = markers.length ? ` · QR ${markers.length}/2✓` : '';
  if (est?.valid) {
    const qualSuffix = est.calibratedLap
      ? ' · LAP'
      : est.trackingQuality === 'ESTIMATED'
        ? ' · TORSO'
        : est.trackingQuality === 'HELD'
          ? ' · HOLD'
          : '';
    ctx.fillStyle = est.aspect === 'POSTERIOR' ? '#ffd84a' : '#49b6ff';
    ctx.fillText(`${est.aspect}${qualSuffix}${mkSuffix}`, 12, 19);
  } else if (markers.length) {
    ctx.fillStyle = '#3ef095';
    ctx.fillText(`OPTICAL PROBE ${markers.length}/2✓`, 12, 19);
  } else {
    ctx.fillStyle = '#9db2c6';
    ctx.fillText('SEARCHING BODY / PROBE…', 12, 19);
  }
  if (target?.zone) {
    ctx.fillStyle = '#e7eef6';
    ctx.textAlign = 'right';
    ctx.fillText(target.zone.split(' · ')[1] ?? target.zone, outW - 12, 19);
    ctx.textAlign = 'left';
  }

  if (lapPrompt) {
    ctx.fillStyle = 'rgba(255, 138, 61, 0.92)';
    ctx.fillRect(6, outH - 26, outW - 12, 20);
    ctx.fillStyle = '#180c02';
    ctx.font = '700 10px Inter, system-ui, sans-serif';
    ctx.fillText(lapPrompt, 12, outH - 13);
  }
}

/* ------------------------------------------------------------------ Built-In Demo Body Generator */

/** Generate synthetic 33-point landmarks + matching mannequin canvas image cycling through PENG -> S-FICB -> IA Hip -> Posterior PHPN. */
export function renderSyntheticBodyScanFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSec: number
): { lm: PoseLandmark2D[]; worldLm: PoseLandmark2D[]; phaseRotateDeg: number; phaseTiltDeg: number; phaseName: string } {
  // 16s clinical self-scan loop (4 phases x 4s):
  const cycle = tSec % 16;
  let posterior = false;
  let relDx = 0.015; // relative to R_HIP (m)
  let relDy = 0.015;
  let rotDeg = 0;
  let tiltDeg = 0;
  let phaseName = 'PENG';

  if (cycle < 4.0) {
    phaseName = 'Anterior PENG';
    const f = cycle / 4.0;
    relDx = 0.005 + Math.sin(f * Math.PI) * 0.018;
    relDy = 0.014;
    rotDeg = -6;
    tiltDeg = -4 * Math.sin(f * Math.PI);
  } else if (cycle < 8.0) {
    phaseName = 'Supra-Inguinal S-FICB';
    const f = (cycle - 4.0) / 4.0;
    relDx = -0.028 - Math.sin(f * Math.PI) * 0.010;
    relDy = 0.058 + Math.sin(f * Math.PI) * 0.012;
    rotDeg = -88;
    tiltDeg = 4;
  } else if (cycle < 12.0) {
    phaseName = 'Oblique IA Hip';
    const f = (cycle - 8.0) / 4.0;
    relDx = -0.006;
    relDy = -0.004 + Math.sin(f * Math.PI) * 0.014;
    rotDeg = -40;
    tiltDeg = 0;
  } else {
    phaseName = 'Posterior PHPN Turn';
    posterior = true;
    const f = (cycle - 12.0) / 4.0;
    relDx = -0.025 + Math.sin(f * Math.PI) * 0.015;
    relDy = -0.052;
    rotDeg = 0;
    tiltDeg = 5 * Math.sin(f * Math.PI);
  }

  // Raw (unmirrored) camera pixel coordinates on a 480x360 silhouette (1 m ~ 360 px)
  const pxPerM = 360;
  const hipMidX = w * 0.50;
  const hipY = h * 0.54;
  const halfHipPx = (MODEL_INTER_HIP_M * 0.5) * pxPerM;
  const rhX = posterior ? hipMidX + halfHipPx : hipMidX - halfHipPx;
  const lhX = posterior ? hipMidX - halfHipPx : hipMidX + halfHipPx;
  const shY = hipY - MODEL_TORSO_M * pxPerM * 0.65;
  const knY = hipY + MODEL_FEMUR_M * pxPerM * 0.55;

  // Map (relDx along Medial +X_model, relDy along Cranial) back to raw pixels
  const medSign = posterior ? -1 : 1;
  const tipX = rhX + medSign * relDx * pxPerM;
  const tipY = hipY - relDy * pxPerM;
  const wristX = tipX - medSign * 26;
  const wristY = tipY - 22;

  // Draw clean dark studio torso/pelvis/thigh + forearm silhouette
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, w, h);

  // Subtle body silhouette
  ctx.fillStyle = posterior ? '#2d3746' : '#323f50';
  ctx.strokeStyle = '#536880';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(hipMidX - 62, shY - 12, 124, hipY - shY + 26, 26);
  ctx.fill(); ctx.stroke();

  // Two thighs
  ctx.beginPath();
  ctx.roundRect(Math.min(rhX, lhX) - 24, hipY - 10, 48, knY - hipY + 34, 18);
  ctx.roundRect(Math.max(rhX, lhX) - 24, hipY - 10, 48, knY - hipY + 34, 18);
  ctx.fill(); ctx.stroke();

  // Scanning hand pressing virtual smartphone probe onto right hip
  ctx.strokeStyle = '#c89578';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rhX - medSign * 56, shY + 42);
  ctx.lineTo(wristX, wristY);
  ctx.stroke();

  ctx.save();
  ctx.translate(tipX, tipY - 12);
  ctx.rotate((rotDeg * Math.PI) / 180 * 0.25);
  ctx.fillStyle = '#0f141a';
  ctx.strokeStyle = '#49b6ff';
  ctx.lineWidth = 2;
  ctx.fillRect(-10, -18, 20, 30);
  ctx.strokeRect(-10, -18, 20, 30);
  ctx.fillStyle = '#ff8a3d';
  ctx.fillRect(6, -18, 4, 30);
  ctx.restore();

  // Construct exact 33 MediaPipe Pose landmarks matching silhouette
  const mk = (px: number, py: number, pz = 0): PoseLandmark2D => ({ x: px / w, y: py / h, z: pz, visibility: 0.99 });
  const lm: PoseLandmark2D[] = Array.from({ length: 33 }, () => mk(hipMidX, hipY));
  lm[POSE_IDX.NOSE] = mk(hipMidX, shY - 36, posterior ? 0.25 : -0.25);
  lm[POSE_IDX.R_SHOULDER] = mk(rhX, shY, 0);
  lm[POSE_IDX.L_SHOULDER] = mk(lhX, shY, 0);
  lm[POSE_IDX.R_ELBOW] = mk(rhX - medSign * 56, shY + 42, -0.05);
  lm[POSE_IDX.R_HIP] = mk(rhX, hipY, -0.02);
  lm[POSE_IDX.L_HIP] = mk(lhX, hipY, 0.02);
  lm[POSE_IDX.R_KNEE] = mk(rhX, knY, 0);
  lm[POSE_IDX.L_KNEE] = mk(lhX, knY, 0);
  lm[POSE_IDX.R_WRIST] = mk(wristX, wristY, -0.1);
  lm[POSE_IDX.R_INDEX] = mk(tipX - medSign * 3, tipY - 4, -0.1);
  lm[POSE_IDX.R_PINKY] = mk(tipX + medSign * 3, tipY - 3, -0.1);
  lm[POSE_IDX.R_THUMB] = mk(tipX, tipY - 7, -0.1);
  // Make left arm relaxed out of the way so scanning hand is unambiguously Right hand
  lm[POSE_IDX.L_WRIST] = mk(lhX + medSign * 58, hipY + 35, 0);
  lm[POSE_IDX.L_INDEX] = mk(lhX + medSign * 62, hipY + 44, 0);
  lm[POSE_IDX.L_PINKY] = mk(lhX + medSign * 56, hipY + 46, 0);
  lm[POSE_IDX.L_THUMB] = mk(lhX + medSign * 54, hipY + 38, 0);

  return { lm, worldLm: lm, phaseRotateDeg: rotDeg, phaseTiltDeg: tiltDeg, phaseName };
}
