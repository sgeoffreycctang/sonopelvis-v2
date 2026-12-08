#!/usr/bin/env python3
"""Build standalone Smartphone Companion Probe HTML (sonopelvis_phone_probe.html).

Inlines minified jsQR (multi-crop + BarcodeDetector camera QR scanner) + PeerJS (WebRTC
direct laptop pairing with keepalive & auto-reconnect) + anti-glare 8.4x19.4 Dual-Marker
ArUco SVG + 60 Hz W3C ZXY quaternion gyroscope + Dual-Engine Screen Wake Lock / NoSleep +
1.2s Hold-to-Unlock Accidental-Touch Lock Shield inside a physical USG Transducer UI.

Usage:
  python3 scripts/build_phone_companion.py [extra_out.html]
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

with tempfile.TemporaryDirectory() as tmp:
    jsqr_min_path = Path(tmp) / "jsqr.min.js"
    subprocess.run(
        [
            "npx",
            "rolldown",
            str(ROOT / "node_modules/jsqr/dist/jsQR.js"),
            "--format",
            "iife",
            "--name",
            "jsQR",
            "--minify",
            "-o",
            str(jsqr_min_path),
        ],
        cwd=ROOT,
        check=True,
    )
    jsqr_js = jsqr_min_path.read_text(encoding="utf-8").replace("</script", "<\\/script")

peerjs_js = (ROOT / "node_modules/peerjs/dist/peerjs.min.js").read_text(encoding="utf-8").replace("</script", "<\\/script")

PAT_0 = [1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0]
PAT_1 = [0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1]


def build_dual_marker_svg() -> str:
    parts = [
        '<svg id="ctrlMarkerCard" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8.4 19.4" shape-rendering="crispEdges">',
        '<rect width="8.4" height="19.4" rx="0.35" fill="#ffffff"/>',
        '<rect x="1.2" y="1.2" width="6" height="6" fill="#000000"/>',
        '<rect x="1.2" y="12.2" width="6" height="6" fill="#000000"/>',
    ]
    for r in range(4):
        for c in range(4):
            if PAT_0[r * 4 + c] == 0:
                parts.append(f'<rect x="{2.2 + c:.1f}" y="{2.2 + r:.1f}" width="1" height="1" fill="#ffffff"/>')
            if PAT_1[r * 4 + c] == 0:
                parts.append(f'<rect x="{2.2 + c:.1f}" y="{13.2 + r:.1f}" width="1" height="1" fill="#ffffff"/>')
    parts.append("</svg>")
    return "".join(parts)


DUAL_MARKER_SVG = build_dual_marker_svg()

HTML_TEMPLATE = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
  <meta name="description" content="SonoPelvis C5-2 Smartphone Ultrasound Transducer Companion with 60 Hz Gyroscope, Optical Fiducial Beacon, Screen Wake-Lock, and Touch-Lock Shield." />
  <link rel="icon" href="data:," />
  <title>SonoPelvis USG Transducer Probe</title>
  <style>
    :root {
      color-scheme: dark;
      --housing-deep: #0b1016;
      --housing-mid: #151e28;
      --housing-hi: #202c3a;
      --bezel-line: #2d3d4f;
      --marker-orange: #ff8a3d;
      --marker-orange-deep: #d95d12;
      --lens-cyan: #5ec2ff;
      --awake-green: #4ce896;
      --lock-amber: #ffbe4d;
      --txt-main: #edf3f9;
      --txt-mute: #93a8bd;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      background: var(--housing-deep); color: var(--txt-main);
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      touch-action: manipulation; user-select: none; -webkit-user-select: none;
    }

    /* Sculpted Physical Ultrasound Probe Shell */
    .probe-shell {
      position: fixed; inset: 0;
      display: flex; flex-direction: column;
      background:
        radial-gradient(120% 60% at 50% 42%, #1d2836 0%, #111821 62%, #0a0e14 100%);
    }
    .probe-shell.bright-boost .probe-beacon-card {
      box-shadow: 0 0 0 3px #ffffff, 0 8px 26px rgba(0, 0, 0, 0.65);
    }

    /* 1. Top Strain-Relief Cable Collar */
    .probe-collar {
      flex: 0 0 auto;
      background: linear-gradient(180deg, #0b1017 0%, #141d27 100%);
      border-bottom: 1px solid var(--bezel-line);
      padding: calc(4px + env(safe-area-inset-top, 0px)) 8px 7px;
      display: flex; flex-direction: column; gap: 6px;
      z-index: 5;
    }
    .cable-neck {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      font-size: 9px; font-weight: 700; letter-spacing: 0.14em; color: #7e95ac;
      text-transform: uppercase;
    }
    .cable-ribs {
      width: 42px; height: 6px; border-radius: 3px;
      background: repeating-linear-gradient(90deg, #273647 0 4px, #121922 4px 7px);
      border: 1px solid #33465b;
    }
    .collar-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0;
    }
    .probe-model-title {
      margin: 0; font-size: 11.5px; font-weight: 800; letter-spacing: 0.02em; color: #e5effa;
      white-space: nowrap; flex-shrink: 0;
    }
    .collar-pills {
      display: flex; align-items: center; gap: 4px; flex-wrap: nowrap; min-width: 0;
    }
    .ctrl-pill {
      padding: 4px 7px; border-radius: 999px; background: #19232f; color: #abc0d4;
      font: 700 10px/1.1 Inter, system-ui, sans-serif; border: 1px solid #2d3e52;
      cursor: pointer; white-space: nowrap; max-width: 118px; overflow: hidden; text-overflow: ellipsis;
    }
    .ctrl-pill.ok { background: #0e3622; border-color: #278052; color: #69f2a8; }
    .ctrl-pill.warn { background: #3b2710; border-color: #966223; color: #ffd089; }
    .awake-pill {
      padding: 4px 7px; border-radius: 999px; background: #16241e; border: 1px solid #264d3b;
      color: #82dcb0; font: 700 10px/1.1 Inter, system-ui, sans-serif; cursor: pointer; white-space: nowrap; flex-shrink: 0;
    }
    .awake-pill.on { background: #0f3824; border-color: #2c8f5c; color: #6bf5ab; }
    .collar-lock-btn {
      padding: 4px 7px; border-radius: 999px; background: #2b2112; border: 1px solid #7d5923;
      color: #ffd07a; font: 700 10px/1.1 Inter, system-ui, sans-serif; cursor: pointer; white-space: nowrap; flex-shrink: 0;
    }

    .pair-controls { display: grid; grid-template-columns: 1.2fr 0.95fr auto; gap: 6px; align-items: center; }
    .pair-controls[hidden] { display: none !important; }
    .scan-btn {
      padding: 8px 8px; border-radius: 8px; border: 1px solid var(--marker-orange);
      background: var(--marker-orange); color: #1b0d02; font: 800 11.5px/1.1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .room-inp {
      width: 100%; padding: 7px 6px; border-radius: 8px; border: 1px solid #314459;
      background: #090e14; color: #ffffff; font: 800 12px/1.1 monospace;
      text-transform: uppercase; letter-spacing: 0.12em; text-align: center;
    }
    .link-btn {
      padding: 8px 11px; border-radius: 8px; border: 1px solid #3c82ba;
      background: #18354d; color: #c4e6ff; font: 700 11.5px/1.1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .pair-note { font-size: 10px; color: #91a8bf; line-height: 1.32; }
    .pair-note[hidden] { display: none !important; }

    /* 2. Sculpted Transducer Body with Lateral Marker Notch & Medial Grip Ribs */
    .probe-body {
      flex: 1 1 auto; min-height: 0;
      display: flex; flex-direction: row;
      position: relative; overflow: hidden;
    }
    .probe-shell.body-grip .probe-body { flex-direction: row-reverse; }

    /* Physical-Edge Orientation Marker Ridge (matches 3D probe orange dot!) */
    .probe-marker-rail {
      width: 26px; flex-shrink: 0;
      background: linear-gradient(180deg, #2a190d 0%, #3d210d 35%, #e86c1a 50%, #ff9447 72%, #d95d12 100%);
      border-right: 1px solid rgba(255, 174, 112, 0.45);
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: 10px 0 12px; position: relative;
      box-shadow: inset -2px 0 6px rgba(0, 0, 0, 0.45);
    }
    .probe-shell.body-grip .probe-marker-rail {
      border-right: 0;
      border-left: 1px solid rgba(255, 174, 112, 0.5);
      box-shadow: inset 2px 0 6px rgba(0, 0, 0, 0.45);
    }
    .marker-led {
      width: 11px; height: 11px; border-radius: 50%;
      background: #ffb378; border: 2px solid #231003;
      box-shadow: 0 0 10px #ff8a3d;
    }
    .marker-rail-text {
      writing-mode: vertical-rl; transform: rotate(180deg);
      font: 900 10.5px/1 Inter, system-ui, sans-serif;
      letter-spacing: 0.15em; color: #fff5ec;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.75);
      white-space: nowrap;
    }
    .probe-shell.body-grip .marker-rail-text { transform: none; }
    /* Raised tactile orientation notch bump near transducer head */
    .marker-notch-bump {
      width: 16px; height: 34px; border-radius: 8px;
      background: linear-gradient(180deg, #ffd2ad 0%, #ff8a3d 45%, #9e3d04 100%);
      border: 1.5px solid #2b1202;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
    }

    /* Opposing Ergonomic Molded Grip Ribs (Medial side) */
    .probe-grip-rail {
      width: 16px; flex-shrink: 0;
      background: linear-gradient(180deg, #10161e 0%, #18212c 50%, #10161e 100%);
      border-left: 1px solid #233040;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px;
      padding: 12px 0;
    }
    .probe-shell.body-grip .probe-grip-rail {
      border-left: 0; border-right: 1px solid #233040;
    }
    .grip-rib {
      width: 9px; height: 14px; border-radius: 4px;
      background: linear-gradient(180deg, #273545 0%, #0e141c 100%);
      border: 1px solid #314255;
    }

    /* Center Sculpted Probe Face */
    .probe-face {
      flex: 1 1 auto; min-width: 0; min-height: 0;
      display: flex; flex-direction: column;
      padding: 6px 8px 6px; gap: 6px;
    }
    .probe-orient-strip {
      flex: 0 0 auto;
      display: flex; align-items: center; justify-content: space-between;
      padding: 3px 8px; border-radius: 7px;
      background: rgba(13, 19, 27, 0.86); border: 1px solid #263546;
      font-size: 9.5px; font-weight: 800; letter-spacing: 0.08em;
    }
    .probe-shell.body-grip .probe-orient-strip { flex-direction: row; }
    .probe-shell:not(.body-grip) .probe-orient-strip { flex-direction: row-reverse; }
    .orient-med { color: #8ba3bc; }
    .orient-lat { color: #ff9d5c; display: inline-flex; align-items: center; gap: 4px; }

    /* Recessed Anti-Glare Optical Beacon Window */
    .probe-window {
      flex: 1 1 auto; min-height: 0;
      background: linear-gradient(180deg, #0b1016 0%, #121a24 100%);
      border: 1.5px solid #2b3b4e; border-radius: 16px;
      padding: 7px;
      display: flex; align-items: center; justify-content: center;
      position: relative; overflow: hidden;
      box-shadow: inset 0 3px 10px rgba(0, 0, 0, 0.72);
    }
    .probe-beacon-card {
      height: 100%; max-height: 100%; max-width: 100%;
      aspect-ratio: 8.4 / 19.4;
      background: #ffffff; border-radius: 8px;
      padding: 3px;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
    }
    .probe-beacon-card[hidden] { display: none !important; }
    .probe-beacon-card svg {
      width: 100%; height: 100%; display: block;
    }

    /* Touch Gimbal Fallback inside Probe Window */
    .touch-pad {
      width: 100%; height: 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      position: relative; touch-action: none;
    }
    .touch-pad[hidden] { display: none !important; }
    .tp-grid {
      width: min(60vw, 210px); height: min(60vw, 210px); border-radius: 50%;
      border: 1.5px dashed #3d5b7a; position: relative;
      display: flex; align-items: center; justify-content: center;
      background: radial-gradient(circle, #182738 0%, #0d141d 100%);
    }
    .tp-grid::before, .tp-grid::after {
      content: ""; position: absolute; background: rgba(125, 175, 225, 0.22);
    }
    .tp-grid::before { width: 100%; height: 1px; }
    .tp-grid::after { width: 1px; height: 100%; }
    .tp-puck {
      width: 36px; height: 36px; border-radius: 50%; background: var(--marker-orange);
      box-shadow: 0 0 14px rgba(255, 138, 61, 0.65); border: 2px solid #fff3e8;
      position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
      pointer-events: none;
    }
    .tp-caption { margin-top: 7px; font-size: 10px; color: #9ab2c9; text-align: center; line-height: 1.25; }

    /* Live Beam Inclinometer Bar */
    .probe-inclinometer {
      flex: 0 0 auto;
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      padding: 4px 9px; border-radius: 8px;
      background: #0d131b; border: 1px solid #253445;
      font-size: 10.5px;
    }
    .ctrl-room { color: #9ab0c5; font-weight: 700; }
    .ctrl-room b { color: #ffffff; font-family: monospace; letter-spacing: 0.08em; }
    .ctrl-angles { font-family: monospace; font-weight: 700; color: #7ec8ff; }

    /* Sealed Medical Membrane Keypad */
    .probe-keypad {
      flex: 0 0 auto;
      display: flex; flex-direction: column; gap: 6px;
      transition: opacity 0.18s ease;
    }
    .probe-shell.is-locked .probe-keypad {
      opacity: 0.25;
      filter: saturate(0.5);
    }
    .ctrl-thumb-row {
      display: grid; grid-template-columns: 1fr 1.15fr 0.92fr; gap: 6px;
    }
    .ctrl-big {
      padding: 10px 6px; border-radius: 10px; border: 1px solid #324559; background: #192431;
      color: #edf4fc; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 2px; cursor: pointer; text-align: center;
      box-shadow: 0 2px 0 rgba(0, 0, 0, 0.45);
    }
    .ctrl-big b { font-size: 12px; line-height: 1.15; }
    .ctrl-big small { font-size: 9.5px; color: #9db3c8; line-height: 1.1; }
    .ctrl-big.tare { background: #152b3e; border-color: #3872a3; }
    .ctrl-big.tare.flash { background: #49b6ff; color: #08131c; }
    .ctrl-big.clutch { background: #281c12; border-color: #825027; }
    .ctrl-big.clutch.held { background: var(--marker-orange); border-color: var(--marker-orange); color: #1a0c02; }
    .ctrl-big.clutch.held small { color: #361c05; }
    .ctrl-big.lock-key { background: #292112; border-color: #8f6724; color: #ffe2a4; }
    .ctrl-big.lock-key small { color: #d8b774; }
    .ctrl-big.lock-key.ready-pulse { border-color: #ffbe4d; box-shadow: 0 0 0 1px rgba(255, 190, 77, 0.35); }

    .ctrl-btn-row { display: grid; grid-template-columns: 1.15fr 0.95fr 1fr 0.9fr; gap: 5px; }
    .ctrl-btn {
      padding: 8px 4px; border-radius: 8px; border: 1px solid #2d3d4f; background: #16202b;
      color: #dbe7f3; font: 700 11px/1.1 Inter, system-ui, sans-serif; cursor: pointer;
      white-space: nowrap;
    }
    .ctrl-btn.acc { background: #17334b; border-color: #3a80b8; color: #c2e5ff; }
    .ctrl-btn.active { background: var(--marker-orange); border-color: var(--marker-orange); color: #190d03; }

    /* 3. Bottom Curved Acoustic Lens / Footprint Contact Cap */
    .probe-footprint {
      flex: 0 0 auto;
      background: linear-gradient(180deg, #162230 0%, #1e3348 52%, #294966 100%);
      border-top: 2px solid #4d88b8;
      border-radius: 18px 18px 0 0;
      padding: 5px 10px calc(7px + env(safe-area-inset-bottom, 0px));
      display: flex; flex-direction: column; align-items: center; gap: 2px;
      box-shadow: 0 -4px 14px rgba(0, 0, 0, 0.5);
      z-index: 5;
    }
    .footprint-array-svg {
      width: min(78vw, 270px); height: 15px; display: block;
    }
    .footprint-title {
      font: 900 10.5px/1.2 Inter, system-ui, sans-serif;
      letter-spacing: 0.07em; color: #d6eeff; text-align: center;
    }
    .footprint-sub {
      font: 600 9.5px/1.15 Inter, system-ui, sans-serif;
      color: #9bc7e6; text-align: center;
    }

    /* 4. Full-Screen Accidental-Touch Lock Shield */
    .touch-lock-shield {
      position: fixed; inset: 0; z-index: 45;
      touch-action: none;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: calc(7px + env(safe-area-inset-top, 0px)) 12px calc(78px + env(safe-area-inset-bottom, 0px));
      background: linear-gradient(180deg, rgba(10, 14, 20, 0.98) 0%, rgba(10, 14, 20, 0.94) 56px, rgba(10, 14, 20, 0.0) 74px);
    }
    .touch-lock-shield[hidden] { display: none !important; }
    .unlock-pill {
      position: relative; overflow: hidden;
      display: flex; align-items: center; gap: 9px;
      padding: 10px 18px; border-radius: 999px;
      background: rgba(20, 27, 36, 0.98);
      border: 1.5px solid var(--lock-amber);
      color: #ffe3a8; font: 800 12px/1.1 Inter, system-ui, sans-serif;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.75);
      cursor: pointer; touch-action: none;
    }
    .unlock-fill {
      position: absolute; left: 0; top: 0; bottom: 0; width: 0%;
      background: rgba(255, 190, 77, 0.36);
      pointer-events: none;
      transition: width 0.04s linear;
    }
    .unlock-pill span { position: relative; z-index: 1; }
    .lock-footer-badge {
      padding: 6px 14px; border-radius: 999px;
      background: rgba(11, 17, 24, 0.94); border: 1px solid #445a72;
      color: #c2d7ec; font: 700 10.5px/1.2 Inter, system-ui, sans-serif;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.65);
      pointer-events: none; white-space: nowrap;
    }

    /* Toast notification */
    .probe-toast {
      position: fixed; left: 50%; top: 62px; transform: translateX(-50%);
      z-index: 60; padding: 7px 14px; border-radius: 999px;
      background: rgba(13, 24, 34, 0.95); border: 1px solid #3c78a8;
      color: #d8eeff; font: 700 11px/1.2 Inter, system-ui, sans-serif;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.6); pointer-events: none;
      white-space: nowrap;
    }
    .probe-toast[hidden] { display: none !important; }

    /* Camera QR Scanner Modal */
    .qr-modal {
      position: fixed; inset: 0; z-index: 70; background: rgba(7, 11, 16, 0.95);
      display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 16px; gap: 12px;
    }
    .qr-modal[hidden] { display: none !important; }
    .qr-viewbox {
      width: min(86vw, 330px); height: min(86vw, 330px); border-radius: 16px; overflow: hidden;
      border: 2px solid var(--marker-orange); position: relative; background: #000;
    }
    .qr-viewbox video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .qr-reticle {
      position: absolute; inset: 20%; border: 2.5px dashed rgba(103, 240, 166, 0.9);
      border-radius: 12px; pointer-events: none;
      box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.26);
    }
    .qr-status { font-size: 12px; color: #d0e0ef; text-align: center; max-width: 320px; line-height: 1.38; }
    .qr-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    .qr-photo-btn {
      padding: 10px 14px; border-radius: 9px; border: 1px solid #3a80b8;
      background: #18344c; color: #bfe4ff; font: 700 13px/1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .qr-close {
      padding: 10px 20px; border-radius: 9px; border: 1px solid #3c4f63;
      background: #1b2632; color: #fff; font: 600 13px/1 Inter, system-ui, sans-serif; cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="ctrlShell" class="probe-shell body-grip">
    <!-- Top Strain-Relief Cable Boot & Status Collar -->
    <header class="probe-collar">
      <div class="cable-neck" aria-hidden="true">
        <span>▲ CABLE END</span>
        <span class="cable-ribs"></span>
        <span>C5-2 SMART USG</span>
      </div>
      <div class="collar-bar">
        <h1 class="probe-model-title">🩺 USG Probe</h1>
        <div class="collar-pills">
          <button id="awakeBtn" type="button" class="awake-pill" title="Keep screen awake & boost optical contrast">☀ Awake</button>
          <button id="ctrlLinkBadge" type="button" class="ctrl-pill" title="Tap to show/hide laptop pairing">Link: Pair ▾</button>
          <button id="topLockBtn" type="button" class="collar-lock-btn" title="Lock screen against accidental touch">🔒</button>
        </div>
      </div>
      <div id="pairControls" class="pair-controls">
        <button id="scanQrBtn" type="button" class="scan-btn">📷 Scan Laptop QR</button>
        <input id="roomInput" class="room-inp" type="text" maxlength="24" placeholder="ROOM CODE" aria-label="4-letter Laptop Room Code" />
        <button id="linkRoomBtn" type="button" class="link-btn">🔗 Link</button>
      </div>
      <div id="pairNote" class="pair-note">On computer (<b>Phone &amp; Vision</b> tab), click <b>QR code</b> to enlarge, then tap <b>📷 Scan Laptop QR</b> or enter the 4-letter Room Code.</div>
    </header>

    <!-- Sculpted Transducer Housing -->
    <div class="probe-body">
      <!-- Physical Orientation Marker Edge (matches orange marker dot on US screen) -->
      <aside class="probe-marker-rail" aria-label="Physical lateral probe orientation marker ridge">
        <span class="marker-led" aria-hidden="true"></span>
        <span class="marker-rail-text">● MARKER · LATERAL</span>
        <span class="marker-notch-bump" title="Physical Transducer Orientation Notch (Lateral)" aria-hidden="true"></span>
      </aside>

      <!-- Center Probe Face: Optical Fiducial Window + Inclinometer + Membrane Switches -->
      <main class="probe-face">
        <div class="probe-orient-strip">
          <span class="orient-med">◀ MEDIAL SIDE</span>
          <span class="orient-lat">ORANGE NOTCH = LATERAL ● ▶</span>
        </div>

        <div class="probe-window">
          <section id="markerStage" class="probe-beacon-card" aria-label="Optical tracking fiducial beacon">
            __DUAL_MARKER_SVG__
          </section>
          <section id="touchStage" class="touch-pad" hidden aria-label="Touch Tilt and Rotate Gimbal">
            <div id="tpGrid" class="tp-grid">
              <div id="tpPuck" class="tp-puck"></div>
            </div>
            <div class="tp-caption">Drag horizontally: <b>Rotate (±95°)</b> · Vertically: <b>Tilt (±42°)</b><br/><small>Double-tap pad to center 0°</small></div>
          </section>
        </div>

        <div class="probe-inclinometer">
          <span class="ctrl-room">ROOM <b id="roomLabel">----</b></span>
          <span id="ctrlImuReadout" class="ctrl-angles">IMU Ready</span>
        </div>

        <section class="probe-keypad" aria-label="Transducer membrane controls">
          <div class="ctrl-thumb-row">
            <button id="ctrlTareBtn" type="button" class="ctrl-big tare">
              <b>🎯 TARE</b>
              <small>Zero neutral</small>
            </button>
            <button id="ctrlClutchBtn" type="button" class="ctrl-big clutch">
              <b>✋ CLUTCH</b>
              <small>Hold to move</small>
            </button>
            <button id="ctrlLockBtn" type="button" class="ctrl-big lock-key">
              <b>🔒 LOCK</b>
              <small>Touch shield</small>
            </button>
          </div>
          <div class="ctrl-btn-row">
            <button id="ctrlGyroBtn" type="button" class="ctrl-btn acc">🧭 Gyro</button>
            <button id="ctrlFreezeBtn" type="button" class="ctrl-btn">❄ Freeze</button>
            <button id="ctrlGripBtn" type="button" class="ctrl-btn">🩺 Body</button>
            <button id="ctrlPadBtn" type="button" class="ctrl-btn">👆 Gimbal</button>
          </div>
        </section>
      </main>

      <!-- Opposing Molded Rubberized Grip Ribs -->
      <aside class="probe-grip-rail" aria-hidden="true">
        <span class="grip-rib"></span>
        <span class="grip-rib"></span>
        <span class="grip-rib"></span>
        <span class="grip-rib"></span>
        <span class="grip-rib"></span>
      </aside>
    </div>

    <!-- Bottom Curved Acoustic Lens / Piezoelectric Footprint -->
    <footer id="ctrlBodyBanner" class="probe-footprint" aria-label="Acoustic lens footprint contact edge">
      <svg class="footprint-array-svg" viewBox="0 0 240 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M16 3 C72 13, 168 13, 224 3" stroke="#8fd4ff" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M46 7 C92 15, 148 15, 194 7" stroke="rgba(143,212,255,0.48)" stroke-width="1.4" stroke-dasharray="4 3" stroke-linecap="round"/>
        <line x1="60" y1="3" x2="60" y2="9" stroke="#bde6ff" stroke-width="1.4"/>
        <line x1="84" y1="4" x2="84" y2="11" stroke="#bde6ff" stroke-width="1.4"/>
        <line x1="108" y1="5" x2="108" y2="12" stroke="#bde6ff" stroke-width="1.4"/>
        <line x1="120" y1="5" x2="120" y2="13" stroke="#ff9d5c" stroke-width="2"/>
        <line x1="132" y1="5" x2="132" y2="12" stroke="#bde6ff" stroke-width="1.4"/>
        <line x1="156" y1="4" x2="156" y2="11" stroke="#bde6ff" stroke-width="1.4"/>
        <line x1="180" y1="3" x2="180" y2="9" stroke="#bde6ff" stroke-width="1.4"/>
      </svg>
      <div class="footprint-title">▼ ACOUSTIC FOOTPRINT · PRESS THIS EDGE ONTO RIGHT HIP ▼</div>
      <div class="footprint-sub">Keep Screen Facing Up / Toward Webcam · No Screen Timeout</div>
    </footer>
  </div>

  <!-- Accidental-Touch Lock Shield (1.2s Hold to Unlock) -->
  <div id="touchLockShield" class="touch-lock-shield" hidden>
    <button id="unlockHoldBtn" type="button" class="unlock-pill">
      <div id="unlockFill" class="unlock-fill"></div>
      <span id="unlockLabel">🔒 TOUCH LOCKED · Hold 1.2s to Unlock</span>
    </button>
    <div class="lock-footer-badge">🔒 Keypad Locked · 60 Hz Gyro + Optical Beacon Active</div>
  </div>

  <div id="probeToast" class="probe-toast" hidden></div>

  <!-- Rear-Camera QR Scanner Modal -->
  <div id="qrModal" class="qr-modal" hidden>
    <div class="qr-viewbox">
      <video id="qrVideo" playsinline muted autoplay></video>
      <div class="qr-reticle"></div>
    </div>
    <div id="qrStatus" class="qr-status">Center the computer's QR code inside the green box (tip: click the QR on your computer to enlarge it)…</div>
    <input id="qrFileInp" type="file" accept="image/*" capture="environment" hidden />
    <div class="qr-actions">
      <button id="qrPhotoBtn" type="button" class="qr-photo-btn">📸 Snap QR Photo</button>
      <button id="qrCloseBtn" type="button" class="qr-close">✕ Cancel</button>
    </div>
  </div>

  <!-- Hidden silent NoSleep media element preventing mobile OS screen dimming/timeout -->
  <video id="noSleepVideo" playsinline muted loop style="position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;left:-10px;top:-10px"></video>

  <script>__JSQR_MIN__</script>
  <script>__PEERJS_MIN__</script>
  <script>
  (function () {
    "use strict";

    function getParam(src, name) {
      try {
        var qs = new URLSearchParams(src);
        if (qs.has(name)) return qs.get(name);
      } catch (e) {}
      var m = String(src || "").match(new RegExp("[?#&]" + name + "=([^&#]+)"));
      return m ? decodeURIComponent(m[1]) : null;
    }

    function parsePairingPayload(raw) {
      var s = String(raw || "").trim();
      if (!s) return null;
      var rm = getParam(s, "room");
      var pr = getParam(s, "peer");
      if (rm || pr) {
        var cleanRoom = (rm || (pr ? pr.replace(/^sp2-host-/i, "").slice(0, 8) : "LINK")).toUpperCase();
        var cleanPeer = pr || ("sp2-host-" + cleanRoom.toLowerCase());
        return { room: cleanRoom, peer: cleanPeer };
      }
      if (/^[A-Za-z0-9_-]{3,16}$/.test(s)) {
        var code = s.toUpperCase();
        return { room: code, peer: "sp2-host-" + code.toLowerCase() };
      }
      return null;
    }

    // Exact W3C DeviceOrientation ZXY quaternion matching THREE.Euler(beta, gamma, alpha, 'ZXY')
    // DO NOT ALTER: user verified panning and tilting action works well.
    function w3cEulerToQuat(alphaDeg, betaDeg, gammaDeg) {
      var d2r = Math.PI / 180;
      var x = (betaDeg || 0) * d2r * 0.5;
      var y = (gammaDeg || 0) * d2r * 0.5;
      var z = (alphaDeg || 0) * d2r * 0.5;
      var cx = Math.cos(x), sx = Math.sin(x);
      var cy = Math.cos(y), sy = Math.sin(y);
      var cz = Math.cos(z), sz = Math.sin(z);
      var qx = sx * cy * cz - cx * sy * sz;
      var qy = cx * sy * cz + sx * cy * sz;
      var qz = cx * cy * sz + sx * sy * cz;
      var qw = cx * cy * cz - sx * sy * sz;
      var len = Math.hypot(qx, qy, qz, qw) || 1;
      return [qx / len, qy / len, qz / len, qw / len];
    }

    var shellEl = document.getElementById("ctrlShell");
    var pairControls = document.getElementById("pairControls");
    var pairNote = document.getElementById("pairNote");
    var linkBadge = document.getElementById("ctrlLinkBadge");
    var awakeBtn = document.getElementById("awakeBtn");
    var topLockBtn = document.getElementById("topLockBtn");
    var scanQrBtn = document.getElementById("scanQrBtn");
    var roomInput = document.getElementById("roomInput");
    var linkRoomBtn = document.getElementById("linkRoomBtn");
    var roomLabel = document.getElementById("roomLabel");
    var markerStage = document.getElementById("markerStage");
    var touchStage = document.getElementById("touchStage");
    var tpGrid = document.getElementById("tpGrid");
    var tpPuck = document.getElementById("tpPuck");
    var imuReadout = document.getElementById("ctrlImuReadout");
    var gyroBtn = document.getElementById("ctrlGyroBtn");
    var gripBtn = document.getElementById("ctrlGripBtn");
    var padBtn = document.getElementById("ctrlPadBtn");
    var freezeBtn = document.getElementById("ctrlFreezeBtn");
    var tareBtn = document.getElementById("ctrlTareBtn");
    var clutchBtn = document.getElementById("ctrlClutchBtn");
    var lockBtn = document.getElementById("ctrlLockBtn");
    var touchLockShield = document.getElementById("touchLockShield");
    var unlockHoldBtn = document.getElementById("unlockHoldBtn");
    var unlockFill = document.getElementById("unlockFill");
    var unlockLabel = document.getElementById("unlockLabel");
    var probeToast = document.getElementById("probeToast");
    var noSleepVideo = document.getElementById("noSleepVideo");
    var qrModal = document.getElementById("qrModal");
    var qrVideo = document.getElementById("qrVideo");
    var qrStatus = document.getElementById("qrStatus");
    var qrFileInp = document.getElementById("qrFileInp");
    var qrPhotoBtn = document.getElementById("qrPhotoBtn");
    var qrCloseBtn = document.getElementById("qrCloseBtn");

    var room = (getParam(location.search, "room") || getParam(location.hash, "room") || "").toUpperCase();
    var hostPeerId = getParam(location.search, "peer") || getParam(location.hash, "peer") || (room ? "sp2-host-" + room.toLowerCase() : "");

    var grip = "body";
    var clutch = false;
    var freeze = false;
    var tareSeq = 0;
    var seq = 0;
    var lastPostMs = 0;
    var quat = [0, 0, 0, 1];
    var gyroActive = false;
    var padActive = false;
    var touchLocked = false;
    var wakeLocked = false;
    var noSleepActive = false;
    var brightBoost = false;
    var serverRelayAvailable = false;
    var peerClient = null;
    var rtcConn = null;
    var userIntendedLink = false;
    var connectingRtc = false;
    var bc = null;
    var toastTimer = null;

    function showToast(msg, ms) {
      if (toastTimer) clearTimeout(toastTimer);
      probeToast.textContent = msg;
      probeToast.hidden = false;
      toastTimer = setTimeout(function () { probeToast.hidden = true; }, ms || 2400);
    }

    /* ---------------- Always-On Screen Wake Lock & No-Timeout Engine ---------------- */
    var wakeSentinel = null;
    var noSleepStreamStarted = false;
    var noSleepCanvas = document.createElement("canvas");
    noSleepCanvas.width = 2;
    noSleepCanvas.height = 2;
    var noSleepCtx = noSleepCanvas.getContext("2d");

    function updateAwakeUI() {
      var active = wakeLocked || noSleepActive;
      awakeBtn.classList.toggle("on", active);
      awakeBtn.textContent = active ? (brightBoost ? "☀ MAX ✓" : "☀ Awake ✓") : "☀ Awake";
    }

    async function requestWakeLock() {
      if ("wakeLock" in navigator && navigator.wakeLock && typeof navigator.wakeLock.request === "function") {
        try {
          if (!wakeSentinel || wakeSentinel.released) {
            wakeSentinel = await navigator.wakeLock.request("screen");
            wakeLocked = true;
            wakeSentinel.addEventListener("release", function () {
              wakeLocked = false;
              updateAwakeUI();
            });
          } else {
            wakeLocked = true;
          }
        } catch (e) {}
      }
      updateAwakeUI();
    }

    function ensureNoSleepStream() {
      if (!noSleepStreamStarted && noSleepCanvas.captureStream && noSleepVideo) {
        try {
          noSleepCtx.fillStyle = "#ffffff";
          noSleepCtx.fillRect(0, 0, 2, 2);
          var stream = noSleepCanvas.captureStream(1);
          noSleepVideo.srcObject = stream;
          noSleepStreamStarted = true;
        } catch (e) {}
      }
      if (noSleepStreamStarted && noSleepVideo && noSleepVideo.paused) {
        var p = noSleepVideo.play();
        if (p && p.then) {
          p.then(function () { noSleepActive = true; updateAwakeUI(); }).catch(function () {});
        }
      }
    }

    function keepScreenAwakeGesture() {
      requestWakeLock();
      ensureNoSleepStream();
    }

    // Request wake lock immediately on boot, on any touch/click, on tab return, and via 4s watchdog
    requestWakeLock();
    document.addEventListener("pointerdown", keepScreenAwakeGesture, { passive: true });
    document.addEventListener("touchstart", keepScreenAwakeGesture, { passive: true });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") keepScreenAwakeGesture();
    });
    window.addEventListener("focus", keepScreenAwakeGesture);
    setInterval(function () {
      if (document.visibilityState === "visible") {
        if (!wakeSentinel || wakeSentinel.released) requestWakeLock();
        if (noSleepStreamStarted && noSleepVideo && noSleepVideo.paused) ensureNoSleepStream();
        if (noSleepCtx) {
          noSleepCtx.fillStyle = (seq & 1) ? "#ffffff" : "#fefefe";
          noSleepCtx.fillRect(0, 0, 1, 1);
        }
      }
    }, 4000);

    awakeBtn.onclick = function () {
      keepScreenAwakeGesture();
      brightBoost = !brightBoost;
      shellEl.classList.toggle("bright-boost", brightBoost);
      if (brightBoost && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function () {});
      } else if (!brightBoost && document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      }
      updateAwakeUI();
      showToast("☀ Screen Wake Locked (No Timeout) · Set Phone Brightness 100%", 2800);
    };

    /* ---------------- Accidental-Touch Lock Shield (1.2s Hold to Unlock) ---------------- */
    var HOLD_UNLOCK_MS = 1200;
    var holdStartMs = 0;
    var holdRaf = 0;

    function setTouchLocked(locked) {
      touchLocked = !!locked;
      shellEl.classList.toggle("is-locked", touchLocked);
      touchLockShield.hidden = !touchLocked;
      if (touchLocked) {
        setClutchState(false);
        padDragging = false;
        setPairDrawerCollapsed(true);
        unlockFill.style.width = "0%";
        unlockLabel.textContent = "🔒 TOUCH LOCKED · Hold 1.2s to Unlock";
        if (navigator.vibrate) navigator.vibrate(35);
      } else {
        cancelUnlockHold();
        if (navigator.vibrate) navigator.vibrate([30, 40, 50]);
        showToast("🔓 Probe Keypad Unlocked", 1600);
      }
    }

    function cancelUnlockHold(showHint) {
      if (holdRaf) { cancelAnimationFrame(holdRaf); holdRaf = 0; }
      holdStartMs = 0;
      unlockFill.style.width = "0%";
      if (touchLocked) {
        unlockLabel.textContent = showHint
          ? "🔒 Keep Holding 1.2s to Unlock…"
          : "🔒 TOUCH LOCKED · Hold 1.2s to Unlock";
      }
    }

    function stepUnlockHold() {
      if (!holdStartMs || !touchLocked) return;
      var elapsed = performance.now() - holdStartMs;
      var pct = Math.min(100, (elapsed / HOLD_UNLOCK_MS) * 100);
      unlockFill.style.width = pct.toFixed(1) + "%";
      if (elapsed >= HOLD_UNLOCK_MS) {
        holdStartMs = 0;
        holdRaf = 0;
        setTouchLocked(false);
        return;
      }
      holdRaf = requestAnimationFrame(stepUnlockHold);
    }

    // Absorb all accidental touches anywhere on the shield
    ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "touchend", "click"].forEach(function (evName) {
      touchLockShield.addEventListener(evName, function (e) {
        if (e.target === unlockHoldBtn || unlockHoldBtn.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
      }, { passive: false });
    });

    unlockHoldBtn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (unlockHoldBtn.setPointerCapture) {
        try { unlockHoldBtn.setPointerCapture(e.pointerId); } catch (err) {}
      }
      holdStartMs = performance.now();
      unlockLabel.textContent = "🔓 Unlocking… Keep Holding";
      if (holdRaf) cancelAnimationFrame(holdRaf);
      holdRaf = requestAnimationFrame(stepUnlockHold);
    });
    unlockHoldBtn.addEventListener("pointerup", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (holdStartMs > 0) cancelUnlockHold(true);
    });
    unlockHoldBtn.addEventListener("pointercancel", function () { cancelUnlockHold(false); });
    unlockHoldBtn.addEventListener("lostpointercapture", function () { if (holdStartMs > 0) cancelUnlockHold(false); });

    lockBtn.onclick = function () { setTouchLocked(true); };
    topLockBtn.onclick = function () { setTouchLocked(true); };

    /* ---------------- Room & WebRTC Connection (Zero-Timeout Keepalive) ---------------- */
    function syncRoomChannel(newRoom) {
      room = (newRoom || "LINK").toUpperCase();
      roomLabel.textContent = room;
      roomInput.value = room;
      document.title = "SonoPelvis Probe · " + room;
      if (bc) { try { bc.close(); } catch (e) {} }
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel("sonopelvis-probe-" + room);
      }
    }

    if (room) syncRoomChannel(room);

    function setPairDrawerCollapsed(collapsed) {
      pairControls.hidden = collapsed;
      pairNote.hidden = collapsed;
    }

    linkBadge.onclick = function () {
      if (touchLocked) return;
      setPairDrawerCollapsed(!pairControls.hidden);
    };

    function updateLinkBadge(customMsg, isWarn) {
      if (customMsg) {
        linkBadge.textContent = customMsg;
        linkBadge.className = "ctrl-pill" + (isWarn ? " warn" : "");
        return;
      }
      var parts = [];
      if (rtcConn && rtcConn.open) parts.push("Linked ✓");
      else if (serverRelayAvailable) parts.push("LAN ✓");
      var linked = parts.length > 0;
      linkBadge.textContent = linked ? ("● " + parts[0]) : "Link: Pair ▾";
      linkBadge.className = "ctrl-pill" + (linked ? " ok" : "");
      lockBtn.classList.toggle("ready-pulse", linked && !touchLocked);
      if (linked) setPairDrawerCollapsed(true);
    }

    var isPrivateHost = /^(localhost|127\\.0\\.0\\.1|10\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.|.*\\.local)$/i.test(location.hostname);
    if (location.protocol === "https:" && isPrivateHost) {
      fetch("/api/info", { cache: "no-store" })
        .then(function (r) { return r.ok && (r.headers.get("content-type") || "").indexOf("json") >= 0 ? r.json() : null; })
        .then(function (info) {
          if (info && info.ok) {
            serverRelayAvailable = true;
            updateLinkBadge();
          }
        })
        .catch(function () {});
    }

    function connectToHostPeer(targetRoom, targetPeerId, isAutoRetry) {
      syncRoomChannel(targetRoom);
      hostPeerId = targetPeerId || ("sp2-host-" + room.toLowerCase());
      userIntendedLink = true;
      keepScreenAwakeGesture();

      var PeerCtor = window.Peer || (window.peerjs && window.peerjs.Peer);
      if (!PeerCtor) {
        updateLinkBadge("PeerJS unavailable", true);
        return;
      }
      if (!isAutoRetry) updateLinkBadge("Linking " + room + "…", true);
      connectingRtc = true;
      if (rtcConn) { try { rtcConn.close(); } catch (e) {} rtcConn = null; }
      if (peerClient) { try { peerClient.destroy(); } catch (e) {} peerClient = null; }

      var p = new PeerCtor();
      peerClient = p;
      p.on("open", function () {
        var conn = p.connect(hostPeerId, { serialization: "json", reliable: false });
        conn.on("open", function () {
          connectingRtc = false;
          rtcConn = conn;
          if (!isAutoRetry && navigator.vibrate) navigator.vibrate(40);
          updateLinkBadge();
          emitPacket(true);
          if (!isAutoRetry) showToast("✅ Probe Linked · Tap 🔒 LOCK before scanning", 2800);
        });
        conn.on("data", function () {
          updateLinkBadge();
        });
        conn.on("close", function () {
          connectingRtc = false;
          if (rtcConn === conn) rtcConn = null;
          updateLinkBadge();
        });
        conn.on("error", function () {
          connectingRtc = false;
          updateLinkBadge("Reconnecting…", true);
        });
      });
      p.on("error", function (err) {
        connectingRtc = false;
        var msg = (err && err.type === "peer-unavailable")
          ? "Room " + room + " waiting…"
          : "Signal retry…";
        updateLinkBadge(msg, true);
        if (!isAutoRetry) setPairDrawerCollapsed(false);
      });
    }

    // Automatic zero-timeout connection watchdog & keepalive ping
    setInterval(function () {
      if (rtcConn && rtcConn.open) {
        try { rtcConn.send({ type: "ping", t: Date.now() }); } catch (e) {}
      } else if (userIntendedLink && room && hostPeerId && !connectingRtc) {
        if (peerClient && peerClient.disconnected && !peerClient.destroyed) {
          try { peerClient.reconnect(); } catch (e) { connectToHostPeer(room, hostPeerId, true); }
        } else {
          connectToHostPeer(room, hostPeerId, true);
        }
      }
    }, 3000);

    linkRoomBtn.onclick = function () {
      if (touchLocked) return;
      var parsed = parsePairingPayload(roomInput.value);
      if (!parsed) {
        updateLinkBadge("Enter 4-letter Code", true);
        return;
      }
      connectToHostPeer(parsed.room, parsed.peer, false);
    };
    roomInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); linkRoomBtn.click(); }
    });

    /* ---------------- Multi-Scale Camera QR Scanner (Native BarcodeDetector + jsQR Crops) ---------------- */
    var qrStream = null;
    var qrTimer = null;
    var qrBusy = false;
    var qrCanvas = document.createElement("canvas");
    var qrCtx = qrCanvas.getContext("2d", { willReadFrequently: true });
    var nativeBarcodeDetector = null;
    if ("BarcodeDetector" in window) {
      try {
        nativeBarcodeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch (e) {
        nativeBarcodeDetector = null;
      }
    }

    function stopQrScanner() {
      if (qrTimer) { clearInterval(qrTimer); qrTimer = null; }
      qrBusy = false;
      if (qrStream) {
        qrStream.getTracks().forEach(function (t) { t.stop(); });
        qrStream = null;
      }
      qrVideo.srcObject = null;
      qrModal.hidden = true;
    }

    function handleDecodedQr(text) {
      var parsed = parsePairingPayload(text);
      if (!parsed) return false;
      stopQrScanner();
      connectToHostPeer(parsed.room, parsed.peer, false);
      return true;
    }

    function runJsQrOnRegion(srcEl, sx, sy, sw, sh, outW, outH) {
      var jsqrFn = window.jsQR && (window.jsQR.default || window.jsQR);
      if (!jsqrFn || sw < 16 || sh < 16) return false;
      qrCanvas.width = outW;
      qrCanvas.height = outH;
      qrCtx.imageSmoothingEnabled = false;
      qrCtx.drawImage(srcEl, sx, sy, sw, sh, 0, 0, outW, outH);
      var data = qrCtx.getImageData(0, 0, outW, outH);
      var code = jsqrFn(data.data, outW, outH, { inversionAttempts: "attemptBoth" });
      if (code && code.data && handleDecodedQr(code.data)) return true;
      return false;
    }

    function decodeQrImageSource(imgEl) {
      var nw = imgEl.naturalWidth || imgEl.videoWidth || imgEl.width || 640;
      var nh = imgEl.naturalHeight || imgEl.videoHeight || imgEl.height || 480;
      // 1. Center-reticle crops (decodes small laptop sidebar QR codes inside wide-angle phone shots)
      var crops = [0.46, 0.28];
      for (var ci = 0; ci < crops.length; ci++) {
        var frac = crops[ci];
        var side = Math.round(Math.min(nw, nh) * frac);
        if (side >= 48) {
          var sx = Math.round((nw - side) * 0.5);
          var sy = Math.round((nh - side) * 0.5);
          var outSide = Math.min(640, Math.max(360, side));
          if (runJsQrOnRegion(imgEl, sx, sy, side, side, outSide, outSide)) return true;
        }
      }
      // 2. Full-frame multi-resolution passes
      var widths = [640, 1024];
      for (var wi = 0; wi < widths.length; wi++) {
        var w = Math.min(nw, widths[wi]);
        var h = Math.max(120, Math.round(w * nh / (nw || 1)));
        if (runJsQrOnRegion(imgEl, 0, 0, nw, nh, w, h)) return true;
      }
      return false;
    }

    qrPhotoBtn.onclick = function () {
      qrFileInp.value = "";
      qrFileInp.click();
    };
    qrFileInp.onchange = function () {
      var file = qrFileInp.files && qrFileInp.files[0];
      if (!file) return;
      qrStatus.textContent = "Reading QR from photo…";
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = async function () {
          if (nativeBarcodeDetector) {
            try {
              var codes = await nativeBarcodeDetector.detect(img);
              if (codes && codes.length && codes[0].rawValue && handleDecodedQr(codes[0].rawValue)) return;
            } catch (e) {}
          }
          if (!decodeQrImageSource(img)) {
            qrStatus.textContent = "QR not clear — click the QR on your computer to enlarge it, move closer, or type the 4-letter Room Code.";
          }
        };
        img.onerror = function () {
          qrStatus.textContent = "Could not read photo — try again or enter the 4-letter Room Code.";
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    };

    async function startQrScanner() {
      if (touchLocked) return;
      qrModal.hidden = false;
      if (!window.isSecureContext) {
        qrStatus.textContent = "Browser blocks live camera on local files. Tap 📸 Snap QR Photo below (or open via HTTPS):";
        return;
      }
      qrStatus.textContent = "Starting high-res rear camera…";
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        qrStatus.textContent = "Live camera unavailable — tap 📸 Snap QR Photo below or type the 4-letter Room Code.";
        return;
      }
      try {
        qrStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
        qrVideo.srcObject = qrStream;
        await qrVideo.play();
        qrStatus.textContent = "Center the computer's QR code inside the green reticle…";
        var tickCount = 0;
        qrTimer = setInterval(async function () {
          if (qrBusy || qrVideo.readyState < 2 || !qrVideo.videoWidth) return;
          qrBusy = true;
          tickCount++;
          try {
            // 1. Hardware-accelerated OS BarcodeDetector when supported
            if (nativeBarcodeDetector) {
              try {
                var found = await nativeBarcodeDetector.detect(qrVideo);
                if (found && found.length && found[0].rawValue && handleDecodedQr(found[0].rawValue)) {
                  qrBusy = false;
                  return;
                }
              } catch (e) {}
            }
            var vw = qrVideo.videoWidth, vh = qrVideo.videoHeight;
            // 2. Native-resolution 1:1 center-reticle crop (eliminates wide-angle downscale blur!)
            var cropSide = Math.round(Math.min(vw, vh) * 0.52);
            var sx = Math.round((vw - cropSide) * 0.5);
            var sy = Math.round((vh - cropSide) * 0.5);
            if (runJsQrOnRegion(qrVideo, sx, sy, cropSide, cropSide, Math.min(520, cropSide), Math.min(520, cropSide))) {
              qrBusy = false;
              return;
            }
            // 3. Full-frame 640px fallback on alternate ticks
            if ((tickCount & 1) === 0) {
              var fw = Math.min(640, vw);
              var fh = Math.max(240, Math.round(fw * vh / vw));
              runJsQrOnRegion(qrVideo, 0, 0, vw, vh, fw, fh);
            }
          } finally {
            qrBusy = false;
          }
        }, 95);
      } catch (err) {
        qrStatus.textContent = "Live camera blocked — tap 📸 Snap QR Photo below or enter the 4-letter Room Code.";
      }
    }

    scanQrBtn.onclick = function () { startQrScanner(); };
    qrCloseBtn.onclick = function () { stopQrScanner(); };

    /* ---------------- Packet Emission (60 Hz) ---------------- */
    var posting = false;
    function emitPacket(force) {
      var now = performance.now();
      if (!force && now - lastPostMs < 16) return;
      lastPostMs = now;
      seq++;
      var pkt = {
        q: [quat[0], quat[1], quat[2], quat[3]],
        grip: grip,
        clutch: clutch,
        tareSeq: tareSeq,
        freeze: freeze,
        seq: seq,
        t: Date.now()
      };
      if (bc) { try { bc.postMessage(pkt); } catch (e) {} }
      if (rtcConn && rtcConn.open) { try { rtcConn.send(pkt); } catch (e) {} }
      if (serverRelayAvailable && (!posting || force) && room) {
        posting = true;
        fetch("/api/imu?room=" + encodeURIComponent(room), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pkt),
          keepalive: true
        }).catch(function () {}).finally(function () { posting = false; });
      }
    }

    function applyEulerOrientation(alpha, beta, gamma) {
      quat = w3cEulerToQuat(alpha, beta, gamma);
      imuReadout.textContent = "ROT " + gamma.toFixed(0) + "° · TILT " + beta.toFixed(0) + "°";
      emitPacket(false);
    }

    function onDeviceOrientation(ev) {
      if (ev.alpha === null && ev.beta === null && ev.gamma === null) return;
      gyroActive = true;
      gyroBtn.textContent = "✅ Gyro";
      gyroBtn.classList.add("active");
      applyEulerOrientation(ev.alpha || 0, ev.beta == null ? 0 : ev.beta, ev.gamma || 0);
    }

    var relSensor = null;
    function tryStartGenericSensor() {
      if (relSensor || typeof window.RelativeOrientationSensor !== "function") return;
      try {
        relSensor = new window.RelativeOrientationSensor({ frequency: 60, referenceFrame: "device" });
        relSensor.addEventListener("reading", function () {
          var q = relSensor && relSensor.quaternion;
          if (!q || q.length < 4) return;
          gyroActive = true;
          gyroBtn.textContent = "✅ Gyro";
          gyroBtn.classList.add("active");
          quat = [q[0], q[1], q[2], q[3]];
          imuReadout.textContent = "60 Hz Gyro Active";
          emitPacket(false);
        });
        relSensor.addEventListener("error", function () { relSensor = null; });
        relSensor.start();
      } catch (e) {
        relSensor = null;
      }
    }

    gyroBtn.onclick = async function () {
      if (touchLocked) return;
      keepScreenAwakeGesture();
      if (!window.isSecureContext) {
        imuReadout.textContent = "Needs HTTPS · Gimbal On";
        setPadVisible(true);
        return;
      }
      try {
        if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
          var res = await DeviceOrientationEvent.requestPermission();
          if (res !== "granted") {
            imuReadout.textContent = "Gyro denied · Gimbal On";
            setPadVisible(true);
            return;
          }
        }
        window.addEventListener("deviceorientation", onDeviceOrientation);
        gyroBtn.textContent = "✅ Gyro";
        gyroBtn.classList.add("active");
        emitPacket(true);
        setTimeout(function () { if (!gyroActive) tryStartGenericSensor(); }, 650);
        setTimeout(function () {
          if (!gyroActive) {
            imuReadout.textContent = "Motion Off · Gimbal On";
            setPadVisible(true);
          }
        }, 1400);
      } catch (err) {
        imuReadout.textContent = "Needs HTTPS · Gimbal On";
        setPadVisible(true);
      }
    };

    if (window.isSecureContext && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission !== "function") {
      window.addEventListener("deviceorientation", onDeviceOrientation);
    }

    /* ---------------- Touch Gimbal Pad ---------------- */
    var padRotDeg = 0, padTiltDeg = 0, padDragging = false;
    function setPadVisible(vis) {
      padActive = vis;
      touchStage.hidden = !vis;
      markerStage.hidden = vis;
      padBtn.classList.toggle("active", vis);
    }
    padBtn.onclick = function () {
      if (touchLocked) return;
      setPadVisible(!padActive);
    };

    function updatePadFromPointer(e) {
      var rect = tpGrid.getBoundingClientRect();
      var nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1));
      var ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1));
      tpPuck.style.left = (50 + nx * 44) + "%";
      tpPuck.style.top = (50 + ny * 44) + "%";
      padRotDeg = nx * 95;
      padTiltDeg = -ny * 42;
      applyEulerOrientation(0, padTiltDeg, padRotDeg);
    }
    tpGrid.addEventListener("pointerdown", function (e) {
      if (touchLocked) return;
      e.preventDefault();
      padDragging = true;
      if (tpGrid.setPointerCapture) tpGrid.setPointerCapture(e.pointerId);
      updatePadFromPointer(e);
    });
    tpGrid.addEventListener("pointermove", function (e) {
      if (!padDragging || touchLocked) return;
      e.preventDefault();
      updatePadFromPointer(e);
    });
    tpGrid.addEventListener("pointerup", function () { padDragging = false; });
    tpGrid.addEventListener("pointercancel", function () { padDragging = false; });
    tpGrid.addEventListener("dblclick", function () {
      if (touchLocked) return;
      tpPuck.style.left = "50%"; tpPuck.style.top = "50%";
      applyEulerOrientation(0, 0, 0);
    });

    /* ---------------- Grip, Freeze, Tare, Clutch ---------------- */
    function applyGripUI(g) {
      grip = g;
      gripBtn.textContent = g === "body" ? "🩺 Body" : g === "standing" ? "🧍 Stand" : "📱 Flat";
      shellEl.classList.toggle("body-grip", g === "body");
    }
    gripBtn.onclick = function () {
      if (touchLocked) return;
      var next = grip === "body" ? "standing" : grip === "standing" ? "flat" : "body";
      applyGripUI(next);
      emitPacket(true);
    };
    freezeBtn.onclick = function () {
      if (touchLocked) return;
      freeze = !freeze;
      freezeBtn.classList.toggle("active", freeze);
      freezeBtn.textContent = freeze ? "❄ Frozen" : "❄ Freeze";
      emitPacket(true);
    };
    tareBtn.onclick = function () {
      if (touchLocked) return;
      tareSeq++;
      tareBtn.classList.add("flash");
      setTimeout(function () { tareBtn.classList.remove("flash"); }, 180);
      emitPacket(true);
    };
    function setClutchState(held) {
      if (clutch === held) return;
      clutch = held;
      clutchBtn.classList.toggle("held", clutch);
      emitPacket(true);
    }
    clutchBtn.addEventListener("pointerdown", function (e) {
      if (touchLocked) return;
      e.preventDefault();
      if (clutchBtn.setPointerCapture) clutchBtn.setPointerCapture(e.pointerId);
      setClutchState(true);
    });
    clutchBtn.addEventListener("pointerup", function (e) { e.preventDefault(); setClutchState(false); });
    clutchBtn.addEventListener("pointercancel", function () { setClutchState(false); });
    clutchBtn.addEventListener("lostpointercapture", function () { setClutchState(false); });

    // Continuous 500ms IMU heartbeat so host link never times out even while holding still
    setInterval(function () {
      if ((rtcConn && rtcConn.open) || serverRelayAvailable || gyroActive || padActive) emitPacket(true);
    }, 500);

    // Auto-connect if launched via URL query/hash (?room=XXXX&peer=sp2-host-xxxx)
    if (hostPeerId && room) {
      connectToHostPeer(room, hostPeerId, false);
    } else {
      updateLinkBadge();
    }

    window.__SP_CTRL = {
      setOrientation: function (a, b, g) { applyEulerOrientation(a, b, g); },
      setClutch: function (held) { if (!touchLocked) setClutchState(held); },
      triggerTare: function () { tareBtn.click(); },
      setGrip: function (g) { if (!touchLocked) { applyGripUI(g); emitPacket(true); } },
      setFreeze: function (f) {
        if (touchLocked) return;
        freeze = f;
        freezeBtn.classList.toggle("active", freeze);
        freezeBtn.textContent = freeze ? "❄ Frozen" : "❄ Freeze";
        emitPacket(true);
      },
      setLocked: function (locked) { setTouchLocked(locked); },
      applyQrText: function (txt) { return handleDecodedQr(txt); },
      decodeQrImage: function (imgEl) { return decodeQrImageSource(imgEl); },
      connectRoom: function (r, p) { connectToHostPeer(r, p, false); },
      getState: function () {
        return {
          room: room,
          grip: grip,
          clutch: clutch,
          tareSeq: tareSeq,
          freeze: freeze,
          locked: touchLocked,
          wakeLocked: wakeLocked || noSleepActive,
          brightBoost: brightBoost,
          seq: seq,
          linked: !!(rtcConn && rtcConn.open) || serverRelayAvailable,
          q: [quat[0], quat[1], quat[2], quat[3]]
        };
      }
    };
  })();
  </script>
</body>
</html>
"""

html_out = (
    HTML_TEMPLATE
    .replace("__DUAL_MARKER_SVG__", DUAL_MARKER_SVG)
    .replace("__JSQR_MIN__", jsqr_js)
    .replace("__PEERJS_MIN__", peerjs_js)
)

pub_out = ROOT / "public" / "sonopelvis_phone_probe.html"
pub_out.write_text(html_out, encoding="utf-8")
print(f"wrote {pub_out} ({pub_out.stat().st_size / 1024:.1f} KB)")

pub_zip = ROOT / "public" / "sonopelvis_phone_https_drop.zip"
with zipfile.ZipFile(pub_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.writestr("index.html", html_out.encode("utf-8"))
print(f"wrote {pub_zip} ({pub_zip.stat().st_size / 1024:.1f} KB)")

if len(sys.argv) > 1:
    extra = Path(sys.argv[1])
    extra.write_text(html_out, encoding="utf-8")
    print(f"wrote {extra} ({extra.stat().st_size / 1024:.1f} KB)")
    extra_zip = extra.with_name("sonopelvis_phone_https_drop.zip")
    with zipfile.ZipFile(extra_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("index.html", html_out.encode("utf-8"))
    print(f"wrote {extra_zip} ({extra_zip.stat().st_size / 1024:.1f} KB)")
