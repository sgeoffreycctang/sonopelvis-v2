# Changelog

All notable changes to **SonoPelvis v2** are documented in this file.  
Live HTML builds ([Web Simulator](https://sgeoffreycctang.github.io/sonopelvis-v2/), [Standalone `sonopelvis_v2.html`](https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_v2.html), and [Phone Probe `sonopelvis_phone_probe.html`](https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_phone_probe.html)) always track the **latest tagged release**, while earlier milestones remain accessible via [GitHub Tags](https://github.com/sgeoffreycctang/sonopelvis-v2/tags).

---

## [v2.6.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.6.0) — 2026-12-08 *(Latest Release)*

### Hybrid Webcam + WebXR 6-DoF AR Fusion, Hang-Free 180° Posterior Rotation & Superior Pubic Symphysis Fix

#### Added & Improved
- **Hybrid Webcam CV + WebXR ARCore 6-DoF Fusion (`src/phoneProbe.ts`, `scripts/build_phone_companion.py`, `src/bodyScan.ts`):**
  - Added an interactive **`👁 Markers` / `📷 Cam`** toggle inside the WebXR ARCore HUD (default ON so the `#d4dae0` anti-bloom ArUco markers stay visible on the S25 screen while the rear camera runs ARCore VIO simultaneously).
  - Fused live laptop webcam skeleton pelvis-shift tracking into **Mode A (`asis_pubis`)** so sliding or leaning in a chair automatically compensates room-space ARCore coordinates (`xrWebcamPelvisShiftModel`) without needing a paper waistband tag, while gently blending complementary ArUco optical drift correction whenever the markers are in webcam view (`🚀 WebXR+Cam 6-DoF`).
- **Hang-Free 0° → 90° Lateral → 180° Posterior Rotation & `🧭 Aspect` Override (`src/poseWorker.ts`, `src/bodyScan.ts`, `src/phoneProbe.ts`):**
  - Updated `isBiomUpright` in the Web Worker to support `90°` lateral profile and `180°` posterior shoulder overlap without failing horizontal span checks, and bounded/throttled `detectHeadlessTorso` (`<= 2` collar passes with `420 ms` cooldown cache) to eliminate multi-pass WASM stalls during back turns.
  - Added nose-less posterior disambiguation using bilateral shoulder/hip crossing and rotation continuity even when the user's face is occluded or cropped off above the frame, lateral-profile axial torso scale preservation, and a **`🧭 Aspect: Auto / Anterior / Lateral / Posterior`** override chip in `Phone & Vision`.
- **True Superior Pubic Symphysis & Pelvis Vertical Calibration (`src/bodyScan.ts`, `src/phoneProbe.ts`):**
  - Introduced `BLAZEPOSE_HIP_MODEL_Y = -0.0060` to account for BlazePose 2D hip landmarks sitting at the trochanteric/low-inguinal line rather than the femoral head center, refined `MODEL_PUBIS_2D` (`y = -0.0080`) to the superior pubic symphysis / pubic crest, and updated torso-to-shoulder synthesis ratios (`MODEL_TORSO_M = 0.415`, `MODEL_SHOULDER_SPAN_M = 0.310`) so `Pubis` and medial groin projections align accurately with clinical anatomy.

---

## [v2.5.1](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.5.1) — 2026-12-08

### Singularity-Free Upright Probe Tilting (`0°–125°`) for 60 Hz IMU & WebXR ARCore 6-DoF

#### Fixed & Improved
- **Eliminated 90° Vertical Gimbal Dead-Zone & Auto-Zeroed Upright IMU Tilt (`src/phoneProbe.ts`, `scripts/build_phone_companion.py`):**
  - Replaced `asin(clamp(vBeam.z, -0.99, 0.99))` and `-atan2(vNegX.z, vScreen.z)` with full-circle `atan2(vBeam.z, vScreen.z)` pitch and `signedDenom` roll decomposition so holding the smartphone upright (`60°–120°`) responds linearly (`1:1`) across the vertical axis with zero folding or `0/0` lockup.
  - Auto-initialized `bodyRotOffset`, `bodyTiltOffset`, and `bodyBeamRefYaw` on the first IMU packet (and on the mobile HUD readout) so upright grips start centered at `0°` tilt immediately without pinning to `-45°`.
- **Fixed WebXR ARCore 6-DoF Upright Tilting & Radial Contact Raycast (`src/phoneProbe.ts`):**
  - Added radial-first skin raycasting in `handleXr6Dof` so fanning an upright phone pivots smoothly on the skin contact point instead of skimming off down the thigh.
  - Corrected phone lateral orientation vector (`-X_phone` = Medial `+lat`, `+X_phone` orange notch = Lateral `-lat`) and replaced un-tared `beamEff.dot(baseBeam) < 0.05` clipping (`tilt = 0°`) / `-65°` saturation with singularity-free tangent-plane fanning decomposition anchored automatically on calibration (`Tap 2` / tag lock) and re-zeroed on `Tare` and `Clutch` release.

---

## [v2.5.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.5.0) — 2026-12-08

### Flipped S25 Anti-Bloom Probe UI, Screen-Referenced Quaternion SLERP, 720p `360×360` ROI & WebXR ARCore 6-DoF

#### Added & Changed
- **Priority 1 — Flipped Ergonomic Phone UI Layout & Soft-White Anti-Bloom Markers (`scripts/build_phone_companion.py`, `src/phoneProbe.ts`, `src/style.css`, `src/aruco.ts`, `src/bodyScan.ts`):**
  - Moved `.ctrl-deck` (`Tare`, `Clutch`, `Freeze`, `Lock`) to the **TOP** of the smartphone screen and flush-anchored `#markerStage` against the **BOTTOM** charging-port edge (`~6 mm` skin contact offset matching `bodyScan.ts`).
  - Changed `#touchLockShield` to cover ONLY the top interactive control deck so thumb grip and lock screen never obstruct optical ArUco markers at the bottom edge.
  - Replaced pure `#ffffff` marker fill with soft-white **`#d4dae0`** inside dark bezel `#0b1016` so webcam auto-exposure does not blow out markers.
- **Priority 2 — Primary `RelativeOrientationSensor` + Unit-Quaternion SLERP (`scripts/build_phone_companion.py`, `src/phoneProbe.ts`, `src/probe.ts`):**
  - Started `new RelativeOrientationSensor({ frequency: 60, referenceFrame: 'screen' })` first, falling back cleanly to `deviceorientation` if unavailable.
  - Replaced scalar Euler `OneEuroFilter` on IMU angles with `QuaternionSlerpFilter` on unit quaternions (plus vertical-beam gimbal yaw guard), eliminating `±180°` wraparound whip, and removed redundant duplicate lerps in `ProbePose.setBodySurfacePose`.
- **Priority 3 — `1280×720` Webcam Capture with `360×360` Native ROI & Optical Yaw Drift Fix (`src/phoneProbe.ts`):**
  - Upgraded `startWebcam` to `1280×720` and implemented `detectMarkersRoiFirst` to search a native `360×360` ROI crop centered on the last detected marker/hand (`2.7×` pixel scale), falling back to decimated `640×360` full-frame only when lost.
  - Enabled dual-marker `estimatePhonePose` inside `processBodyFrame` to gently cancel gyro yaw drift whenever both markers are visible.
- **Priority 4 — Webcam-Free Android Chrome WebXR ARCore 6-DoF Mode (`scripts/build_phone_companion.py`, `src/phoneProbe.ts`):**
  - Added `🚀 6-DoF AR` toggle inside `sonopelvis_phone_probe.html` supporting **Mode A (`asis_pubis`)** 2-tap local pelvic registration (working at any orientation including behind the back for posterior **PHPN**) and **Mode B (`waist_tag`)** `3.5 cm` ARCore `image-tracking` moving-hip mode (`🏷 3.5 cm AR Tag` printable modal on desktop), streaming millimeter 3D position, quaternion orientation, and inward tissue compression (`pose.press`).

---

## [v2.4.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.4.0) — 2026-12-08

### Whole-Skeleton Biomechanical Lock, Off-Thread Vision Worker & Smooth 60 Hz USG Probe Motion

#### Added
- **Dedicated Off-Main-Thread Vision Web Worker (`src/poseWorker.ts`):**
  - Upgraded body pose tracking to `pose_landmarker_full.task` running inside an inline Classic Web Worker (`PoseWorkerClient`) with zero-copy `ImageBitmap` transfer and backpressure (`~22 Hz` max submit rate), eliminating main-thread UI stalls (`0 ms` main-thread AI blocking).
  - Added strict biomechanical upright pose validation (`isBiomUpright`) and automatic top-letterbox neckline seeding (`detectHeadlessTorso` with multi-anchor collar evaluation) so close-up torso/groin webcam framing that crops the user's head never hallucinates upside-down chest or sideways forearm landmarks.
- **19-Joint Whole-Skeleton Synthesis & Kinematic Lock (`src/bodyScan.ts`):**
  - Synthesizes a coupled 19-landmark anatomical skeleton (`head`, `neck`, `sternum`, `umbilicus`, `pelvisMid`, `r/lShoulder`, `r/lElbow`, `r/lWrist`, `r/lHand`, `r/lHip`, `r/lAsis`, `pubis`, `rTrochanter`, `r/lKnee`) rendered live in `drawBodyAROverlay`.
  - Multi-ruler anatomical scale fusion combining shoulder girdle, axial torso, inter-hip, and femoral lengths (`68%` observed hips + `32%` shoulder-spine kinematic prior).
  - Kinematic jump/outlier gate holds the locked skeleton steadily for up to `12 s` across hand/phone self-occlusion and requires `8` consistent frames before re-anchoring to a new user position.
  - **`🔒 Lock Skeleton` (`[L]`) Toggle Button (`#ppLockSkelBtn`):** Allows freezing the synthesized body skeleton 100% in place once aligned so pelvic anatomy never shifts while scanning.
  - Native-resolution `320×320` ArUco ROI boost around the scanning hand/hip when webcam video resolution is `>= 960×720`.
- **GitHub Documentation & Release Linking:**
  - Added comprehensive project introduction in `README.md`, full release history in `CHANGELOG.md`, clickable `v2.4.0` latest-release header badge (`#verBadge`), and direct `⬇ Save HTML` latest standalone HTML download on the hosted web app.

#### Improved & Fixed
- **60/120 Hz Anti-Jitter USG Probe Smoothing (`src/phoneProbe.ts`, `src/bodyScan.ts`, `src/probe.ts`):**
  - Added cascaded 2D/3D low-jitter `OneEuroFilter` tuning, 3D skin-surface normal filtering, a `0.36 m/s` physiological hand-speed slew clamp, a `< 0.22 mm` stationary deadband (`< 0.18 mm` max tremor jitter), and frame-rate-independent exponential damping (`stepSmoothBodyPose`) between 30 Hz webcam frames.
  - Gated `processFrame` canvas readback to new video frames (`~30 Hz`) to eliminate redundant CPU/GPU readbacks on 120 Hz ProMotion displays.
  - Updated pelvic-workspace hand selector to reject raised keyboard/mouse arms (`yRelM > 0.22 m`) while supporting both ipsilateral right-hand and contralateral left-hand groin scanning, and ensured ipsilateral elbow/wrist chains swap cleanly alongside L/R shoulders.

---

## [v2.3.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.3.0) — 2026-12-08

### Resilient Computer Vision, Multi-Crop QR Pairing & Physical USG Transducer Mobile App

#### Added
- **Physical USG Transducer Smartphone UI (`scripts/build_phone_companion.py`, `public/sonopelvis_phone_probe.html`):**
  - Redesigned the mobile companion to mimic a real curvilinear ultrasound probe with a curved **Acoustic Lens / Footprint Contact Cap** at the charging-port edge, a physical **橙 Lateral Marker** edge rail, and a live `ROT / TILT / ROCK` inclinometer.
- **Dual-Engine Screen Wake Lock & High-Brightness Lock:**
  - Combines `navigator.wakeLock.request('screen')` (with automatic `visibilitychange` re-acquisition) and a continuous silent MP4 `NoSleep` fallback engine plus a pure-white high-contrast beacon backdrop so mobile screens never dim or time out during scanning.
- **1.2s Hold-to-Unlock Accidental-Touch Lock Shield:**
  - Full-screen touch lock (`🔒 Lock Screen Touch` + auto-lock prompt once paired) blocks accidental palm/thumb taps on `Tare`, `Freeze`, `Grip`, or `Pair` while keeping 60 Hz gyroscope streaming and the optical ArUco beacon active.
- **Multi-Crop + Native `BarcodeDetector` Mobile QR Scanner & Enlarged Desktop QR Modal:**
  - Upgraded mobile camera/photo QR decoding to combine native OS `BarcodeDetector` with multi-scale centered/quadrant `jsQR` passes, and made the desktop Pairing QR click-to-enlarge (`300 px` modal).

#### Improved & Fixed
- **3-Pass Anti-Bloom / Glare ArUco Fiducial Detector (`src/aruco.ts`):**
  - Added bright-screen OLED/LCD bloom threshold pass, `2×` center-ROI upsampling for small distant markers (`10×10 px`), relaxed screen-glare contrast gates, and seamless optical fiducial 6-DoF fallback in Body Self-Scan mode.
- **Seated & Occluded Pelvis Recovery:**
  - Added upper-body pelvis synthesis when seated at a laptop desk, single-hip self-occlusion completion when the scanning hand covers the right groin, and WebRTC keepalive (`ping/pong`) auto-reconnect.

---

## [v2.2.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.2.0) — 2026-12-08

### Traditional Procedural Ultrasound Block Sequences & View-First Defaults

#### Changed
- **Clinically Representative Traditional Sweep Sequences (`src/probe.ts`, `src/main.ts`):**
  - Reviewed and rebuilt all 6 guided procedural sweep sequences (**PENG**, **I-FICB**, **S-FICB**, **IA Hip**, **PHPN**, **IMA**) to follow traditional clinical sonographic scout pathways (e.g., ASIS → AIIS → medial rotation onto AIIS–IPE groove for PENG; posterior ilium → greater sciatic notch / piriformis / sciatic nerve → lateral slide toward greater trochanter for PHPN; oblique femoral head Scan 1 → inferomedial acetabulum Scan 2 for IMA).
- **Optional Needle & Injectate Dynamics (Off by Default):**
  - Kept focus on sonographic view acquisition by defaulting **Block Needle** (`#needleOn`) and **Injectate** (`0 mL`) to **off**, preserving interactive needle advancement and hydrodissection simulation as an optional toggle in `🎛 Controls`.

---

## [v2.1.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.1.0) — 2026-12-07

### Anatomical Parity, 3D Layer Ergonomics, Continuous Annotations & Docked Vision Tab

#### Added & Changed
- **Rightmost `📱 Phone & Vision` Sidebar Tab (`index.html`, `src/main.ts`, `src/style.css`):**
  - Moved the QR pairing card and webcam AR vision overlay into a dedicated rightmost sidebar tab (`🎛 Controls` | `📱 Phone & Vision`) so they never obscure the central B-mode sonoanatomy display.
- **Toggleable `✂ Cross-Section Cut` & `☑ Select All` / `✕ Clear All` Layers:**
  - Made the 3D scan-plane cutaway slice an explicit toggle (off by default so half the pelvis is not removed while scanning) and added `Select All` / `Clear All` buttons for 3D anatomical layer groups.
- **Continuous Real-Time B-Mode Annotations (`src/display.ts`, `src/main.ts`):**
  - Removed probe-motion debounce hiding so right-sided sonographic structure labels update and track continuously while sliding, tilting, or rotating the probe.

#### Fixed
- **Front-Facing Webcam Right/Left Hip Parity (`src/bodyScan.ts`, `src/phoneProbe.ts`):**
  - Corrected unmirrored front-facing webcam L/R coordinate parity so the user's physical **Right Hip** is consistently recognized as the Right Hip, and added a persistent `⇄ Swap L/R Hip` override for pre-mirrored webcam drivers.
- **Disabled Jittery Auto-Probe Pressure:**
  - Disabled automatic webcam-driven subcutaneous pressure modulation during Body Self-Scan to eliminate vertical B-mode compression jitter.

---

## [v2.0.0](https://github.com/sgeoffreycctang/sonopelvis-v2/releases/tag/v2.0.0) — 2026-12-07

### Initial SonoPelvis v2 Release

#### Added
- **5-Stage WebGL2 Physically-Based Ultrasound Simulator (`src/usSim.ts`, `src/display.ts`):** Real-time RF scatter, specular reflection, cumulative two-way attenuation/shadowing, lateral PSF, Gabor pulse speckle, TGC, and convex/linear scan conversion.
- **154-Structure 3D Hip & Pelvis Anatomical Model (`public/models/hip_v2.glb`):** Meshopt-compressed 3D atlas with 23 bony landmarks and acoustic tissue impedance/attenuation mappings.
- **6-DoF Smartphone Probe + Webcam Tracking (`src/phoneProbe.ts`, `src/bodyScan.ts`, `src/aruco.ts`):** MediaPipe Right-Hip Body Self-Scan, `4×4` Dual-Marker ArUco optical pose estimation, and 60 Hz smartphone IMU fusion via PeerJS WebRTC, LAN HTTPS (`serve_https.py`), and `BroadcastChannel`.
- **Single-File Offline Builder (`scripts/build_standalone.py`):** Packages the complete 3D simulator, shaders, and gzipped anatomical GLB into a single `< 10 MB` offline HTML file (`sonopelvis_v2.html`).
