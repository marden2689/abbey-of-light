import { onEnter, switchTab } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { playChord, playLabyrinthBell, setWakeLock, AbbeyShared } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { getLoadedTextureImage, getStoneTexture, loadIlluminatedImages } from '../core/textures.js';
import { emitGardenEvent } from '../core/garden-events.js';

 /* ============================================================
 * 3. TAB 1 — AUTHENTIC 11-CIRCUIT CHARTRES LABYRINTH
 * ============================================================ */
 export function initLabyrinth() {
 const wrap = document.getElementById('labyrinthWrapper');
 const canvas = document.getElementById('labyrinthCanvas');
 const ctx = canvas.getContext('2d');

 // Ring 1 = outermost, Ring 11 = innermost
 function ringRadius(ring) {
 return 0.435 - (ring - 1) * 0.0272;
 }

 // Build exact 44-quarter-arc non-overlapping Chartres unicursal path
 const pathPts = [];
 const PAD = 0.055; // angular inset from N/E/S/W axes so walls never collide
 const S = Math.PI * 0.5, W = Math.PI, N = Math.PI * 1.5, E = Math.PI * 2;

 function addPt(r, a, ring) {
 pathPts.push({ x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r, ring });
 }

 function addArc(ring, aStart, aEnd, steps = 16) {
 const r = ringRadius(ring);
 for (let i = 0; i <= steps; i++) {
 const t = i / steps;
 addPt(r, aStart + (aEnd - aStart) * t, ring);
 }
 }

 function addRadial(rFrom, rTo, angle, ringTo, steps = 6) {
 for (let i = 1; i <= steps; i++) {
 const t = i / steps;
 addPt(rFrom + (rTo - rFrom) * t, angle, ringTo);
 }
 }

 // 1. South entrance slightly right of centerline, entering cleanly into Ring 5
 const ENT_START = S - 0.01; // ~89.4° (slightly right of vertical 6 o'clock)
 const ENT_END = S; // 90.0° (centered between SW 4->3/2->1 and SE 5->6/3->4/1->2)
 addPt(0.475, ENT_START, 1);
 {
 const rFrom = 0.475, rTo = ringRadius(5), steps = 10;
 for (let i = 1; i <= steps; i++) {
 const t = i / steps;
 addPt(rFrom + (rTo - rFrom) * t, ENT_START + (ENT_END - ENT_START) * t, 5);
 }
 }

 // 2. Outer SW Quadrant (Rings 5 -> 4 -> 3 -> 2 -> 1)
 addArc(5, ENT_END, W - PAD);
 addRadial(ringRadius(5), ringRadius(4), W - PAD, 4);
 addArc(4, W - PAD, S + PAD);
 addRadial(ringRadius(4), ringRadius(3), S + PAD, 3);
 addArc(3, S + PAD, W - PAD);
 addRadial(ringRadius(3), ringRadius(2), W - PAD, 2);
 addArc(2, W - PAD, S + PAD);
 addRadial(ringRadius(2), ringRadius(1), S + PAD, 1);
 addArc(1, S + PAD, W - PAD);

 // 3. Cross West into Outer NW Quadrant (Rings 1 -> 2 -> 3 -> 4 -> 5)
 addArc(1, W - PAD, W + PAD, 4);
 addArc(1, W + PAD, N - PAD);
 addRadial(ringRadius(1), ringRadius(2), N - PAD, 2);
 addArc(2, N - PAD, W + PAD);
 addRadial(ringRadius(2), ringRadius(3), W + PAD, 3);
 addArc(3, W + PAD, N - PAD);
 addRadial(ringRadius(3), ringRadius(4), N - PAD, 4);
 addArc(4, N - PAD, W + PAD);
 addRadial(ringRadius(4), ringRadius(5), W + PAD, 5);
 addArc(5, W + PAD, N - PAD);

 // 4. Cross North into Outer NE Quadrant (Rings 5 -> 4 -> 3 -> 2 -> 1)
 addArc(5, N - PAD, N + PAD, 4);
 addArc(5, N + PAD, E - PAD);
 addRadial(ringRadius(5), ringRadius(4), E - PAD, 4);
 addArc(4, E - PAD, N + PAD);
 addRadial(ringRadius(4), ringRadius(3), N + PAD, 3);
 addArc(3, N + PAD, E - PAD);
 addRadial(ringRadius(3), ringRadius(2), E - PAD, 2);
 addArc(2, E - PAD, N + PAD);
 addRadial(ringRadius(2), ringRadius(1), N + PAD, 1);
 addArc(1, N + PAD, E - PAD);

 // 5. Cross East into Outer SE Quadrant (Rings 1 -> 2 -> 3 -> 4 -> 5)
 addArc(1, E - PAD, E + PAD, 4);
 addArc(1, 0 + PAD, S - PAD);
 addRadial(ringRadius(1), ringRadius(2), S - PAD, 2);
 addArc(2, S - PAD, 0 + PAD);
 addRadial(ringRadius(2), ringRadius(3), 0 + PAD, 3);
 addArc(3, 0 + PAD, S - PAD);
 addRadial(ringRadius(3), ringRadius(4), S - PAD, 4);
 addArc(4, S - PAD, 0 + PAD);
 addRadial(ringRadius(4), ringRadius(5), 0 + PAD, 5);
 addArc(5, 0 + PAD, S - PAD);

 // 6. Turn onto Ring 6 and circle full CCW (SE6 -> NE6 -> NW6 -> SW6)
 addRadial(ringRadius(5), ringRadius(6), S - PAD, 6);
 addArc(6, S - PAD, -3 * Math.PI * 0.5 + PAD, 64);

 // 7. Pass straight inward from Ring 6 to Ring 11 at South
 addRadial(ringRadius(6), ringRadius(11), S + PAD, 11, 14);

 // 8. Inner SW Quadrant (Rings 11 -> 10 -> 9 -> 8 -> 7)
 addArc(11, S + PAD, W - PAD);
 addRadial(ringRadius(11), ringRadius(10), W - PAD, 10);
 addArc(10, W - PAD, S + PAD);
 addRadial(ringRadius(10), ringRadius(9), S + PAD, 9);
 addArc(9, S + PAD, W - PAD);
 addRadial(ringRadius(9), ringRadius(8), W - PAD, 8);
 addArc(8, W - PAD, S + PAD);
 addRadial(ringRadius(8), ringRadius(7), S + PAD, 7);
 addArc(7, S + PAD, W - PAD);

 // 9. Cross West into Inner NW Quadrant (Rings 7 -> 8 -> 9 -> 10 -> 11)
 addArc(7, W - PAD, W + PAD, 4);
 addArc(7, W + PAD, N - PAD);
 addRadial(ringRadius(7), ringRadius(8), N - PAD, 8);
 addArc(8, N - PAD, W + PAD);
 addRadial(ringRadius(8), ringRadius(9), W + PAD, 9);
 addArc(9, W + PAD, N - PAD);
 addRadial(ringRadius(9), ringRadius(10), N - PAD, 10);
 addArc(10, N - PAD, W + PAD);
 addRadial(ringRadius(10), ringRadius(11), W + PAD, 11);
 addArc(11, W + PAD, N - PAD);

 // 10. Cross North into Inner NE Quadrant (Rings 11 -> 10 -> 9 -> 8 -> 7)
 addArc(11, N - PAD, N + PAD, 4);
 addArc(11, N + PAD, E - PAD);
 addRadial(ringRadius(11), ringRadius(10), E - PAD, 10);
 addArc(10, E - PAD, N + PAD);
 addRadial(ringRadius(10), ringRadius(9), N + PAD, 9);
 addArc(9, N + PAD, E - PAD);
 addRadial(ringRadius(9), ringRadius(8), E - PAD, 8);
 addArc(8, E - PAD, N + PAD);
 addRadial(ringRadius(8), ringRadius(7), N + PAD, 7);
 addArc(7, N + PAD, E - PAD);

 // 11. Cross East into Inner SE Quadrant (Rings 7 -> 8 -> 9 -> 10 -> 11)
 addArc(7, E - PAD, E + PAD, 4);
 addArc(7, 0 + PAD, S - PAD);
 addRadial(ringRadius(7), ringRadius(8), S - PAD, 8);
 addArc(8, S - PAD, 0 + PAD);
 addRadial(ringRadius(8), ringRadius(9), 0 + PAD, 9);
 addArc(9, 0 + PAD, S - PAD);
 addRadial(ringRadius(9), ringRadius(10), S - PAD, 10);
 addArc(10, S - PAD, 0 + PAD);
 addRadial(ringRadius(10), ringRadius(11), 0 + PAD, 11);
 addArc(11, 0 + PAD, S - PAD);

 // 12. Enter the 6-petal Center Rosette
 addRadial(ringRadius(11), 0.0, S - PAD, 11, 10);

 const maxIdx = pathPts.length - 1;
 const cumLen = new Float64Array(pathPts.length);
 cumLen[0] = 0;
 for (let i = 1; i <= maxIdx; i++) {
 cumLen[i] = cumLen[i - 1] + Math.hypot(pathPts[i].x - pathPts[i - 1].x, pathPts[i].y - pathPts[i - 1].y);
 }
 const totalLen = cumLen[maxIdx] || 1;
 const STEP_DIST = totalLen * 0.018;
 const KEY_STEP_DIST = totalLen * 0.008;

 let pos = 0; // true Euclidean arc-length along the path (0 .. totalLen)
 let dragging = false;
 let autoWalk = false;
 let completedThisWalk = false;
 let lastFrameTime = null;
 let chimeAccum = 0;
 let lastRosetteTapMs = 0;
 let labRippleStartMs = 0;
 const LAB_RIPPLE_MS = 3200;
 const LAB_TAP_COOLDOWN_MS = 2800;
 let driftStartPos = 0;
 let driftTargetPos = 0;
 let driftStartMs = 0;
 let isDrifting = false;
 const DRIFT_DURATION_MS = 2400; // contemplative eased glide per rosette step

 function startDriftTo(target) {
 driftStartPos = pos;
 driftTargetPos = Math.max(0, Math.min(totalLen, target));
 driftStartMs = performance.now();
 isDrifting = Math.abs(driftTargetPos - driftStartPos) > 0.0005;
 }

 // Contemplative time-based durations (seconds for full walk)
 const PACE_DUR = { still: 240, contemplative: 180, unrushed: 90 };

 function getPtAt(dist) {
 const clamped = Math.max(0, Math.min(totalLen, dist));
 let lo = 0, hi = maxIdx;
 while (lo < hi) {
 const mid = (lo + hi) >> 1;
 if (cumLen[mid] < clamped) lo = mid + 1;
 else hi = mid;
 }
 const i1 = lo;
 const i0 = Math.max(0, i1 - 1);
 const seg = cumLen[i1] - cumLen[i0];
 const frac = seg > 1e-9 ? (clamped - cumLen[i0]) / seg : 0;
 const p0 = pathPts[i0], p1 = pathPts[i1];
 return {
 x: p0.x + (p1.x - p0.x) * frac,
 y: p0.y + (p1.y - p0.y) * frac,
 ring: p0.ring,
 idx: i0
 };
 }

 function syncLabWake() {
 if (window.AbbeyShared && window.AbbeyShared.setWakeLock) window.AbbeyShared.setWakeLock('labyrinth', Boolean(autoWalk));
 }
 function updateLabUI() {
 syncLabWake();
 const pct = Math.round((pos / totalLen) * 100);
 const cur = getPtAt(pos);
 document.getElementById('circuitBadge').textContent = `Circuit ${cur.ring} of 11`;
 document.getElementById('progressBadge').textContent = `${pct}% Walked`;
 document.getElementById('labProgressBar').style.width = `${pct}%`;
 const phase = pct < 34 ? 'Purgation (Releasing)' : pct < 75 ? 'Illumination (Receiving)' : pct < 100 ? 'Union (Entering the Center)' : 'Stillness at the Center';
 document.getElementById('labPhase').textContent = phase;
 }

 function onReachCenter() {
 if (completedThisWalk) return;
 completedThisWalk = true;
 autoWalk = false;
 document.getElementById('labAutoBtn').classList.remove('active');
 document.getElementById('labAutoBtn').textContent = 'Auto-Walk';
 appState.walks += 1;
 emitGardenEvent('labyrinth_walk_complete');
 saveState();
 playChord();
 document.getElementById('blessingModal').classList.remove('hidden');
 }

 function resizeLab() {
 const rect = wrap.getBoundingClientRect();
 if (rect.width <= 0) return;
 const dpr = Math.min(window.devicePixelRatio || 1, 2);
 canvas.width = Math.round(rect.width * dpr);
 canvas.height = Math.round(rect.height * dpr);
 ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
 drawLab(performance.now());
 }

 const LAB_SCHEMES = {
 chartres: { bg0: '#2a2433', bg1: '#14101c', lun: '#332c3d', lunStr: 'rgba(224, 168, 38, 0.25)', disc: '#1d1826', mortar: '#110d18', path: '#d8cbb4', trail: 'rgba(224, 168, 38, 0.68)', rosBg: '#251e30', rosStr: '#e0a826', rosPetal: 'rgba(224, 168, 38, 0.22)', core: '#f7d682' },
 parchment: { bg0: '#473628', bg1: '#1f1610', lun: '#594230', lunStr: 'rgba(232, 184, 96, 0.35)', disc: '#33251a', mortar: '#1c130c', path: '#efe1c1', trail: 'rgba(196, 62, 34, 0.72)', rosBg: '#3d2a1c', rosStr: '#e8b860', rosPetal: 'rgba(196, 62, 34, 0.25)', core: '#ffe291' },
 moss: { bg0: '#1f3b31', bg1: '#0e1d17', lun: '#274a3d', lunStr: 'rgba(167, 224, 184, 0.30)', disc: '#162b23', mortar: '#0c1713', path: '#c9d8c5', trail: 'rgba(224, 168, 38, 0.70)', rosBg: '#1c382c', rosStr: '#a7e0b8', rosPetal: 'rgba(78, 194, 146, 0.24)', core: '#f7d682' },
 woad: { bg0: '#1b2e4d', bg1: '#0d1629', lun: '#243c63', lunStr: 'rgba(142, 197, 255, 0.32)', disc: '#14233d', mortar: '#0a1221', path: '#c8d8f0', trail: 'rgba(247, 214, 130, 0.72)', rosBg: '#182b4a', rosStr: '#8ec5ff', rosPetal: 'rgba(142, 197, 255, 0.22)', core: '#fff3c9' },
 obsidian: { bg0: '#16141a', bg1: '#09080b', lun: '#1a1820', lunStr: 'rgba(224, 168, 38, 0.14)', disc: '#100f14', mortar: '#070609', path: '#3e3a46', trail: 'rgba(224, 168, 38, 0.42)', rosBg: '#141219', rosStr: '#b38b34', rosPetal: 'rgba(224, 168, 38, 0.10)', core: '#e8c97a' }
 };

 const LAB_ILLUM_PLATES = {
 chartres: './assets/illuminated/labyrinth/labyrinth-chartres-stone.webp',
 parchment: './assets/illuminated/labyrinth/labyrinth-parchment.webp',
 moss: './assets/illuminated/labyrinth/labyrinth-cloister-moss.webp',
 woad: './assets/illuminated/labyrinth/labyrinth-midnight-woad.webp',
 obsidian: './assets/illuminated/labyrinth/labyrinth-obsidian-ash.webp',
 'lit-purple': './assets/illuminated/labyrinth/labyrinth-liturgical-purple.webp',
 'lit-green': './assets/illuminated/labyrinth/labyrinth-liturgical-green.webp',
 'lit-red': './assets/illuminated/labyrinth/labyrinth-liturgical-red.webp',
 'lit-white': './assets/illuminated/labyrinth/labyrinth-liturgical-white-gold.webp'
 };
 const labPlateCache = {};
 function getLabyrinthPlateImage(key) {
 const src = LAB_ILLUM_PLATES[key] || LAB_ILLUM_PLATES.chartres;
 if (!labPlateCache[src]) {
 const img = new Image();
 img.src = src;
 img.onload = () => { try { drawLab(performance.now()); } catch (e) {} };
 labPlateCache[src] = img;
 }
 return labPlateCache[src];
 }
 function getActiveLabyrinthPlateKey() {
 const key = appState.labScheme || 'chartres';
 if (key === 'liturgical') {
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date()) : null;
 const sName = String((astro && astro.seasonName) || '').toLowerCase();
 if (/advent|lent/.test(sName)) return 'lit-purple';
 if (/pentecost|martyr|passion|palm/.test(sName)) return 'lit-red';
 if (/christmas|easter|epiphany/.test(sName)) return 'lit-white';
 return 'lit-green';
 }
 return LAB_ILLUM_PLATES[key] ? key : 'chartres';
 }

 function getActiveLabScheme() {
 const key = appState.labScheme || 'chartres';
 if (key === 'liturgical') {
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date()) : null;
 const sHex = (astro && astro.seasonHex) ? astro.seasonHex : '#e0a826';
 return { bg0: '#262033', bg1: '#120e1a', lun: '#2e273d', lunStr: sHex + '66', disc: '#1b1626', mortar: '#0e0b14', path: '#e8dcc6', trail: sHex, rosBg: '#221c30', rosStr: sHex, rosPetal: sHex + '38', core: '#fff0bd' };
 }
 return LAB_SCHEMES[key] || LAB_SCHEMES.chartres;
 }

 function drawLab(nowMs) {
 const w = wrap.getBoundingClientRect().width;
 if (w <= 0) return;
 ctx.clearRect(0, 0, w, w);
 const pal = getActiveLabScheme();

 // Sanctuary stone backdrop
 const bg = ctx.createRadialGradient(w * 0.5, w * 0.5, w * 0.08, w * 0.5, w * 0.5, w * 0.52);
 bg.addColorStop(0, pal.bg0);
 bg.addColorStop(1, pal.bg1);
 ctx.fillStyle = bg;
 ctx.fillRect(0, 0, w, w);

 const illumActive = isIlluminated();
 const labPlate = illumActive ? getLabyrinthPlateImage(getActiveLabyrinthPlateKey()) : null;
 const hasIllumPlate = Boolean(illumActive && labPlate && labPlate.complete && labPlate.naturalWidth > 0);

 if (hasIllumPlate) {
 // Draw photorealistic 1:1 stone floor plate cleanly without opaque Classic SVG overlays
 ctx.save();
 ctx.drawImage(labPlate, 0, 0, w, w);
 ctx.restore();
 } else {
 // Classic Mode (or fallback before plate loads): full vector Chartres floor
 const lunations = 72;
 ctx.fillStyle = pal.lun;
 ctx.strokeStyle = pal.lunStr;
 ctx.lineWidth = 1;
 for (let i = 0; i < lunations; i++) {
 const a = (i / lunations) * Math.PI * 2;
 ctx.beginPath();
 ctx.arc(w * (0.5 + Math.cos(a) * 0.466), w * (0.5 + Math.sin(a) * 0.466), w * 0.015, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 }

 // Dark carved stone disc
 ctx.fillStyle = pal.disc;
 ctx.beginPath();
 ctx.arc(w * 0.5, w * 0.5, w * 0.456, 0, Math.PI * 2);
 ctx.fill();

 if (illumActive) {
 const stone = getLoadedTextureImage('stone') || getStoneTexture(w, w, { seed: 407 });
 if (stone) {
 ctx.save();
 ctx.beginPath();
 ctx.arc(w * 0.5, w * 0.5, w * 0.456, 0, Math.PI * 2);
 ctx.clip();
 ctx.globalAlpha = 0.28;
 ctx.drawImage(stone, 0, 0, w, w);
 ctx.globalAlpha = 1;
 const moss = ctx.createRadialGradient(w * 0.5, w * 0.5, w * 0.30, w * 0.5, w * 0.5, w * 0.46);
 moss.addColorStop(0, 'rgba(0,0,0,0)');
 moss.addColorStop(1, 'rgba(18, 28, 18, 0.46)');
 ctx.fillStyle = moss;
 ctx.fillRect(0, 0, w, w);
 ctx.restore();
 }
 }

 // Radial limestone paving joints
 ctx.strokeStyle = 'rgba(255, 240, 210, 0.05)';
 ctx.lineWidth = 1;
 for (let i = 0; i < 24; i++) {
 const a = (i / 24) * Math.PI * 2;
 ctx.beginPath();
 ctx.moveTo(w * (0.5 + Math.cos(a) * 0.14), w * (0.5 + Math.sin(a) * 0.14));
 ctx.lineTo(w * (0.5 + Math.cos(a) * 0.45), w * (0.5 + Math.sin(a) * 0.45));
 ctx.stroke();
 }

 // Trace full path: dark carved mortar border then pale walkable corridor
 ctx.lineCap = 'round';
 ctx.lineJoin = 'round';

 ctx.beginPath();
 for (let i = 0; i <= maxIdx; i++) {
 const px = pathPts[i].x * w, py = pathPts[i].y * w;
 if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
 }
 ctx.strokeStyle = pal.mortar;
 ctx.lineWidth = w * 0.0265;
 ctx.stroke();

 ctx.strokeStyle = pal.path;
 ctx.lineWidth = w * 0.0185;
 ctx.stroke();
 }

 // Walked trail (subtle translucent glow over Illuminated stone, solid accent in Classic)
 ctx.lineCap = 'round';
 ctx.lineJoin = 'round';
 const curPt = getPtAt(pos);
 if (pos > 0.0005) {
 ctx.save();
 ctx.beginPath();
 for (let i = 0; i <= curPt.idx; i++) {
 const px = pathPts[i].x * w, py = pathPts[i].y * w;
 if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
 }
 ctx.lineTo(curPt.x * w, curPt.y * w);
 if (hasIllumPlate) {
 ctx.strokeStyle = pal.trail;
 ctx.globalAlpha = 0.42;
 ctx.lineWidth = w * 0.014;
 ctx.shadowColor = '#f7d682';
 ctx.shadowBlur = w * 0.018;
 } else {
 ctx.strokeStyle = pal.trail;
 ctx.lineWidth = w * 0.011;
 }
 ctx.stroke();
 ctx.restore();
 }

 // 6-Petal Center Rosette (translucent glow only in Illuminated Mode so stone rosette shines through)
 const atCenter = pos >= totalLen - 0.004;
 ctx.save();
 ctx.translate(w * 0.5, w * 0.5);
 if (atCenter) {
 const rPulse = 1 + Math.sin((nowMs || 0) * 0.0028) * 0.14;
 const cGlow = ctx.createRadialGradient(0, 0, w * 0.02, 0, 0, w * 0.22 * rPulse);
 cGlow.addColorStop(0, 'rgba(255, 232, 150, 0.62)');
 cGlow.addColorStop(0.55, 'rgba(224, 168, 38, 0.24)');
 cGlow.addColorStop(1, 'rgba(224, 168, 38, 0)');
 ctx.fillStyle = cGlow;
 ctx.beginPath();
 ctx.arc(0, 0, w * 0.22 * rPulse, 0, Math.PI * 2);
 ctx.fill();
 }
 if (!hasIllumPlate) {
 ctx.fillStyle = pal.rosBg;
 ctx.strokeStyle = pal.rosStr;
 ctx.lineWidth = atCenter ? 2.2 : 1.6;
 ctx.beginPath();
 ctx.arc(0, 0, w * 0.125, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 for (let p = 0; p < 6; p++) {
 const a = (p / 6) * Math.PI * 2;
 ctx.fillStyle = pal.rosPetal;
 ctx.beginPath();
 ctx.arc(Math.cos(a) * w * 0.058, Math.sin(a) * w * 0.058, w * 0.044, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 }
 ctx.fillStyle = pal.core;
 ctx.beginPath();
 ctx.arc(0, 0, w * 0.022, 0, Math.PI * 2);
 ctx.fill();
 }
 if (labRippleStartMs > 0) {
 const elapsed = (nowMs || 0) - labRippleStartMs;
 if (elapsed >= 0 && elapsed < LAB_RIPPLE_MS) {
 const t = elapsed / LAB_RIPPLE_MS;
 const eased = 1 - Math.pow(1 - t, 2);
 const rad = w * (0.06 + eased * 0.34);
 const alpha = (1 - t) * 0.58;
 ctx.strokeStyle = pal.rosStr;
 ctx.globalAlpha = alpha;
 ctx.lineWidth = Math.max(1, 2.8 * (1 - t * 0.6));
 ctx.beginPath();
 ctx.arc(0, 0, rad, 0, Math.PI * 2);
 ctx.stroke();
 ctx.globalAlpha = 1;
 } else if (elapsed >= LAB_RIPPLE_MS) {
 labRippleStartMs = 0;
 }
 }
 ctx.restore();

 // Walker Orb with breathing halo pulse
 const orb = getPtAt(pos);
 const ox = orb.x * w, oy = orb.y * w;
 const breath = 1 + Math.sin((nowMs || 0) * 0.0022) * 0.22;
 const halo = ctx.createRadialGradient(ox, oy, w * 0.004, ox, oy, w * 0.042 * breath);
 halo.addColorStop(0, 'rgba(255, 240, 185, 0.95)');
 halo.addColorStop(0.45, 'rgba(224, 168, 38, 0.45)');
 halo.addColorStop(1, 'rgba(224, 168, 38, 0)');
 ctx.fillStyle = halo;
 ctx.beginPath();
 ctx.arc(ox, oy, w * 0.042 * breath, 0, Math.PI * 2);
 ctx.fill();

 // Subtle breath-cadence ring (4s inhale / 4s exhale)
 const bCycle = ((nowMs || 0) * 0.001) % 8;
 const bNorm = bCycle < 4 ? (bCycle / 4) : (1 - (bCycle - 4) / 4);
 ctx.strokeStyle = `rgba(247, 214, 130, ${(0.22 + bNorm * 0.45).toFixed(2)})`;
 ctx.lineWidth = 1.4;
 ctx.beginPath();
 ctx.arc(ox, oy, w * (0.022 + bNorm * 0.022), 0, Math.PI * 2);
 ctx.stroke();

 ctx.fillStyle = '#fff7d6';
 ctx.strokeStyle = '#c47b19';
 ctx.lineWidth = 1.8;
 ctx.beginPath();
 ctx.arc(ox, oy, w * 0.0135, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 }

 function moveNearPointer(clientX, clientY) {
 const rect = canvas.getBoundingClientRect();
 const nx = (clientX - rect.left) / rect.width;
 const ny = (clientY - rect.top) / rect.height;
 const curIdx = getPtAt(pos).idx;
 const searchStart = Math.max(0, curIdx - 28);
 const searchEnd = Math.min(maxIdx, curIdx + 48);
 let bestIdx = curIdx, bestD = 999;
 for (let i = searchStart; i <= searchEnd; i++) {
 const dx = pathPts[i].x - nx, dy = pathPts[i].y - ny;
 const d = dx * dx + dy * dy;
 if (d < bestD) { bestD = d; bestIdx = i; }
 }
 if (bestD < 0.012) {
 pos = cumLen[bestIdx];
 updateLabUI();
 if (pos >= totalLen - 0.004) onReachCenter();
 }
 }

 canvas.addEventListener('pointerdown', e => {
 const rect = canvas.getBoundingClientRect();
 const nx = (e.clientX - rect.left) / rect.width;
 const ny = (e.clientY - rect.top) / rect.height;
 const distCenter = Math.hypot(nx - 0.5, ny - 0.5);
 if (distCenter < 0.13) {
 autoWalk = false;
 document.getElementById('labAutoBtn').classList.remove('active');
 document.getElementById('labAutoBtn').textContent = 'Auto-Walk';
 const nowMs = performance.now();
 if (nowMs - lastRosetteTapMs < LAB_TAP_COOLDOWN_MS) {
 return; // let the bell & ripple settle before advancing again
 }
 lastRosetteTapMs = nowMs;
 labRippleStartMs = nowMs;
 const basePos = isDrifting ? driftTargetPos : pos;
 if (basePos < totalLen) {
 startDriftTo(basePos + STEP_DIST);
 playLabyrinthBell(0.85);
 } else {
 playLabyrinthBell(0.7);
 }
 return;
 }
 dragging = true;
 autoWalk = false;
 isDrifting = false;
 document.getElementById('labAutoBtn').classList.remove('active');
 document.getElementById('labAutoBtn').textContent = 'Auto-Walk';
 moveNearPointer(e.clientX, e.clientY);
 });
 window.addEventListener('pointermove', e => { if (dragging) moveNearPointer(e.clientX, e.clientY); });
 window.addEventListener('pointerup', () => { dragging = false; });

 window.addEventListener('keydown', e => {
 if (!document.getElementById('tab-labyrinth').classList.contains('active')) return;
 if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'd') {
 pos = Math.min(totalLen, pos + KEY_STEP_DIST); updateLabUI(); if (pos >= totalLen - 0.002) onReachCenter();
 } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 's' || e.key === 'a') {
 pos = Math.max(0, pos - KEY_STEP_DIST); updateLabUI();
 }
 });

 document.getElementById('labFwdBtn').addEventListener('click', () => {
 const basePos = isDrifting ? driftTargetPos : pos;
 startDriftTo(basePos + STEP_DIST); labRippleStartMs = performance.now(); playLabyrinthBell(0.78);
 });
 document.getElementById('labBackBtn').addEventListener('click', () => {
 const basePos = isDrifting ? driftTargetPos : pos;
 startDriftTo(basePos - STEP_DIST); labRippleStartMs = performance.now(); playLabyrinthBell(0.62);
 });
 document.getElementById('labResetBtn').addEventListener('click', () => {
 pos = 0; completedThisWalk = false; autoWalk = false; isDrifting = false;
 document.getElementById('labAutoBtn').classList.remove('active');
 document.getElementById('labAutoBtn').textContent = 'Auto-Walk';
 updateLabUI();
 });
 let returnWalk = false;
 document.getElementById('labReturnBtn').addEventListener('click', () => {
 returnWalk = !returnWalk;
 if (returnWalk && pos <= 0) pos = totalLen;
 autoWalk = returnWalk;
 lastFrameTime = null;
 const btn = document.getElementById('labReturnBtn');
 btn.classList.toggle('active', returnWalk);
 btn.textContent = returnWalk ? 'Pause Return' : 'Return Walk';
 const sm1 = document.getElementById('labStageMarker'); if (sm1) sm1.textContent = returnWalk ? 'Returning Outward' : 'Outbound';
 if (returnWalk) playLabyrinthBell(0.75);
 });
 document.getElementById('labAutoBtn').addEventListener('click', e => {
 if (pos >= totalLen - 0.002) { pos = 0; completedThisWalk = false; }
 autoWalk = !autoWalk;
 lastFrameTime = null;
 e.target.classList.toggle('active', autoWalk);
 e.target.textContent = autoWalk ? 'Pause Walk' : 'Auto-Walk';
 if (autoWalk) { isDrifting = false; playLabyrinthBell(0.8); }
 });

 function updatePaceButtons() {
 document.querySelectorAll('.pace-btn[data-pace]').forEach(btn => {
 btn.classList.toggle('active', btn.getAttribute('data-pace') === appState.autoWalkPace);
 });
 }
 document.querySelectorAll('.pace-btn[data-pace]').forEach(btn => {
 btn.addEventListener('click', () => {
 appState.autoWalkPace = btn.getAttribute('data-pace');
 saveState();
 updatePaceButtons();
 });
 });

 const restBtn = document.getElementById('blessingRestBtn');
 if (restBtn) {
 restBtn.addEventListener('click', () => {
 document.getElementById('blessingModal').classList.add('hidden');
 document.getElementById('labPhase').textContent = 'Resting at the Center';
 const sm2 = document.getElementById('labStageMarker'); if (sm2) sm2.textContent = 'Stillness';
 showToast('Resting in the glow at the center.');
 });
 }
 function updateLabSchemeButtons() {
 const cur = appState.labScheme || 'chartres';
 document.querySelectorAll('[data-lab-scheme]').forEach(btn => {
 btn.classList.toggle('active', btn.getAttribute('data-lab-scheme') === cur);
 });
 }
 document.querySelectorAll('[data-lab-scheme]').forEach(btn => {
 btn.addEventListener('click', () => {
 appState.labScheme = btn.getAttribute('data-lab-scheme');
 saveState();
 updateLabSchemeButtons();
 drawLab(performance.now());
 });
 });
 const labBellBtn = document.getElementById('labBellToggleBtn');
 function syncLabBellBtn() {
 if (!labBellBtn) return;
 const on = appState.labBellEnabled !== false;
 labBellBtn.classList.toggle('active', on);
 labBellBtn.textContent = on ? 'Bell: On' : 'Bell: Off';
 }
 if (labBellBtn) {
 labBellBtn.addEventListener('click', () => {
 appState.labBellEnabled = !(appState.labBellEnabled !== false);
 saveState();
 syncLabBellBtn();
 showToast(appState.labBellEnabled ? 'Labyrinth bell enabled.' : 'Labyrinth bell muted.');
 });
 }
 syncLabBellBtn();
 updateLabSchemeButtons();
 document.getElementById('blessingChapelBtn').addEventListener('click', () => {
 document.getElementById('blessingModal').classList.add('hidden');
 switchTab('chapel');
 });
 document.getElementById('blessingAgainBtn').addEventListener('click', () => {
 document.getElementById('blessingModal').classList.add('hidden');
 pos = 0; completedThisWalk = false; updateLabUI();
 });
 const blessingReturnBtn = document.getElementById('blessingReturnBtn');
 if (blessingReturnBtn) {
 blessingReturnBtn.addEventListener('click', () => {
 document.getElementById('blessingModal').classList.add('hidden');
 returnWalk = true;
 if (pos <= 0) pos = totalLen;
 autoWalk = true;
 lastFrameTime = null;
 const rb = document.getElementById('labReturnBtn');
 if (rb) { rb.classList.add('active'); rb.textContent = 'Pause Return'; }
 const sm3 = document.getElementById('labStageMarker'); if (sm3) sm3.textContent = 'Returning Outward';
 playLabyrinthBell(0.75);
 updateLabUI();
 });
 }

 function labLoop(nowMs) {
 if (autoWalk) {
 if (lastFrameTime !== null) {
 const dt = Math.min(0.1, (nowMs - lastFrameTime) / 1000);
 const dur = PACE_DUR[appState.autoWalkPace] || 180;
 if (returnWalk) {
 pos = Math.max(0, pos - (totalLen / dur) * dt);
 if (pos <= 0) {
 returnWalk = false; autoWalk = false;
 document.getElementById('labReturnBtn').classList.remove('active');
 document.getElementById('labReturnBtn').textContent = 'Return Walk';
 document.getElementById('labAutoBtn').classList.remove('active');
 document.getElementById('labAutoBtn').textContent = 'Auto-Walk';
 const sm4 = document.getElementById('labStageMarker'); if (sm4) sm4.textContent = 'Exited to Threshold';
 playLabyrinthBell(0.9);
 }
 } else {
 pos = Math.min(totalLen, pos + (totalLen / dur) * dt);
 }
 chimeAccum += dt;
 if (chimeAccum >= 11) {
 chimeAccum = 0;
 labRippleStartMs = performance.now();
 playLabyrinthBell(0.55);
 }
 updateLabUI();
 if (pos >= totalLen - 0.002) onReachCenter();
 }
 lastFrameTime = nowMs;
 } else {
 lastFrameTime = null;
 if (isDrifting) {
 const elapsed = nowMs - driftStartMs;
 const t = Math.max(0, Math.min(1, elapsed / DRIFT_DURATION_MS));
 // Smooth ease-in-out cubic for an unhurried, contemplative glide
 const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
 pos = driftStartPos + (driftTargetPos - driftStartPos) * eased;
 updateLabUI();
 if (t >= 1) {
 pos = driftTargetPos;
 isDrifting = false;
 updateLabUI();
 if (pos >= totalLen - 0.002) onReachCenter();
 }
 }
 }
 const labPanelEl = document.getElementById('tab-labyrinth');
 const isLabActive = labPanelEl && labPanelEl.classList.contains('active');
 if (isLabActive) {
 drawLab(nowMs);
 }
 if (!document.hidden && (isLabActive || autoWalk || isDrifting)) {
 labRafId = requestAnimationFrame(labLoop);
 } else {
 labRafId = null;
 lastFrameTime = null;
 }
 }

 let labRafId = null;
 function startLabLoop() {
 if (labRafId !== null || document.hidden) return;
 const labPanelEl = document.getElementById('tab-labyrinth');
 if ((labPanelEl && labPanelEl.classList.contains('active')) || autoWalk || isDrifting) {
 labRafId = requestAnimationFrame(labLoop);
 }
 }
 const labPanelEl = document.getElementById('tab-labyrinth');
 if (labPanelEl) {
 new MutationObserver(() => {
 if (labPanelEl.classList.contains('active') && !document.hidden) {
 requestAnimationFrame(resizeLab);
 startLabLoop();
 }
 }).observe(labPanelEl, { attributes: true, attributeFilter: ['class'] });
 }
 document.addEventListener('visibilitychange', () => {
 if (!document.hidden) startLabLoop();
 });

 window.addEventListener('resize', resizeLab);
 window.addEventListener('orientationchange', () => setTimeout(resizeLab, 180));
 onEnter.labyrinth = () => { requestAnimationFrame(resizeLab); updateLabUI(); startLabLoop(); };
 const onLabTexReady = () => { if (labPanelEl && labPanelEl.classList.contains('active')) drawLab(performance.now()); };
 if (isIlluminated()) loadIlluminatedImages(onLabTexReady);
 onVisualModeChange(() => {
 if (isIlluminated()) loadIlluminatedImages(onLabTexReady);
 onLabTexReady();
 });
 updatePaceButtons();
 updateLabUI();
 resizeLab();
 startLabLoop();
 }

