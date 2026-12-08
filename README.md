# SonoPelvis v2

**Physics-Based 3D Hip & Pelvic Sonoanatomy Simulator with Whole-Skeleton Computer Vision & 60 Hz Smartphone USG Probe Fusion**

[![Latest Release](https://img.shields.io/badge/release-v2.6.0-49b6ff?style=flat-square)](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/latest)
[![Live Simulator](https://img.shields.io/badge/live_simulator-GitHub_Pages-ff8a3d?style=flat-square)](https://sgeoffreycctang.github.io/sonopelvis-v2/)
[![Standalone HTML](https://img.shields.io/badge/offline_HTML-%3C10_MB_single_file-3ef095?style=flat-square)](https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_v2.html)
[![Changelog](https://img.shields.io/badge/docs-CHANGELOG-8d99a6?style=flat-square)](./CHANGELOG.md)

---

## Launch Latest Release (`v2.6.0`)

All live HTML endpoints always track the **latest tagged release** ([`v2.6.0`](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.6.0)), while every historical version remains preserved under [**GitHub Tags & Releases**](https://github.com/sgeoffreycctang/sonopelvis-v2/tags):

- **Desktop 3D + B-Mode Web Simulator (Fast CDN):** <https://sgeoffreycctang.github.io/sonopelvis-v2/>
- **Standalone Offline Single-File Simulator (`sonopelvis_v2.html`, ~9.0 MB):** <https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_v2.html>
- **Smartphone USG Probe Companion (`sonopelvis_phone_probe.html` — WebXR 6-DoF + Gyro + AR):** <https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_phone_probe.html>
- **Release History & Changelog:** [`CHANGELOG.md`](./CHANGELOG.md) · [Tagged Releases](https://github.com/sgeoffreycctang/sonopelvis-v2/tags)

---

## Overview

**SonoPelvis v2** is an interactive browser-based 3D anatomical and physics-driven B-mode ultrasound simulator built for **regional anesthesia, acute pain medicine, and interventional musculoskeletal/pain training** around the human hip and pelvis.

Rather than playing back pre-recorded video clips, SonoPelvis v2 slices a **154-structure, 23-landmark 3D anatomical mesh** in real time along any 6-DoF transducer plane and runs a **5-stage WebGL2 acoustic convolution pipeline** on the GPU—so sliding, rotating, tilting, or rocking the probe produces continuous, physically faithful B-mode views, anisotropic cortical bone shadowing, fascial specular echoes, and live anatomical annotations.

Learners can scan using a **mouse/trackpad**, a **flipped anti-bloom smartphone USG probe paired with 720p `360×360` ROI webcam CV**, or **Hybrid Webcam + Android Chrome WebXR ARCore 6-DoF fusion** (`🚀 6-DoF AR` Modes A & B working together with webcam pelvis tracking and `#d4dae0` ArUco markers).

---

## Key Capabilities

### 1. Physically-Based WebGL2 B-Mode Ultrasound Engine
- **5-Stage RF Beam-Space Convolution (`448` lines × `1024` axial samples):**
  1. **Scatter & Specular Reflection:** Body-fixed 3D anisotropic Worley/PCG microstructure + acoustic-impedance interface reflections weighted by incidence angle ($\cos^n \theta$).
  2. **Two-Way Acoustic Transmission:** Cumulative beam-line attenuation yielding emergent cortical acoustic shadowing and sub-fluid enhancement.
  3. **Depth-Dependent Lateral PSF:** Far-field beam divergence and focal-zone narrowing.
  4. **Gabor Pulse Convolution:** Coherent RF envelope detection producing realistic tissue speckle that tracks smoothly in 3D space.
  5. **TGC & Scan Conversion:** Time-gain compensation, logarithmic compression, dynamic range control, and curvilinear/linear scan conversion.
- **Dual Transducers:** Switch seamlessly between **`C5-2` (`4.0 MHz` Curvilinear)** and **`L12-5` (`10.0 MHz` Linear)** arrays with adjustable depth, gain, dynamic range, and subcutaneous compression.
- **4 Synchronized Display Modes:** `SONO` (pure B-mode), `ANATOMY` (cross-sectional color tissue map), `OVERLAY` (hybrid sonoanatomy), and `SPLIT` (side-by-side comparison) with **continuous real-time anatomical labels** that follow active probe movement.

### 2. Interactive 154-Structure 3D Pelvic & Hip Atlas
- **11 Anatomical Layer Groups** (*Bone, Muscle, Abdominal Wall, Fascia Iliaca, Fascia Lata & Septa, Ligament / Capsule, Arteries, Veins, Nerves, Bursae, Lymph Nodes, Skin*) with one-click **Superficial / Intermediate / Deep (Capsule)** presets plus **`☑ Select All`** and **`✕ Clear All`** toggles.
- **Non-Destructive 3D Visualization:** Optional **`✂ Cross-Section Cut`** toggle (off by default so full 3D pelvic landmarks stay intact while scanning) alongside **`🖼 Image in 3D`** live scan-plane embedding.

### 3. Traditional Procedural Hip Block & Neurolysis Sequences
Six clinical regional anesthesia & pain presets with step-by-step **traditional procedural ultrasound sweep demonstrations** (focusing on sonographic view acquisition first; in-plane **Block Needle & Injectate** dynamics are optional and off by default):

| Preset | Clinical Procedure | Default Array | Traditional Procedural Sonographic Landmarks & Sweep |
| :--- | :--- | :---: | :--- |
| **PENG** | Pericapsular Nerve Group Block | `C5-2` Convex | Start over ASIS → slide caudally to AIIS → rotate ~45° medially to align with pubic ramus, framing **AIIS**, **iliopubic eminence (IPE)**, **psoas tendon**, and **femoral neurovascular bundle**. |
| **I-FICB** | Infra-Inguinal Fascia Iliaca Block | `L12-5` Linear | Transverse inguinal crease over **femoral artery/vein/nerve** → slide laterally along **fascia iliaca** over **iliacus** toward **sartorius** (`lateral-to-medial` in-plane window). |
| **S-FICB** | Supra-Inguinal Fascia Iliaca Block | `L12-5` Linear | Parasagittal medial to ASIS → slide/angle medially over pelvic brim to obtain the classic **"bowtie" sign**: **internal oblique** (cephalad), **sartorius** (caudad), **DCIA** superficial to **fascia iliaca** over **iliacus**. |
| **IA Hip** | Anterior Intra-Articular Hip Injection | `C5-2` Convex | Longitudinal oblique along the **femoral neck axis** framing the rounded **femoral head**, **head–neck junction**, **anterior acetabular labrum**, and **anterior capsular recess** deep to iliofemoral ligament. |
| **PHPN** | Posterior Hip Pericapsular Neurolysis | `C5-2` Convex | Posterior transverse-oblique over posterior ilium → slide caudally to **greater sciatic notch** (**piriformis** & medial **sciatic nerve**) → slide laterally toward **greater trochanter** over **superolateral posterior hip capsule**. |
| **IMA** | Inferomedial Acetabulum Block | `C5-2` Convex | Anteromedial oblique hip view (Scan 1: femoral head & superomedial acetabulum) → slide inferomedially (Scan 2) until femoral head recedes, framing **pectineus**, **obturator externus**, and **inferomedial acetabulum**. |

### 4. Whole-Skeleton CV, Anti-Bloom S25 Probe & Hybrid Webcam + WebXR ARCore 6-DoF
- **Flipped Ergonomic S25 Layout + Soft-White Anti-Bloom Markers (`src/aruco.ts`, `scripts/build_phone_companion.py`):** Controls (`Tare`, `Clutch`, `Freeze`, `Lock`) sit at the **TOP** under your gripping thumb while soft-white `#d4dae0` markers sit flush against the **BOTTOM** charging-port contact edge (`~6 mm` from skin contact) inside a dark bezel `#0b1016` so webcam auto-exposure never blows out the markers.
- **Primary `RelativeOrientationSensor` + Unit-Quaternion SLERP (`src/phoneProbe.ts`, `src/probe.ts`):** Runs `RelativeOrientationSensor({ frequency: 60, referenceFrame: 'screen' })` with `deviceorientation` fallback, filters on unit quaternions (`QuaternionSlerpFilter`), and decomposes upright (`60°–125°`) probe tilt linearly across the vertical axis without gimbal lockup.
- **`1280×720` Webcam Capture with `360×360` Native ROI & Yaw Drift Fusion:** Crops `360×360` around the last marker/hand at full 720p resolution (`2.7×` pixel scale, falling back to `640×360` only when lost) and uses dual-marker `estimatePhonePose` to continuously cancel gyroscope yaw drift.
- **Hybrid Webcam CV + Android Chrome WebXR ARCore 6-DoF (`🚀 6-DoF AR`):**
  - **Simultaneous Markers in AR (`👁 Markers` / `📷 Cam`):** Keeps `#d4dae0` anti-bloom ArUco markers active on screen during WebXR 6-DoF AR so laptop webcam CV compensates **Mode A (`asis_pubis`)** pelvis shifts in your chair and gently corrects optical drift (`🚀 WebXR+Cam 6-DoF`), seamlessly falling back to pure ARCore at any rear-camera angle—including behind your back for **posterior PHPN**.
  - **Mode B (`waist_tag`, moving hips):** Clip the printable **`3.5 cm` Waistband AR Tag** above Right ASIS (`🏷 3.5 cm AR Tag`) so ARCore `image-tracking` tracks 6-DoF probe pose directly relative to your moving pelvis.
- **Hang-Free 360° MediaPipe Full Worker (`src/poseWorker.ts`) & Aligned Pelvic Landmarks (`src/bodyScan.ts`):** Supports smooth `0° → 90° Lateral → 180° Posterior` rotation without nose occlusion stalls, aligns `Pubis` accurately to the superior pubic symphysis, and includes **`🔒 Lock Skeleton` (`[L]`)**, **`🧭 Aspect`** override (`Auto / Anterior / Lateral / Posterior`), and optional **Lap Calibration**.

---

## Quick Start & Controls

### Desktop Controls
- **Orbit vs. Move Probe (`[P]`):** Toggle between orbiting the 3D anatomy and dragging the ultrasound probe directly across the skin surface.
- **Rotate / Tilt Probe:** Right-drag or scroll wheel over the 3D probe, or use the **Slide / Shift / Rotate / Tilt / Rock / Pressure** sliders in the **`🎛 Controls`** tab.
- **Guided Procedural Sweeps:** Press **`▶`** on the bottom ultrasound sweep bar (or drag the scrubber) to step through each block's traditional sonographic scout sequence.

### Pairing Your Smartphone as a Physical USG Probe
1. Open the rightmost **`📱 Phone & Vision`** tab (or click **`📱 Phone Probe`** in the top bar).
2. Scan the desktop **Pairing QR** with your phone's camera (click the QR on desktop to enlarge to `300 px`), or open `sonopelvis_phone_probe.html` and tap **`📷 Scan Laptop QR`**.
3. On your phone: hold the upper half (top `.ctrl-deck`) and place the bottom charging-port edge (`#markerStage`) against your **Right Hip**; tap **`Enable Gyro`** + **`🔒 Lock Screen Touch`** (top-only shield never blocks the bottom markers) — or tap **`🚀 6-DoF AR`** on S25 Chrome for webcam-free WebXR tracking.
4. On your laptop: click **`📷 Start Body Cam`** (`1280×720` with `360×360` ROI). Once aligned, press **`🔒 Lock Skeleton` (`[L]`)** if desired so pelvic anatomy stays fixed while you scan.
5. **Keyboard Shortcuts while Scanning:**
   - **`[L]`** — Lock / Unlock synthesized body skeleton in place
   - **`[T]`** — Tare / zero gyroscope orientation at current probe angle
   - **`[Space]`** *(hold)* — Clutch (reposition hand/phone without moving virtual probe)
   - **`[P]`** — Toggle 3D Orbit / Move Probe mouse mode

---

## Project Structure & Local Build

```text
sonopelvis-v2/
├── index.html                    # Main WebGL2 3D + B-mode simulator shell
├── src/
│   ├── main.ts                   # 3D scene, UI controls, sweep player & render loop
│   ├── usSim.ts                  # 5-stage WebGL2 RF convolution B-mode ultrasound engine
│   ├── display.ts                # TGC, log compression, scan conversion & continuous HUD labels
│   ├── anatomy.ts / tissues.ts   # Meshopt GLB loader & acoustic tissue property table
│   ├── probe.ts                  # 6 clinical presets, sweeps & analytical decomposeProbeAngles
│   ├── poseWorker.ts             # Off-main-thread MediaPipe Full Web Worker + headless seeding
│   ├── bodyScan.ts               # 19-joint whole-skeleton lock & bottom-edge probe tip mapping
│   ├── aruco.ts                  # Soft-white #d4dae0 anti-bloom ArUco detector & 6-DoF PnP
│   ├── phoneProbe.ts             # Quaternion SLERP, 360px 720p ROI, WebXR ARCore 6-DoF & fusion
│   └── qr.ts                     # Zero-dependency SVG QR generator
├── public/
│   ├── models/                   # hip_v2.glb (154 structures) & hip_v2_manifest.json
│   ├── mediapipe/                # Local WASM runtime + pose_landmarker_full.task & lite.task
│   └── sonopelvis_phone_probe.html
├── scripts/
│   ├── build_phone_companion.py  # Builds flipped S25 WebXR + gyro companion & HTTPS drop zip
│   └── build_standalone.py       # Bundles entire 3D simulator + gzipped GLB into <10 MB single HTML
└── serve_https.py                # Optional zero-dependency offline LAN Wi-Fi HTTPS relay server
```

### Build From Source
```bash
npm install
npm run build

# Rebuild standalone smartphone USG probe HTML
python3 scripts/build_phone_companion.py

# Rebuild single-file offline 3D simulator (<10 MB dist/sonopelvis_v2.html)
python3 scripts/build_standalone.py
```

---

## Releases & Changelog

- **Latest Release:** [`v2.6.0`](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.6.0) *(linked directly by the live GitHub Pages HTML and `⬇ Save HTML` standalone bundle)*
- **All Tagged Versions:** <https://github.com/sgeoffreycctang/sonopelvis-v2/tags>
- **Detailed Release Notes:** See [**`CHANGELOG.md`**](./CHANGELOG.md)
