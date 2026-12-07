#!/usr/bin/env python3
"""Build standalone Smartphone Companion Probe HTML (sonopelvis_phone_probe.html).

Inlines minified jsQR (camera QR scanner) + PeerJS (WebRTC direct laptop pairing) +
rigid 10x20 Dual-Marker ArUco SVG + 60 Hz W3C ZXY quaternion gyroscope + Touch Gimbal
fallback into a lightweight (~230 KB), zero-dependency mobile HTML file.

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

DUAL_MARKER_SVG = (
    '<svg id="ctrlMarkerCard" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 20" shape-rendering="crispEdges">'
    '<rect width="10" height="20" fill="#ffffff"/>'
    '<rect x="2" y="1.5" width="6" height="6" fill="#000000"/>'
    '<rect x="2" y="12.5" width="6" height="6" fill="#000000"/>'
    # ID 0 white cells (0 bits of [1,0,1,1, 0,1,1,0, 0,0,0,1, 1,0,1,0])
    '<rect x="4" y="2.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="3" y="3.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="6" y="3.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="3" y="4.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="4" y="4.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="5" y="4.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="4" y="5.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="6" y="5.5" width="1" height="1" fill="#ffffff"/>'
    # ID 1 white cells (0 bits of [0,0,1,0, 1,1,0,0, 0,1,1,1, 1,0,0,1])
    '<rect x="3" y="13.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="4" y="13.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="6" y="13.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="5" y="14.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="6" y="14.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="3" y="15.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="4" y="16.5" width="1" height="1" fill="#ffffff"/>'
    '<rect x="5" y="16.5" width="1" height="1" fill="#ffffff"/>'
    '</svg>'
)

HTML_TEMPLATE = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
  <title>SonoPelvis Phone Probe</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      background: #0b0f14; color: #e8eef5;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      touch-action: manipulation; user-select: none; -webkit-user-select: none;
    }
    .ctrl-shell { position: fixed; inset: 0; display: flex; flex-direction: row; background: #0b0f14; }
    .ctrl-shell.body-grip { flex-direction: row-reverse; }
    .ctrl-lateral {
      width: 22px; background: linear-gradient(180deg, #ff8a3d 0%, #e66a1d 100%);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .ctrl-lateral span {
      writing-mode: vertical-rl; transform: rotate(180deg);
      font: 800 11px/1 Inter, system-ui, sans-serif; letter-spacing: 0.14em; color: #190d03;
    }
    .ctrl-shell.body-grip .ctrl-lateral span { transform: none; }
    .ctrl-main { flex: 1; display: flex; flex-direction: column; min-width: 0; height: 100%; }

    /* Top pairing bar */
    .pair-bar {
      flex: 0 0 auto; background: #101720; border-bottom: 1px solid #243242;
      padding: 7px 9px; display: flex; flex-direction: column; gap: 6px;
    }
    .pair-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .pair-title { font-size: 11px; font-weight: 700; color: #dbe9f6; display: flex; align-items: center; gap: 6px; }
    .ctrl-pill {
      padding: 3px 8px; border-radius: 999px; background: #1a2430; color: #9fb4c8;
      font: 600 10.5px/1.1 Inter, system-ui, sans-serif; border: 1px solid #2b3a4c; cursor: pointer;
    }
    .ctrl-pill.ok { background: #103824; border-color: #257a4f; color: #67f0a6; }
    .ctrl-pill.warn { background: #382610; border-color: #8a5a22; color: #ffc680; }
    .pair-controls { display: grid; grid-template-columns: 1.15fr 1fr auto; gap: 6px; align-items: center; }
    .pair-controls[hidden] { display: none !important; }
    .scan-btn {
      padding: 8px 8px; border-radius: 7px; border: 1px solid #ff8a3d;
      background: #ff8a3d; color: #1b0d02; font: 700 11.5px/1.1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .room-inp {
      width: 100%; padding: 7px 8px; border-radius: 7px; border: 1px solid #2e4054;
      background: #0b1016; color: #ffffff; font: 700 12px/1.1 monospace;
      text-transform: uppercase; letter-spacing: 0.12em; text-align: center;
    }
    .link-btn {
      padding: 8px 10px; border-radius: 7px; border: 1px solid #3a80b8;
      background: #18344c; color: #bfe4ff; font: 700 11.5px/1.1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .pair-note { font-size: 10px; color: #8fa6bc; line-height: 1.3; }
    .pair-note[hidden] { display: none !important; }

    /* Upper stage: ArUco Dual Markers OR Touch Gimbal Pad */
    .ctrl-stage { flex: 1 1 auto; position: relative; min-height: 0; overflow: hidden; display: flex; }
    .ctrl-markers {
      flex: 1; background: #ffffff; display: flex; flex-direction: column;
      align-items: center; justify-content: center; padding: 6px; min-height: 0;
    }
    .ctrl-markers[hidden] { display: none !important; }
    .ctrl-markers svg { max-width: 100%; max-height: 100%; width: auto; height: 100%; display: block; }

    .touch-pad {
      flex: 1; background: radial-gradient(circle at 50% 50%, #162331 0%, #0c1219 100%);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      position: relative; touch-action: none; border-bottom: 1px solid #223040;
    }
    .touch-pad[hidden] { display: none !important; }
    .tp-grid {
      width: min(74vw, 250px); height: min(74vw, 250px); border-radius: 50%;
      border: 1.5px dashed #35506b; position: relative; display: flex; align-items: center; justify-content: center;
    }
    .tp-grid::before, .tp-grid::after {
      content: ""; position: absolute; background: rgba(120, 165, 210, 0.2);
    }
    .tp-grid::before { width: 100%; height: 1px; }
    .tp-grid::after { width: 1px; height: 100%; }
    .tp-puck {
      width: 38px; height: 38px; border-radius: 50%; background: #ff8a3d;
      box-shadow: 0 0 16px rgba(255, 138, 61, 0.65); border: 2px solid #fff3e8;
      position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
      pointer-events: none;
    }
    .tp-caption { margin-top: 10px; font-size: 11px; color: #9db4ca; text-align: center; padding: 0 14px; }

    /* Bottom thumb deck */
    .ctrl-deck {
      flex: 0 0 auto; background: #0e1319; border-top: 2px solid #263240;
      padding: 8px 10px calc(10px + env(safe-area-inset-bottom, 0px));
      display: flex; flex-direction: column; gap: 7px;
    }
    .ctrl-mid-strip {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 6px; font-size: 10px; color: #9ab0c4; padding: 0 2px;
    }
    .ctrl-room b { color: #ffffff; font-family: monospace; }
    .ctrl-angles { font-family: monospace; color: #8fb4d4; }
    .ctrl-btn-row { display: grid; grid-template-columns: 1.15fr 1.05fr 0.9fr 0.75fr; gap: 5px; }
    .ctrl-btn {
      padding: 9px 4px; border-radius: 8px; border: 1px solid #2d3c4d; background: #17202a;
      color: #dbe6f2; font: 600 11.5px/1.1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .ctrl-btn.acc { background: #18344c; border-color: #3a80b8; color: #bfe4ff; }
    .ctrl-btn.active { background: #ff8a3d; border-color: #ff8a3d; color: #190d03; }
    .ctrl-thumb-row { display: grid; grid-template-columns: 1fr 1.25fr; gap: 8px; }
    .ctrl-big {
      padding: 13px 8px; border-radius: 10px; border: 1px solid #304254; background: #192430;
      color: #edf4fc; display: flex; flex-direction: column; align-items: center; gap: 2px; cursor: pointer;
    }
    .ctrl-big b { font-size: 13px; }
    .ctrl-big small { font-size: 10px; color: #9ab0c4; }
    .ctrl-big.tare { background: #172d40; border-color: #3a75a6; }
    .ctrl-big.tare.flash { background: #49b6ff; color: #09141d; }
    .ctrl-big.clutch { background: #261b12; border-color: #7c4c26; }
    .ctrl-big.clutch.held { background: #ff8a3d; border-color: #ff8a3d; color: #1a0c02; }
    .ctrl-big.clutch.held small { color: #361c05; }
    .ctrl-body-banner {
      text-align: center; padding: 4px 6px; border-radius: 6px; background: #17293a;
      border: 1px solid #2e597c; color: #9ed7ff; font: 700 10px/1.2 Inter, system-ui, sans-serif;
      letter-spacing: 0.05em;
    }
    .ctrl-body-banner[hidden] { display: none !important; }

    /* Camera QR Scanner Modal */
    .qr-modal {
      position: fixed; inset: 0; z-index: 50; background: rgba(7, 11, 16, 0.94);
      display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 16px; gap: 12px;
    }
    .qr-modal[hidden] { display: none !important; }
    .qr-viewbox {
      width: min(84vw, 320px); height: min(84vw, 320px); border-radius: 14px; overflow: hidden;
      border: 2px solid #ff8a3d; position: relative; background: #000;
    }
    .qr-viewbox video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .qr-reticle {
      position: absolute; inset: 18%; border: 2px dashed rgba(103, 240, 166, 0.85);
      border-radius: 10px; pointer-events: none;
    }
    .qr-status { font-size: 12px; color: #c7d8e8; text-align: center; max-width: 310px; line-height: 1.35; }
    .qr-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    .qr-photo-btn {
      padding: 10px 14px; border-radius: 8px; border: 1px solid #3a80b8;
      background: #18344c; color: #bfe4ff; font: 700 13px/1 Inter, system-ui, sans-serif; cursor: pointer;
    }
    .qr-close {
      padding: 10px 20px; border-radius: 8px; border: 1px solid #3c4f63;
      background: #1b2632; color: #fff; font: 600 13px/1 Inter, system-ui, sans-serif; cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="ctrlShell" class="ctrl-shell body-grip">
    <aside class="ctrl-lateral" aria-label="Lateral probe orientation edge">
      <span>LATERAL ●</span>
    </aside>
    <div class="ctrl-main">
      <header class="pair-bar">
        <div class="pair-top">
          <span class="pair-title">📱 SonoPelvis Probe</span>
          <button id="ctrlLinkBadge" type="button" class="ctrl-pill" title="Tap to show/hide pairing controls">Link: Not Linked ▾</button>
        </div>
        <div id="pairControls" class="pair-controls">
          <button id="scanQrBtn" type="button" class="scan-btn">📷 Scan Laptop QR</button>
          <input id="roomInput" class="room-inp" type="text" maxlength="24" placeholder="ROOM CODE" aria-label="4-letter Laptop Room Code" />
          <button id="linkRoomBtn" type="button" class="link-btn">🔗 Link</button>
        </div>
        <div id="pairNote" class="pair-note">On laptop (<b>sonopelvis_v2.html</b>), click <b>Phone Probe → Start Phone Pairing QR</b>, then scan QR or enter the 4-letter Room Code.</div>
      </header>

      <div class="ctrl-stage">
        <section id="markerStage" class="ctrl-markers" aria-label="Optical tracking targets">
          __DUAL_MARKER_SVG__
        </section>
        <section id="touchStage" class="touch-pad" hidden aria-label="Touch Tilt and Rotate Gimbal">
          <div id="tpGrid" class="tp-grid">
            <div id="tpPuck" class="tp-puck"></div>
          </div>
          <div class="tp-caption">Drag horizontally to <b>Rotate (±180°)</b> · Drag vertically to <b>Tilt (±45°)</b><br/><small>Double-tap pad to center 0°</small></div>
        </section>
      </div>

      <section class="ctrl-deck">
        <div class="ctrl-mid-strip">
          <span class="ctrl-room">ROOM <b id="roomLabel">----</b></span>
          <span id="ctrlImuReadout" class="ctrl-angles">IMU idle</span>
        </div>
        <div class="ctrl-btn-row">
          <button id="ctrlGyroBtn" type="button" class="ctrl-btn acc">🧭 Enable Gyro</button>
          <button id="ctrlGripBtn" type="button" class="ctrl-btn">🩺 Body Probe</button>
          <button id="ctrlPadBtn" type="button" class="ctrl-btn">👆 Touch Pad</button>
          <button id="ctrlFreezeBtn" type="button" class="ctrl-btn">❄ Freeze</button>
        </div>
        <div class="ctrl-thumb-row">
          <button id="ctrlTareBtn" type="button" class="ctrl-big tare">
            <b>🎯 TARE (Zero)</b>
            <small>Set current pose as neutral</small>
          </button>
          <button id="ctrlClutchBtn" type="button" class="ctrl-big clutch">
            <b>✋ HOLD CLUTCH</b>
            <small>Reposition hand freely</small>
          </button>
        </div>
        <div id="ctrlBodyBanner" class="ctrl-body-banner">⬇ PRESS BOTTOM EDGE INTO RIGHT HIP · SCREEN UP</div>
      </section>
    </div>
  </div>

  <div id="qrModal" class="qr-modal" hidden>
    <div class="qr-viewbox">
      <video id="qrVideo" playsinline muted autoplay></video>
      <div class="qr-reticle"></div>
    </div>
    <div id="qrStatus" class="qr-status">Point rear camera at the QR code inside SonoPelvis on your computer…</div>
    <input id="qrFileInp" type="file" accept="image/*" capture="environment" hidden />
    <div class="qr-actions">
      <button id="qrPhotoBtn" type="button" class="qr-photo-btn">📸 Snap QR Photo (Works on Local File)</button>
      <button id="qrCloseBtn" type="button" class="qr-close">✕ Cancel</button>
    </div>
  </div>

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
    var bodyBanner = document.getElementById("ctrlBodyBanner");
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
    var serverRelayAvailable = false;
    var peerClient = null;
    var rtcConn = null;
    var bc = null;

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
      setPairDrawerCollapsed(!pairControls.hidden);
    };

    function updateLinkBadge(customMsg, isWarn) {
      if (customMsg) {
        linkBadge.textContent = customMsg;
        linkBadge.className = "ctrl-pill" + (isWarn ? " warn" : "");
        return;
      }
      var parts = [];
      if (rtcConn && rtcConn.open) parts.push("WebRTC ✅");
      if (serverRelayAvailable) parts.push("LAN HTTPS ✅");
      var linked = parts.length > 0;
      linkBadge.textContent = "Link: " + (linked ? parts.join(" + ") : "Not Linked ▾");
      linkBadge.className = "ctrl-pill" + (linked ? " ok" : "");
      if (linked) setPairDrawerCollapsed(true);
    }

    var isPrivateHost = /^(localhost|127\\.0\\.0\\.1|10\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.|.*\\.local)$/i.test(location.hostname);
    if (location.protocol.indexOf("http") === 0 && isPrivateHost) {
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

    function connectToHostPeer(targetRoom, targetPeerId) {
      syncRoomChannel(targetRoom);
      hostPeerId = targetPeerId || ("sp2-host-" + room.toLowerCase());
      var PeerCtor = window.Peer || (window.peerjs && window.peerjs.Peer);
      if (!PeerCtor) {
        updateLinkBadge("PeerJS unavailable", true);
        return;
      }
      updateLinkBadge("Linking " + room + "…", true);
      if (rtcConn) { try { rtcConn.close(); } catch (e) {} rtcConn = null; }
      if (peerClient) { try { peerClient.destroy(); } catch (e) {} peerClient = null; }

      var p = new PeerCtor();
      peerClient = p;
      p.on("open", function () {
        var conn = p.connect(hostPeerId, { serialization: "json", reliable: false });
        conn.on("open", function () {
          rtcConn = conn;
          if (navigator.vibrate) navigator.vibrate(40);
          updateLinkBadge();
          emitPacket(true);
        });
        conn.on("data", function () {
          updateLinkBadge();
        });
        conn.on("close", function () {
          if (rtcConn === conn) rtcConn = null;
          updateLinkBadge();
        });
        conn.on("error", function () {
          updateLinkBadge("Link error · Retry", true);
        });
      });
      p.on("error", function (err) {
        var msg = (err && err.type === "peer-unavailable")
          ? "Room " + room + " not active on laptop"
          : "Network / WebRTC error";
        updateLinkBadge(msg, true);
        setPairDrawerCollapsed(false);
      });
    }

    linkRoomBtn.onclick = function () {
      var parsed = parsePairingPayload(roomInput.value);
      if (!parsed) {
        updateLinkBadge("Enter 4-letter Room Code", true);
        return;
      }
      connectToHostPeer(parsed.room, parsed.peer);
    };
    roomInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); linkRoomBtn.click(); }
    });

    /* ---------------- Camera QR Scanner (jsQR + BarcodeDetector) ---------------- */
    var qrStream = null;
    var qrTimer = null;
    var qrCanvas = document.createElement("canvas");
    var qrCtx = qrCanvas.getContext("2d", { willReadFrequently: true });

    function stopQrScanner() {
      if (qrTimer) { clearInterval(qrTimer); qrTimer = null; }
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
      connectToHostPeer(parsed.room, parsed.peer);
      return true;
    }

    function decodeQrImageSource(imgEl) {
      var jsqrFn = window.jsQR && (window.jsQR.default || window.jsQR);
      if (!jsqrFn) return false;
      var nw = imgEl.naturalWidth || imgEl.width || 640;
      var nh = imgEl.naturalHeight || imgEl.height || 480;
      var widths = [480, 800];
      for (var wi = 0; wi < widths.length; wi++) {
        var w = Math.min(nw, widths[wi]);
        var h = Math.max(120, Math.round(w * nh / (nw || 1)));
        qrCanvas.width = w; qrCanvas.height = h;
        qrCtx.drawImage(imgEl, 0, 0, w, h);
        var data = qrCtx.getImageData(0, 0, w, h);
        var code = jsqrFn(data.data, w, h, { inversionAttempts: "attemptBoth" });
        if (code && code.data && handleDecodedQr(code.data)) {
          return true;
        }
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
        img.onload = function () {
          if (!decodeQrImageSource(img)) {
            qrStatus.textContent = "QR not clear — move closer and tap 📸 Snap QR Photo again (or enter the 4-letter Room Code).";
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
      qrModal.hidden = false;
      if (!window.isSecureContext) {
        qrStatus.textContent = "Chrome blocks live camera preview on local files. Tap 📸 Snap QR Photo below (or host via HTTPS):";
        return;
      }
      qrStatus.textContent = "Starting camera…";
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        qrStatus.textContent = "Live camera unavailable — tap 📸 Snap QR Photo below or type the 4-letter Room Code.";
        return;
      }
      try {
        qrStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
        qrVideo.srcObject = qrStream;
        await qrVideo.play();
        qrStatus.textContent = "Point camera at the QR code on your laptop…";
        var jsqrFn = window.jsQR && (window.jsQR.default || window.jsQR);
        qrTimer = setInterval(function () {
          if (qrVideo.readyState < 2 || !qrVideo.videoWidth) return;
          var w = 320, h = Math.max(180, Math.round(320 * qrVideo.videoHeight / qrVideo.videoWidth));
          qrCanvas.width = w; qrCanvas.height = h;
          qrCtx.drawImage(qrVideo, 0, 0, w, h);
          if (jsqrFn) {
            var img = qrCtx.getImageData(0, 0, w, h);
            var code = jsqrFn(img.data, w, h, { inversionAttempts: "dontInvert" });
            if (code && code.data) {
              handleDecodedQr(code.data);
            }
          }
        }, 90);
      } catch (err) {
        qrStatus.textContent = "Live camera blocked — tap 📸 Snap QR Photo below or enter the 4-letter Room Code directly.";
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
      imuReadout.textContent = "α " + alpha.toFixed(0) + "° β " + beta.toFixed(0) + "° γ " + gamma.toFixed(0) + "°";
      emitPacket(false);
    }

    function onDeviceOrientation(ev) {
      if (ev.alpha === null && ev.beta === null && ev.gamma === null) return;
      gyroActive = true;
      gyroBtn.textContent = "✅ Gyro Active";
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
          gyroBtn.textContent = "✅ Gyro Active";
          gyroBtn.classList.add("active");
          quat = [q[0], q[1], q[2], q[3]];
          imuReadout.textContent = "60 Hz Sensor Active";
          emitPacket(false);
        });
        relSensor.addEventListener("error", function () {
          relSensor = null;
        });
        relSensor.start();
      } catch (e) {
        relSensor = null;
      }
    }

    gyroBtn.onclick = async function () {
      if (!window.isSecureContext) {
        imuReadout.textContent = "Local file blocked by Chrome (needs HTTPS) · Touch Pad on";
        setPadVisible(true);
        return;
      }
      try {
        if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
          var res = await DeviceOrientationEvent.requestPermission();
          if (res !== "granted") {
            imuReadout.textContent = "Gyro denied — use Touch Pad";
            setPadVisible(true);
            return;
          }
        }
        window.addEventListener("deviceorientation", onDeviceOrientation);
        gyroBtn.textContent = "✅ Gyro Ready";
        gyroBtn.classList.add("active");
        if ("wakeLock" in navigator && navigator.wakeLock) {
          navigator.wakeLock.request("screen").catch(function () {});
        }
        emitPacket(true);
        setTimeout(function () {
          if (!gyroActive) tryStartGenericSensor();
        }, 650);
        setTimeout(function () {
          if (!gyroActive) {
            imuReadout.textContent = "Enable Motion Sensors in Chrome Site Settings · Touch Pad on";
            setPadVisible(true);
          }
        }, 1400);
      } catch (err) {
        imuReadout.textContent = "Gyro requires HTTPS or Site Settings permission · Touch Pad on";
        setPadVisible(true);
      }
    };

    if (window.isSecureContext && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission !== "function") {
      window.addEventListener("deviceorientation", onDeviceOrientation);
    }

    /* ---------------- Touch Gimbal Pad (Fallback / Precision Control) ---------------- */
    var padRotDeg = 0, padTiltDeg = 0, padDragging = false;
    function setPadVisible(vis) {
      padActive = vis;
      touchStage.hidden = !vis;
      markerStage.hidden = vis;
      padBtn.classList.toggle("active", vis);
    }
    padBtn.onclick = function () { setPadVisible(!padActive); };

    function updatePadFromPointer(e) {
      var rect = tpGrid.getBoundingClientRect();
      var nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1));
      var ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1));
      tpPuck.style.left = (50 + nx * 44) + "%";
      tpPuck.style.top = (50 + ny * 44) + "%";
      // gamma drives body-probe rotate, beta drives body-probe tilt
      padRotDeg = nx * 95;
      padTiltDeg = -ny * 42;
      applyEulerOrientation(0, padTiltDeg, padRotDeg);
    }
    tpGrid.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      padDragging = true;
      if (tpGrid.setPointerCapture) tpGrid.setPointerCapture(e.pointerId);
      updatePadFromPointer(e);
    });
    tpGrid.addEventListener("pointermove", function (e) {
      if (!padDragging) return;
      e.preventDefault();
      updatePadFromPointer(e);
    });
    tpGrid.addEventListener("pointerup", function () { padDragging = false; });
    tpGrid.addEventListener("pointercancel", function () { padDragging = false; });
    tpGrid.addEventListener("dblclick", function () {
      tpPuck.style.left = "50%"; tpPuck.style.top = "50%";
      applyEulerOrientation(0, 0, 0);
    });

    /* ---------------- Grip, Freeze, Tare, Clutch ---------------- */
    function applyGripUI(g) {
      grip = g;
      gripBtn.textContent = g === "body" ? "🩺 Body Probe" : g === "standing" ? "🧍 Desk Stand" : "📱 Desk Flat";
      shellEl.classList.toggle("body-grip", g === "body");
      bodyBanner.hidden = g !== "body";
    }
    gripBtn.onclick = function () {
      var next = grip === "body" ? "standing" : grip === "standing" ? "flat" : "body";
      applyGripUI(next);
      emitPacket(true);
    };
    freezeBtn.onclick = function () {
      freeze = !freeze;
      freezeBtn.classList.toggle("active", freeze);
      freezeBtn.textContent = freeze ? "❄ Frozen" : "❄ Freeze";
      emitPacket(true);
    };
    tareBtn.onclick = function () {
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
      e.preventDefault();
      if (clutchBtn.setPointerCapture) clutchBtn.setPointerCapture(e.pointerId);
      setClutchState(true);
    });
    clutchBtn.addEventListener("pointerup", function (e) { e.preventDefault(); setClutchState(false); });
    clutchBtn.addEventListener("pointercancel", function () { setClutchState(false); });
    clutchBtn.addEventListener("lostpointercapture", function () { setClutchState(false); });

    setInterval(function () {
      if ((rtcConn && rtcConn.open) || serverRelayAvailable || gyroActive || padActive) emitPacket(true);
    }, 500);

    // Auto-connect if launched via URL query/hash (?room=XXXX&peer=sp2-host-xxxx)
    if (hostPeerId && room) {
      connectToHostPeer(room, hostPeerId);
    } else {
      updateLinkBadge();
    }

    window.__SP_CTRL = {
      setOrientation: function (a, b, g) { applyEulerOrientation(a, b, g); },
      setClutch: function (held) { setClutchState(held); },
      triggerTare: function () { tareBtn.click(); },
      setGrip: function (g) { applyGripUI(g); emitPacket(true); },
      setFreeze: function (f) {
        freeze = f;
        freezeBtn.classList.toggle("active", freeze);
        freezeBtn.textContent = freeze ? "❄ Frozen" : "❄ Freeze";
        emitPacket(true);
      },
      applyQrText: function (txt) { return handleDecodedQr(txt); },
      connectRoom: function (r, p) { connectToHostPeer(r, p); },
      getState: function () {
        return {
          room: room,
          grip: grip,
          clutch: clutch,
          tareSeq: tareSeq,
          freeze: freeze,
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
