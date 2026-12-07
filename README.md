# SonoPelvis v2

Physics-based 3D hip sonoanatomy simulator with real-body Right-Hip webcam recognition (MediaPipe PoseLandmarker) and 60 Hz smartphone IMU probe fusion.

## Live HTTPS Links (GitHub Pages)
- **Desktop 3D Simulator (Fast CDN):** https://sgeoffreycctang.github.io/sonopelvis-v2/
- **Standalone Single-File Simulator:** https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_v2.html
- **Smartphone USG Probe Companion (HTTPS Gyro & Camera):** https://sgeoffreycctang.github.io/sonopelvis-v2/sonopelvis_phone_probe.html

## Build Locally
```bash
npm install
python3 scripts/build_phone_companion.py
python3 scripts/build_standalone.py
```
