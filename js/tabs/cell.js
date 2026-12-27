import { onEnter, switchTab } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { playChime, AbbeyShared } from '../core/audio.js';
import { showToast, unlockRefreshCallbacks, getUnlockMetrics, CELL_DECOR_CATALOG, renderUnlockLedger, checkAllUnlocks } from '../core/unlocks.js';
import { isIlluminated } from '../core/visual-mode.js';
import { getLoadedTextureImage, getOakTexture, loadIlluminatedImages, loadIlluminatedProps, getLoadedPropImage } from '../core/textures.js';

 export function initCellDesk() {
 const panel = document.getElementById('tab-cell');
 const shell = document.getElementById('cellSceneShell');
 const wrap = document.getElementById('cellCanvasWrap');
 const canvas = document.getElementById('cellDeskCanvas');
 const toggleBtn = document.getElementById('cellSceneToggleBtn');
 const decorToggleBtn = document.getElementById('cellDecorToggleBtn');
 const decorTray = document.getElementById('cellDecorTray');
 if (!panel || !shell || !wrap || !canvas) return;
 const ctx = canvas.getContext('2d');

 const DECOR_KEY = 'abbey_cell_decor_v1';
 function loadDecor() {
 try {
 const p = JSON.parse(localStorage.getItem(DECOR_KEY) || '{}');
 return {
 left: p.left !== undefined ? p.left : 'cross',
 right: p.right !== undefined ? p.right : null,
 trim: p.trim !== undefined ? p.trim : null,
 seenUnlocked: Array.isArray(p.seenUnlocked) ? p.seenUnlocked : ['cross']
 };
 } catch (e) {
 return { left: 'cross', right: null, trim: null, seenUnlocked: ['cross'] };
 }
 }
 let decorState = loadDecor();
 function saveDecor() {
 try { localStorage.setItem(DECOR_KEY, JSON.stringify(decorState)); } catch (e) {}
 }

 function renderDecorTray() {
 const m = getUnlockMetrics();
 const rows = {
 left: document.getElementById('cellDecorLeftRow'),
 right: document.getElementById('cellDecorRightRow'),
 trim: document.getElementById('cellDecorTrimRow')
 };
 const slotCounts = { left: 0, right: 0, trim: 0 };
 ['left', 'right', 'trim'].forEach(slot => {
 const row = rows[slot];
 if (!row) return;
 row.innerHTML = '';
 const noneBtn = document.createElement('button');
 noneBtn.type = 'button';
 noneBtn.className = `pill-btn cell-decor-btn${decorState[slot] === null ? ' active' : ''}`;
 noneBtn.textContent = 'None';
 noneBtn.addEventListener('click', () => {
 decorState[slot] = null;
 saveDecor();
 renderDecorTray();
 drawCellDesk(performance.now());
 });
 row.appendChild(noneBtn);
 });
 CELL_DECOR_CATALOG.forEach(item => {
 const st = item.check(m);
 if (!st.ok) {
 if (decorState[item.slot] === item.id) { decorState[item.slot] = null; saveDecor(); }
 return; // Hide locked décor until unlocked
 }
 slotCounts[item.slot]++;
 const row = rows[item.slot];
 if (!row) return;
 const b = document.createElement('button');
 b.type = 'button';
 const isActive = decorState[item.slot] === item.id;
 b.className = `pill-btn cell-decor-btn${isActive ? ' active' : ''}`;
 b.textContent = `${item.icon} ${item.name}`;
 b.title = `${item.name} — click to place on desk wall`;
 b.addEventListener('click', () => {
 decorState[item.slot] = isActive ? null : item.id;
 saveDecor();
 renderDecorTray();
 playChime(isActive ? 440 : 587.33, 0.35, 0.018);
 drawCellDesk(performance.now());
 });
 row.appendChild(b);
 });
 ['left', 'right', 'trim'].forEach(slot => {
 const row = rows[slot];
 if (row && row.parentElement) {
 row.parentElement.classList.toggle('hidden', slotCounts[slot] === 0);
 }
 });
 }

 let candleLit = true;
 let sceneVisible = true;
 let rafId = null;

 function drawMiniMoon(cx, cy, r, phase) {
 const p = ((phase % 1) + 1) % 1;
 const k = Math.cos(p * Math.PI * 2);
 const rx = Math.abs(k) * r;
 const waxing = p < 0.5;
 ctx.save();
 ctx.beginPath();
 ctx.arc(cx, cy, r, 0, Math.PI * 2);
 ctx.fillStyle = '#12182b';
 ctx.fill();
 if (p >= 0.02 && p <= 0.98) {
 ctx.beginPath();
 if (Math.abs(p - 0.5) < 0.02) {
 ctx.arc(cx, cy, r, 0, Math.PI * 2);
 } else if (waxing) {
 ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
 ctx.ellipse(cx, cy, Math.max(0.2, rx), r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
 } else {
 ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2, false);
 ctx.ellipse(cx, cy, Math.max(0.2, rx), r, 0, -Math.PI / 2, Math.PI / 2, k > 0);
 }
 ctx.fillStyle = '#f7ebc2';
 ctx.fill();
 }
 ctx.restore();
 }

 function resizeCellDesk() {
 const rect = wrap.getBoundingClientRect();
 if (rect.width <= 0) return;
 const dpr = Math.min(window.devicePixelRatio || 1, 2);
 canvas.width = Math.round(rect.width * dpr);
 canvas.height = Math.round(rect.height * dpr);
 ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
 }

 function drawLeftDecor(w, h, t) {
 const id = decorState.left;
 if (!id) return;
 const lx = w * 0.145, ly = h * 0.28;
 ctx.save();
 if (id === 'cross') {
 ctx.fillStyle = '#3b2416';
 ctx.strokeStyle = '#1a0f08';
 ctx.lineWidth = 1.4;
 ctx.fillRect(lx - 4, ly - h * 0.12, 8, h * 0.22);
 ctx.strokeRect(lx - 4, ly - h * 0.12, 8, h * 0.22);
 ctx.fillRect(lx - w * 0.036, ly - h * 0.06, w * 0.072, 7);
 ctx.strokeRect(lx - w * 0.036, ly - h * 0.06, w * 0.072, 7);
 ctx.strokeStyle = 'rgba(224, 168, 38, 0.45)';
 ctx.lineWidth = 1;
 ctx.beginPath(); ctx.arc(lx, ly - h * 0.056, 9, 0, Math.PI * 2); ctx.stroke();
 } else if (id === 'rosary') {
 ctx.fillStyle = '#70657d';
 ctx.beginPath(); ctx.arc(lx, ly - h * 0.11, 3.2, 0, Math.PI * 2); ctx.fill();
 const sway = Math.sin(t * 1.1) * 1.5;
 ctx.strokeStyle = 'rgba(200, 175, 130, 0.55)';
 ctx.lineWidth = 1.1;
 ctx.beginPath();
 ctx.moveTo(lx, ly - h * 0.11);
 ctx.quadraticCurveTo(lx - 18 + sway, ly, lx + sway, ly + h * 0.07);
 ctx.quadraticCurveTo(lx + 18 + sway, ly, lx, ly - h * 0.11);
 ctx.stroke();
 for (let i = 0; i < 10; i++) {
 const a = (i / 10) * Math.PI * 2;
 const bx = lx + Math.cos(a) * 11 + sway * 0.6;
 const by = ly - h * 0.02 + Math.sin(a) * h * 0.075;
 ctx.fillStyle = i % 3 === 0 ? '#a87d2d' : '#4f331e';
 ctx.beginPath(); ctx.arc(bx, by, 2.3, 0, Math.PI * 2); ctx.fill();
 }
 ctx.fillStyle = '#c9a15a';
 ctx.fillRect(lx - 1.5 + sway, ly + h * 0.07, 3, 12);
 ctx.fillRect(lx - 4.5 + sway, ly + h * 0.085, 9, 2.6);
 } else if (id === 'bookshelf') {
 const sx = w * 0.055, sw = w * 0.18, sy = h * 0.36;
 ctx.fillStyle = '#472c18'; ctx.strokeStyle = '#180d07'; ctx.lineWidth = 1.3;
 ctx.fillRect(sx, sy, sw, 6); ctx.strokeRect(sx, sy, sw, 6);
 const cols = ['#5a1f24', '#1e3a2f', '#22365c', '#6a4422', '#4a2852'];
 let bx = sx + 6;
 cols.forEach((col, i) => {
 const bw = 9 + (i % 2) * 3;
 const bh = h * (0.11 + (i % 3) * 0.02);
 ctx.fillStyle = col;
 ctx.fillRect(bx, sy - bh, bw, bh);
 ctx.strokeRect(bx, sy - bh, bw, bh);
 ctx.fillStyle = 'rgba(224, 168, 38, 0.72)';
 ctx.fillRect(bx + 1, sy - bh * 0.75, bw - 2, 2);
 bx += bw + 2;
 });
 } else if (id === 'miniature') {
 const fw = w * 0.11, fh = h * 0.21;
 ctx.fillStyle = '#a87d2d'; ctx.strokeStyle = '#2b1b0a'; ctx.lineWidth = 2;
 ctx.fillRect(lx - fw / 2, ly - fh / 2, fw, fh);
 ctx.strokeRect(lx - fw / 2, ly - fh / 2, fw, fh);
 ctx.fillStyle = '#efe1c1';
 ctx.fillRect(lx - fw / 2 + 5, ly - fh / 2 + 5, fw - 10, fh - 10);
 ctx.fillStyle = '#22427c';
 ctx.fillRect(lx - fw / 2 + 9, ly - fh / 2 + 9, fw - 18, fh - 18);
 ctx.strokeStyle = '#f7d682'; ctx.lineWidth = 1.5;
 ctx.beginPath(); ctx.arc(lx, ly, Math.min(fw, fh) * 0.22, 0, Math.PI * 2); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(lx, ly - fh * 0.28); ctx.lineTo(lx, ly + fh * 0.28); ctx.stroke();
 }
 ctx.restore();
 }

 function drawRightDecor(w, h, t, astro) {
 const id = decorState.right;
 if (!id) return;
 const rx = w * 0.855, ry = h * 0.28;
 ctx.save();
 if (id === 'hourglass') {
 const sw = w * 0.085, sy = h * 0.37;
 ctx.fillStyle = '#4f435a'; ctx.strokeStyle = '#1b1622'; ctx.lineWidth = 1.2;
 ctx.fillRect(rx - sw / 2, sy, sw, 6); ctx.strokeRect(rx - sw / 2, sy, sw, 6);
 ctx.fillStyle = '#8c622b';
 ctx.fillRect(rx - 14, sy - 42, 28, 4);
 ctx.fillRect(rx - 14, sy - 4, 28, 4);
 ctx.fillStyle = 'rgba(218, 232, 248, 0.28)';
 ctx.strokeStyle = 'rgba(240, 230, 200, 0.65)';
 ctx.lineWidth = 1.2;
 ctx.beginPath();
 ctx.moveTo(rx - 10, sy - 38); ctx.lineTo(rx + 10, sy - 38);
 ctx.lineTo(rx + 2, sy - 21); ctx.lineTo(rx + 10, sy - 4);
 ctx.lineTo(rx - 10, sy - 4); ctx.lineTo(rx - 2, sy - 21);
 ctx.closePath(); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#e8c474';
 ctx.beginPath(); ctx.moveTo(rx - 6, sy - 28); ctx.lineTo(rx + 6, sy - 28); ctx.lineTo(rx, sy - 22); ctx.closePath(); ctx.fill();
 ctx.beginPath(); ctx.moveTo(rx - 8, sy - 5); ctx.lineTo(rx + 8, sy - 5); ctx.lineTo(rx, sy - 14); ctx.closePath(); ctx.fill();
 } else if (id === 'lunar') {
 const r = Math.min(w, h) * 0.11;
 ctx.fillStyle = '#3b2818'; ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.arc(rx, ry, r + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#151c33';
 ctx.beginPath(); ctx.arc(rx, ry, r, 0, Math.PI * 2); ctx.fill();
 ctx.strokeStyle = 'rgba(224, 168, 38, 0.62)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.arc(rx, ry, r * 0.72, 0, Math.PI * 2); ctx.stroke();
 drawMiniMoon(rx, ry, r * 0.42, astro ? astro.phase : 0.35);
 } else if (id === 'herbs') {
 const sway = Math.sin(t * 1.4) * 1.2;
 ctx.fillStyle = '#70657d';
 ctx.beginPath(); ctx.arc(rx, ry - h * 0.11, 3, 0, Math.PI * 2); ctx.fill();
 ctx.strokeStyle = '#5a4326'; ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.moveTo(rx, ry - h * 0.11); ctx.lineTo(rx + sway * 0.4, ry - h * 0.06); ctx.stroke();
 [-10, -4, 2, 8].forEach((dx, i) => {
 ctx.strokeStyle = i % 2 === 0 ? '#3e5e46' : '#586e48';
 ctx.lineWidth = 2.6;
 ctx.beginPath();
 ctx.moveTo(rx + sway * 0.3, ry - h * 0.06);
 ctx.quadraticCurveTo(rx + dx + sway, ry + h * 0.01, rx + dx * 1.3 + sway, ry + h * 0.09);
 ctx.stroke();
 });
 ctx.strokeStyle = '#c4a468'; ctx.lineWidth = 2.4;
 ctx.beginPath(); ctx.moveTo(rx - 7 + sway * 0.3, ry - h * 0.055); ctx.lineTo(rx + 7 + sway * 0.3, ry - h * 0.055); ctx.stroke();
 }
 ctx.restore();
 }

 function drawWindowTrim(w, h, t, wx, wy, ww, wh) {
 const id = decorState.trim;
 if (!id) return;
 ctx.save();
 if (id === 'sill_ivy') {
 ctx.fillStyle = '#4c4256'; ctx.strokeStyle = '#1b1622'; ctx.lineWidth = 1.5;
 ctx.fillRect(wx - ww / 2 - 12, wy + wh - 2, ww + 24, 9);
 ctx.strokeRect(wx - ww / 2 - 12, wy + wh - 2, ww + 24, 9);
 const leaves = [
 [-0.46, 0.24], [-0.40, 0.14], [-0.30, 0.06], [0.30, 0.06], [0.40, 0.14], [0.48, 0.28], [0.50, 0.42]
 ];
 leaves.forEach(([fx, fy], i) => {
 const lx = wx + ww * fx + Math.sin(t * 1.2 + i) * 0.9;
 const ly = wy + wh * fy;
 ctx.fillStyle = i % 2 === 0 ? '#2b5941' : '#3a7052';
 ctx.beginPath(); ctx.ellipse(lx, ly, 6.5, 3.8, i * 0.7, 0, Math.PI * 2); ctx.fill();
 });
 } else if (id === 'curtains') {
 const leftX = wx - ww / 2, rightX = wx + ww / 2;
 ctx.fillStyle = '#5a222c'; ctx.strokeStyle = '#240c11'; ctx.lineWidth = 1.3;
 ctx.beginPath();
 ctx.moveTo(leftX - 24, wy - 2);
 ctx.lineTo(leftX + 10, wy - 2);
 ctx.quadraticCurveTo(leftX - 6, wy + wh * 0.52, leftX + 2, wy + wh + 6);
 ctx.lineTo(leftX - 24, wy + wh + 6);
 ctx.closePath(); ctx.fill(); ctx.stroke();
 ctx.beginPath();
 ctx.moveTo(rightX + 24, wy - 2);
 ctx.lineTo(rightX - 10, wy - 2);
 ctx.quadraticCurveTo(rightX + 6, wy + wh * 0.52, rightX - 2, wy + wh + 6);
 ctx.lineTo(rightX + 24, wy + wh + 6);
 ctx.closePath(); ctx.fill(); ctx.stroke();
 ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.moveTo(leftX - 22, wy + wh * 0.54); ctx.lineTo(leftX - 2, wy + wh * 0.54); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(rightX + 22, wy + wh * 0.54); ctx.lineTo(rightX + 2, wy + wh * 0.54); ctx.stroke();
 }
 ctx.restore();
 }

 function drawCellDesk(nowMs) {
 const w = wrap.getBoundingClientRect().width;
 const h = wrap.getBoundingClientRect().height;
 if (w <= 0 || h <= 0) return;
 const t = nowMs * 0.001;

 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date())
 : { hourName: 'Vespers', moonName: 'Waxing Gibbous', illum: 68, seasonName: 'Ordinary Time', seasonHex: '#1e6b4f', skyTop: '#162040', skyMid: '#26385e', skyBot: '#3d4c70', starsOp: 0.7, sunOp: 0, moonOp: 0.9, phase: 0.35 };

 const hEl = document.getElementById('cellSkyHour');
 const mEl = document.getElementById('cellSkyMoon');
 const sEl = document.getElementById('cellSkySeason');
 const cEl = document.getElementById('cellCandleStateLabel');
 if (hEl) hEl.textContent = astro.hourName;
 if (mEl) mEl.textContent = `${astro.moonName} (${astro.illum}%)`;
 if (sEl) sEl.textContent = astro.seasonName || 'Ordinary Time';
 if (cEl) cEl.textContent = candleLit ? 'Candle Lit' : 'Candle Snuffed';

 ctx.clearRect(0, 0, w, h);

 // 1. Stone Wall Backdrop
 const wallG = ctx.createLinearGradient(0, 0, 0, h * 0.68);
 wallG.addColorStop(0, '#1e1928');
 wallG.addColorStop(1, '#14101c');
 ctx.fillStyle = wallG;
 ctx.fillRect(0, 0, w, h);

 ctx.strokeStyle = 'rgba(8, 6, 12, 0.45)';
 ctx.lineWidth = 1.2;
 for (let r = 0; r < 6; r++) {
 const y = (r / 6) * h * 0.68;
 ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
 const off = (r % 2) * (w * 0.08);
 for (let c = 0; c < 8; c++) {
 const x = off + (c / 7) * w;
 ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + (h * 0.68) / 6); ctx.stroke();
 }
 }

 // 2. Arched Ocean Window (Computus-synced sky, stars, sun/moon, waves)
 const wx = w * 0.50, wy = h * 0.07, ww = w * 0.42, wh = h * 0.54;
 const horizonY = wy + wh * 0.62;
 ctx.save();
 ctx.beginPath();
 ctx.moveTo(wx - ww / 2, wy + wh);
 ctx.lineTo(wx - ww / 2, wy + wh * 0.34);
 ctx.quadraticCurveTo(wx - ww / 2, wy, wx, wy);
 ctx.quadraticCurveTo(wx + ww / 2, wy, wx + ww / 2, wy + wh * 0.34);
 ctx.lineTo(wx + ww / 2, wy + wh);
 ctx.closePath();

 const skyG = ctx.createLinearGradient(0, wy, 0, horizonY);
 skyG.addColorStop(0, astro.skyTop);
 skyG.addColorStop(0.58, astro.skyMid);
 skyG.addColorStop(1, astro.skyBot);
 ctx.fillStyle = skyG;
 ctx.fill();
 ctx.save();
 ctx.clip();

 // Stars
 if (astro.starsOp > 0.08) {
 for (let i = 0; i < 18; i++) {
 const sx = wx - ww * 0.44 + ((i * 73) % 88) / 100 * ww;
 const sy = wy + wh * 0.08 + ((i * 41) % 44) / 100 * wh;
 const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7);
 ctx.fillStyle = `rgba(255, 248, 224, ${(astro.starsOp * tw * 0.85).toFixed(2)})`;
 ctx.beginPath(); ctx.arc(sx, sy, (i % 3 === 0 ? 1.4 : 0.9), 0, Math.PI * 2); ctx.fill();
 }
 }

 // Sun & Moon
 const sunX = wx + ww * 0.22, sunY = wy + wh * 0.32;
 if (astro.sunOp > 0.08) {
 const sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, ww * 0.22);
 sg.addColorStop(0, `rgba(255, 244, 198, ${(astro.sunOp * 0.95).toFixed(2)})`);
 sg.addColorStop(1, 'rgba(245, 184, 88, 0)');
 ctx.fillStyle = sg;
 ctx.beginPath(); ctx.arc(sunX, sunY, ww * 0.22, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = `rgba(255, 248, 220, ${(astro.sunOp).toFixed(2)})`;
 ctx.beginPath(); ctx.arc(sunX, sunY, Math.max(7, ww * 0.065), 0, Math.PI * 2); ctx.fill();
 }
 const moonX = wx - ww * 0.20, moonY = wy + wh * 0.30;
 if (astro.moonOp > 0.14) {
 ctx.save();
 ctx.globalAlpha = astro.moonOp;
 drawMiniMoon(moonX, moonY, Math.max(7, ww * 0.062), astro.phase);
 ctx.restore();
 }

 // Ocean
 const seaG = ctx.createLinearGradient(0, horizonY, 0, wy + wh);
 seaG.addColorStop(0, astro.skyMid);
 seaG.addColorStop(0.35, '#122c44');
 seaG.addColorStop(1, '#0b1b2b');
 ctx.fillStyle = seaG;
 ctx.fillRect(wx - ww / 2, horizonY, ww, wy + wh - horizonY);

 // Shimmering water reflection path
 const reflX = astro.sunOp > 0.35 ? sunX : moonX;
 const reflCol = astro.sunOp > 0.35 ? '255, 224, 148' : '244, 232, 188';
 const reflAlpha = astro.sunOp > 0.35 ? astro.sunOp * 0.45 : astro.moonOp * 0.32;
 for (let r = 0; r < 9; r++) {
 const frac = r / 8;
 const ry = horizonY + 4 + frac * (wy + wh - horizonY - 8);
 const rw = (ww * 0.06 + frac * ww * 0.18) * (0.85 + 0.15 * Math.sin(t * 2.5 + r * 1.4));
 const rx = reflX + Math.sin(t * 1.8 + r * 1.1) * 4;
 ctx.fillStyle = `rgba(${reflCol}, ${(reflAlpha * (1 - frac * 0.45)).toFixed(2)})`;
 ctx.fillRect(rx - rw / 2, ry, rw, 2.2);
 }

 // Subtle wave crests
 ctx.strokeStyle = 'rgba(220, 236, 250, 0.22)';
 ctx.lineWidth = 1.2;
 for (let wv = 0; wv < 4; wv++) {
 const wyLine = horizonY + 10 + wv * ((wy + wh - horizonY - 12) / 4);
 ctx.beginPath();
 for (let x = wx - ww / 2; x <= wx + ww / 2; x += 12) {
 const y = wyLine + Math.sin(x * 0.045 + t * 1.6 + wv * 1.9) * 1.8;
 if (x === wx - ww / 2) ctx.moveTo(x, y); else ctx.lineTo(x, y);
 }
 ctx.stroke();
 }

 // Leaded mullions
 ctx.strokeStyle = '#201a2a';
 ctx.lineWidth = 3.2;
 ctx.beginPath();
 ctx.moveTo(wx, wy); ctx.lineTo(wx, wy + wh);
 ctx.moveTo(wx - ww / 2, wy + wh * 0.56); ctx.lineTo(wx + ww / 2, wy + wh * 0.56);
 ctx.stroke();
 ctx.restore();

 // Stone arch trim
 ctx.strokeStyle = '#52465e';
 ctx.lineWidth = 6;
 ctx.stroke();
 ctx.restore();

 // 2b. Unlockable & swappable wall decorations and window trim
 drawWindowTrim(w, h, t, wx, wy, ww, wh);
 drawLeftDecor(w, h, t);
 drawRightDecor(w, h, t, astro);

 // 3. Monk's Oak Writing Desk Foreground
 const deskY = h * 0.62;
 const deskG = ctx.createLinearGradient(0, deskY, 0, h);
 deskG.addColorStop(0, '#4f331e');
 deskG.addColorStop(0.28, '#3b2414');
 deskG.addColorStop(1, '#22140b');
 ctx.fillStyle = deskG;
 ctx.fillRect(0, deskY, w, h - deskY);

 if (isIlluminated()) {
 loadIlluminatedImages();
 const deskOak = getLoadedTextureImage('oak') || getOakTexture(256, 96, { seed: 919 });
 if (deskOak) {
 ctx.save();
 ctx.globalAlpha = 0.56;
 ctx.drawImage(deskOak, 0, deskY, w, h - deskY);
 ctx.fillStyle = 'rgba(26, 14, 7, 0.36)';
 ctx.fillRect(0, deskY, w, h - deskY);
 ctx.restore();
 }
 }

 // Wood grain lines & bevel edge
 ctx.fillStyle = '#634128';
 ctx.fillRect(0, deskY, w, 4);
 ctx.strokeStyle = 'rgba(20, 10, 4, 0.32)';
 ctx.lineWidth = 1.2;
 for (let g = 1; g < 6; g++) {
 const gy = deskY + (g / 6) * (h - deskY);
 ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
 }

 // 4. Warm Candlelight Wash Across Desk & Wall
 const cx = w * 0.80, cy = h * 0.69;
 const flick = Math.sin(t * 6.4) * 1.4 + Math.cos(t * 4.1) * 0.8;
 if (candleLit) {
 const glowR = w * 0.42;
 const glow = ctx.createRadialGradient(cx, cy - h * 0.16, 4, cx, cy - h * 0.08, glowR);
 glow.addColorStop(0, 'rgba(255, 210, 112, 0.34)');
 glow.addColorStop(0.45, 'rgba(224, 132, 38, 0.14)');
 glow.addColorStop(1, 'rgba(224, 132, 38, 0)');
 ctx.fillStyle = glow;
 ctx.fillRect(0, 0, w, h);
 }

 // 5. Stack of Leather-Bound Books (Left)
 function drawBook(bx, by, bw, bh, coverCol, pageCol) {
 ctx.fillStyle = coverCol;
 ctx.strokeStyle = '#1c1008';
 ctx.lineWidth = 1.3;
 ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 2.5); ctx.fill(); ctx.stroke();
 ctx.fillStyle = pageCol;
 ctx.fillRect(bx + 6, by + 3, bw - 12, bh - 6);
 ctx.fillStyle = '#e0a826';
 ctx.fillRect(bx + bw * 0.12, by, 3, bh);
 ctx.fillRect(bx + bw * 0.82, by, 3, bh);
 }
 drawBook(w * 0.07, deskY + h * 0.09, w * 0.21, h * 0.085, '#4a1c20', '#e6d7b8');
 drawBook(w * 0.085, deskY + h * 0.015, w * 0.19, h * 0.075, '#1e3a2f', '#e8dac0');
 drawBook(w * 0.10, deskY - h * 0.055, w * 0.165, h * 0.07, '#22365c', '#f0e2c6');

 // 6. Unrolled Parchment Scroll & Folio (Center)
 ctx.save();
 ctx.translate(w * 0.45, deskY + h * 0.16);
 ctx.rotate(-0.04);
 ctx.fillStyle = '#efe1c1';
 ctx.strokeStyle = '#7d5a34';
 ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.roundRect(-w * 0.135, -h * 0.08, w * 0.27, h * 0.16, 4); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#d8c296';
 ctx.beginPath(); ctx.roundRect(-w * 0.148, -h * 0.088, w * 0.026, h * 0.176, 6); ctx.fill(); ctx.stroke();
 ctx.strokeStyle = 'rgba(72, 44, 22, 0.45)';
 ctx.lineWidth = 1.2;
 for (let ln = 0; ln < 5; ln++) {
 const ly = -h * 0.052 + ln * (h * 0.025);
 ctx.beginPath(); ctx.moveTo(-w * 0.095, ly); ctx.lineTo(w * (0.088 - (ln === 4 ? 0.064 : 0)), ly); ctx.stroke();
 }
 ctx.fillStyle = '#c43e22';
 ctx.fillRect(-w * 0.095, -h * 0.060, w * 0.026, h * 0.038);
 ctx.restore();

 // 7. Inkwell & Two Feathered Quills (Right-Center)
 const ix = w * 0.66, iy = deskY + h * 0.11;
 const quillImg = isIlluminated() ? (loadIlluminatedProps(), getLoadedPropImage('quillInkwell')) : null;
 if (quillImg) {
 const qw = w * 0.16;
 const qh = qw * (quillImg.naturalHeight / quillImg.naturalWidth);
 ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
 ctx.beginPath(); ctx.ellipse(ix - qw * 0.08, iy + h * 0.04, qw * 0.34, h * 0.022, 0, 0, Math.PI * 2); ctx.fill();
 ctx.drawImage(quillImg, ix - qw * 0.45, iy + h * 0.055 - qh, qw, qh);
 } else {
 ctx.fillStyle = '#26202b';
 ctx.strokeStyle = '#120e14';
 ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.ellipse(ix, iy, w * 0.026, h * 0.038, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#e0a826';
 ctx.beginPath(); ctx.ellipse(ix, iy - h * 0.028, w * 0.015, h * 0.012, 0, 0, Math.PI * 2); ctx.fill();

 ctx.save();
 ctx.translate(ix, iy - h * 0.02);
 ctx.rotate(0.28);
 ctx.strokeStyle = '#f5ead2';
 ctx.lineWidth = 1.8;
 ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4, -h * 0.12, -2, -h * 0.24); ctx.stroke();
 ctx.fillStyle = 'rgba(244, 234, 213, 0.88)';
 ctx.beginPath();
 ctx.moveTo(-2, -h * 0.24);
 ctx.quadraticCurveTo(-14, -h * 0.16, -2, -h * 0.08);
 ctx.quadraticCurveTo(8, -h * 0.16, -2, -h * 0.24);
 ctx.fill();
 ctx.restore();

 ctx.save();
 ctx.translate(w * 0.57, deskY + h * 0.23);
 ctx.rotate(-0.42);
 ctx.strokeStyle = '#f0e2c6';
 ctx.lineWidth = 1.5;
 ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.09, -h * 0.03); ctx.stroke();
 ctx.fillStyle = 'rgba(224, 198, 152, 0.85)';
 ctx.beginPath();
 ctx.ellipse(w * 0.065, -h * 0.022, w * 0.035, h * 0.014, -0.32, 0, Math.PI * 2);
 ctx.fill();
 ctx.restore();
 }

 // 8. Brass Holder & Beeswax Candle (Right, clickable)
 ctx.fillStyle = '#a87d2d';
 ctx.strokeStyle = '#3b280c';
 ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.02, w * 0.045, h * 0.028, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
 const candleImg = isIlluminated() ? getLoadedPropImage('taperCandle') : null;
 if (candleImg) {
 const ch = h * 0.21;
 const cw = Math.max(w * 0.032, ch * (candleImg.naturalWidth / candleImg.naturalHeight));
 ctx.drawImage(candleImg, cx - cw / 2, cy + h * 0.02 - ch, cw, ch);
 } else {
 ctx.fillStyle = '#e8d4ad';
 ctx.fillRect(cx - w * 0.018, cy - h * 0.17, w * 0.036, h * 0.19);
 ctx.strokeStyle = '#8c7246';
 ctx.strokeRect(cx - w * 0.018, cy - h * 0.17, w * 0.036, h * 0.19);
 ctx.fillStyle = '#1f1814';
 ctx.fillRect(cx - 1, cy - h * 0.195, 2, h * 0.026);
 }

 if (candleLit) {
 const fh = h * 0.075;
 const fx = cx + flick * 0.6;
 const fy = cy - h * 0.195;
 const fg = ctx.createRadialGradient(fx, fy - fh * 0.4, 1, fx, fy - fh * 0.4, h * 0.14);
 fg.addColorStop(0, 'rgba(255, 232, 148, 0.85)');
 fg.addColorStop(1, 'rgba(245, 162, 48, 0)');
 ctx.fillStyle = fg;
 ctx.beginPath(); ctx.arc(fx, fy - fh * 0.4, h * 0.14, 0, Math.PI * 2); ctx.fill();

 ctx.fillStyle = '#f59e2d';
 ctx.beginPath();
 ctx.moveTo(cx - 5, fy);
 ctx.quadraticCurveTo(cx - 7, fy - fh * 0.6, fx, fy - fh);
 ctx.quadraticCurveTo(cx + 7, fy - fh * 0.6, cx + 5, fy);
 ctx.closePath(); ctx.fill();
 ctx.fillStyle = '#fff8d6';
 ctx.beginPath(); ctx.ellipse(fx, fy - fh * 0.32, 2.6, fh * 0.35, 0, 0, Math.PI * 2); ctx.fill();
 }
 }

 function stopAnim() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
 function animLoop(nowMs) {
 if (!sceneVisible || !panel.classList.contains('active') || document.hidden) { rafId = null; return; }
 drawCellDesk(nowMs);
 rafId = requestAnimationFrame(animLoop);
 }
 function startAnim() {
 if (rafId !== null || !sceneVisible || document.hidden) return;
 if (!panel.classList.contains('active')) return;
 resizeCellDesk();
 rafId = requestAnimationFrame(animLoop);
 }

 canvas.addEventListener('pointerdown', (e) => {
 const rect = canvas.getBoundingClientRect();
 const nx = (e.clientX - rect.left) / rect.width;
 const ny = (e.clientY - rect.top) / rect.height;
 if (nx >= 0.72 && nx <= 0.88 && ny >= 0.42 && ny <= 0.78) {
 candleLit = !candleLit;
 playChime(candleLit ? 587.33 : 329.63, 0.45, 0.02);
 drawCellDesk(performance.now());
 }
 });

 if (toggleBtn) {
 toggleBtn.addEventListener('click', () => {
 sceneVisible = !sceneVisible;
 shell.classList.toggle('hidden', !sceneVisible);
 toggleBtn.textContent = sceneVisible ? 'Hide Scene' : 'Show Scene';
 if (sceneVisible) startAnim(); else stopAnim();
 });
 }

 if (decorToggleBtn && decorTray) {
 decorToggleBtn.addEventListener('click', () => {
 const open = decorTray.classList.toggle('hidden') === false;
 decorToggleBtn.classList.toggle('active', open);
 if (open) renderDecorTray();
 });
 }
 const ledgerToggleBtn = document.getElementById('cellLedgerToggleBtn');
 const ledgerPanel = document.getElementById('cellUnlockLedger');
 if (ledgerToggleBtn && ledgerPanel) {
 ledgerToggleBtn.addEventListener('click', () => {
 const open = ledgerPanel.classList.toggle('hidden') === false;
 ledgerToggleBtn.classList.toggle('active', open);
 if (open) renderUnlockLedger();
 });
 }
 unlockRefreshCallbacks.push(renderDecorTray);

 const cellObserver = new MutationObserver(() => {
 if (panel.classList.contains('active') && sceneVisible && !document.hidden) {
 startAnim();
 } else {
 stopAnim();
 }
 });
 cellObserver.observe(panel, { attributes: true, attributeFilter: ['class'] });

 window.addEventListener('resize', () => { if (sceneVisible && panel.classList.contains('active')) { resizeCellDesk(); drawCellDesk(performance.now()); } });
 window.addEventListener('orientationchange', () => { setTimeout(() => { if (sceneVisible && panel.classList.contains('active')) { resizeCellDesk(); drawCellDesk(performance.now()); } }, 180); });
 document.addEventListener('visibilitychange', () => { if (document.hidden) stopAnim(); else startAnim(); });
 const prevCellHook = onEnter.cell;
 onEnter.cell = () => { if (typeof prevCellHook === 'function') prevCellHook(); renderDecorTray(); renderUnlockLedger(); startAnim(); };
 renderDecorTray();
 if (panel.classList.contains('active')) startAnim();
 }


/* ============================================================
 * 10C. TAB 10 — THE CELL (VELLUM COMMONPLACE BOOK & JOURNAL)
 * ============================================================ */
 export function initCell() {
 const CELL_KEY = 'abbey_cell_entries_v1';
 const DRAFT_KEY = 'abbey_cell_draft_v1';
 const PIN_KEY = 'abbey_cell_pinned_v1';
 const PROMPTS = [
 'What small mercy or quiet grace did you notice today?',
 'What burden are you ready to lay down before nightfall?',
 'Name one person you wish to hold in silent kindness this hour.',
 'Where did you sense stillness or unhurried peace today?',
 'What word, proverb, or line of scripture is staying with you?',
 'What work of your hands are you grateful to have offered today?',
 'If this hour were a candle, for what intention would you light it?',
 'What distraction can you gently release to make room for quiet?',
 'Recall a moment of beauty—in stone, sky, sound, or conversation.',
 'What is one simple, faithful step needed for tomorrow?',
 'In the rhythm of this season, what is beginning to grow or rest?',
 'Offer three brief words of gratitude as you close this leaf.'
 ];

 function getCanonicalHourName() {
 const h = new Date().getHours();
 if (h < 4) return 'Matins';
 if (h < 6) return 'Lauds';
 if (h < 9) return 'Prime';
 if (h < 12) return 'Terce';
 if (h < 15) return 'Sext';
 if (h < 17) return 'None';
 if (h < 20) return 'Vespers';
 return 'Compline';
 }

 function countWords(str) {
 const s = (str || '').trim();
 return s ? s.split(/\s+/).length : 0;
 }

 function parseTags(raw) {
 return (raw || '').split(',').map(t => t.trim().toLowerCase().replace(/^#+/, '')).filter(Boolean).slice(0, 6);
 }

 function detectSource(en) {
 if (en.source) return en.source;
 const title = (en.title || '').toLowerCase();
 if (title.startsWith('chapel intention')) return 'Chapel';
 if (title.includes('—') && en.category === 'Passage') return 'Scriptorium';
 return '';
 }

 function loadEntries() {
 try {
 const raw = localStorage.getItem(CELL_KEY);
 if (!raw) return [];
 const arr = JSON.parse(raw);
 return Array.isArray(arr) ? arr : [];
 } catch (e) { return []; }
 }

 function saveEntries(arr) {
 try { localStorage.setItem(CELL_KEY, JSON.stringify(arr)); } catch (e) {}
 checkAllUnlocks(true);
 }

 function loadDraft() {
 try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; }
 }

 function saveDraft() {
 if (editingId) return;
 const title = titleInput.value, body = bodyInput.value, tags = tagsInput.value;
 if (!title.trim() && !body.trim() && !tags.trim()) {
 try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
 return;
 }
 try {
 localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, body, tags, category: activeCat, prompt: promptTextEl.textContent || '' }));
 } catch (e) {}
 }

 function clearDraftStorage() {
 try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
 const b = document.getElementById('cellDraftBanner');
 if (b) b.classList.add('hidden');
 }

 function loadPinnedId() {
 try { return localStorage.getItem(PIN_KEY) || ''; } catch (e) { return ''; }
 }

 function savePinnedId(id) {
 try { if (id) localStorage.setItem(PIN_KEY, id); else localStorage.removeItem(PIN_KEY); } catch (e) {}
 }

 let entries = loadEntries();
 let pinnedId = loadPinnedId();
 let activeCat = 'Reflection';
 let filterCat = 'All';
 let timeFilter = 'all';
 let sortMode = 'newest';
 let compactSpacing = false;
 let starredOnly = false;
 let searchQuery = '';
 let editingId = null;
 let confirmDeleteId = null;
 let promptIdx = -1;
 const expandedIds = new Set();

 const titleInput = document.getElementById('cellTitleInput');
 const bodyInput = document.getElementById('cellBodyInput');
 const tagsInput = document.getElementById('cellTagsInput');
 const promptTextEl = document.getElementById('cellPromptText');
 const wordCountEl = document.getElementById('cellWordCount');
 const saveBtn = document.getElementById('cellSaveBtn');
 const cancelEditBtn = document.getElementById('cellCancelEditBtn');

 function updateStamp() {
 const now = new Date();
 const dateStr = now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
 document.getElementById('cellStampBadge').textContent = `${dateStr} • ${getCanonicalHourName()}`;
 }

 function updateWordCount() {
 const w = countWords(bodyInput.value);
 wordCountEl.textContent = `${w} word${w === 1 ? '' : 's'}`;
 }

 function updateCatButtons() {
 document.querySelectorAll('[data-cell-cat]').forEach(btn => {
 btn.classList.toggle('active', btn.getAttribute('data-cell-cat') === activeCat);
 });
 }

 function getFilteredEntries() {
 const q = searchQuery.trim().toLowerCase();
 const nowMs = Date.now();
 const list = entries.filter(en => {
 if (filterCat !== 'All' && en.category !== filterCat) return false;
 if (starredOnly && !en.starred) return false;
 const ts = Number(en.createdAt) || 0;
 if (timeFilter === 'today' && ts > 0 && (nowMs - ts) > 86400000) return false;
 if (timeFilter === 'week' && ts > 0 && (nowMs - ts) > 7 * 86400000) return false;
 const tags = Array.isArray(en.tags) ? en.tags.join(' ') : '';
 if (q && !(en.title || '').toLowerCase().includes(q) && !(en.body || '').toLowerCase().includes(q) && !tags.includes(q)) return false;
 return true;
 });
 if (sortMode === 'oldest') list.sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));
 else if (sortMode === 'starred') list.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
 else list.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
 return list;
 }

 function formatEntriesAsText(list) {
 const header = ['ABBEY OF LIGHT — THE CELL (WRITING DESK)', 'Exported: ' + new Date().toLocaleString(), '============================================================', ''];
 const blocks = list.map(en => {
 const tags = Array.isArray(en.tags) && en.tags.length ? ` #${en.tags.join(' #')}` : '';
 return [`${en.starred ? '★ ' : ''}${en.title || 'Untitled Leaf'}`, `${en.dateLabel} • ${en.hour} | [${en.category}]${tags}`, '------------------------------------------------------------', en.body, '', ''].join('\n');
 });
 return header.join('\n') + blocks.join('');
 }

 function renderPinned() {
 const card = document.getElementById('cellPinnedCard');
 if (!card) return;
 const found = entries.find(e => e.id === pinnedId);
 if (!found) { card.classList.add('hidden'); return; }
 card.classList.remove('hidden');
 document.getElementById('cellPinnedTitle').textContent = found.title || `[${found.category}]`;
 document.getElementById('cellPinnedBody').textContent = found.body || '';
 }

 function lightInChapelFromEntry(en) {
 if (!Array.isArray(appState.candles)) return;
 const slot = appState.candles.find(c => !c.lit) || appState.candles[0];
 if (!slot) return;
 const wasLit = Boolean(slot.lit);
 slot.lit = true;
 slot.note = (en.body || en.title || '').slice(0, 160);
 slot.theme = en.category === 'Gratitude' ? 'gratitude' : 'peace';
 slot.time = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' • ' + getCanonicalHourName();
 slot.litAt = Date.now();
 if (!wasLit && appState.chapelSettings) appState.chapelSettings.totalKindled = (Number(appState.chapelSettings.totalKindled) || 0) + 1;
 saveState();
 switchTab('chapel');
 showToast('Kindled in The Chapel.');
 }

 function renderCellArchive() {
 const listEl = document.getElementById('cellEntryList');
 listEl.innerHTML = '';
 document.getElementById('cellStatTotal').textContent = String(entries.length);
 document.getElementById('cellStatStarred').textContent = String(entries.filter(e => e.starred).length);
 renderPinned();

 const filtered = getFilteredEntries();
 if (filtered.length === 0) {
 const empty = document.createElement('div');
 empty.style.cssText = 'text-align:center; padding:18px; color:var(--muted); font-family:var(--font-body); font-style:italic; font-size:0.94rem;';
 empty.textContent = entries.length === 0 ? 'Your Writing Desk is quiet and open. Write a few lines above to begin.' : 'No entries match your current filter.';
 listEl.appendChild(empty);
 return;
 }

 filtered.forEach(en => {
 const card = document.createElement('div');
 card.className = `cell-entry-card${en.starred ? ' starred' : ''}`;
 const isExp = expandedIds.has(en.id);
 const isLong = (en.body || '').length > 180 || (en.body || '').includes('\n');
 const isConfirming = confirmDeleteId === en.id;

 const topRow = document.createElement('div');
 topRow.className = 'flex-between';
 const metaLeft = document.createElement('div');
 const titleEl = document.createElement('div');
 titleEl.className = 'font-title';
 titleEl.style.cssText = 'font-size:0.92rem; color:var(--gold-light); font-weight:700;';
 titleEl.textContent = en.title || 'Untitled Leaf';
 const subEl = document.createElement('div');
 subEl.style.cssText = 'font-size:0.72rem; color:var(--muted); margin-top:2px;';
 subEl.textContent = `${en.dateLabel} • ${en.hour} · ${countWords(en.body)} words`;
 metaLeft.appendChild(titleEl); metaLeft.appendChild(subEl);

 const metaRight = document.createElement('div');
 metaRight.className = 'flex-wrap-center';
 const src = detectSource(en);
 if (src) {
 const sSpan = document.createElement('span');
 sSpan.className = 'cell-source-badge';
 sSpan.textContent = src;
 metaRight.appendChild(sSpan);
 }
 const catSpan = document.createElement('span');
 catSpan.className = 'cell-cat-badge';
 catSpan.textContent = en.category;
 metaRight.appendChild(catSpan);

 const starBtn = document.createElement('button');
 starBtn.type = 'button';
 starBtn.className = `pill-btn${en.starred ? ' active' : ''}`;
 starBtn.style.padding = '3px 8px';
 starBtn.textContent = en.starred ? '★' : '☆';
 starBtn.addEventListener('click', () => { en.starred = !en.starred; saveEntries(entries); renderCellArchive(); });
 metaRight.appendChild(starBtn);
 topRow.appendChild(metaLeft); topRow.appendChild(metaRight);
 card.appendChild(topRow);

 const bodyEl = document.createElement('div');
 bodyEl.className = `cell-entry-body${compactSpacing ? ' compact' : ''}${isExp && isLong ? ' dropcap' : ''}${!isExp && isLong ? ' clamped' : ''}`;
 bodyEl.textContent = en.body;
 card.appendChild(bodyEl);

 const tags = Array.isArray(en.tags) ? en.tags : [];
 if (tags.length) {
 const tRow = document.createElement('div');
 tRow.className = 'flex-wrap-center';
 tRow.style.cssText = 'justify-content:flex-start; gap:4px; margin-top:6px;';
 tags.forEach(t => {
 const chip = document.createElement('span');
 chip.className = 'cell-tag-chip';
 chip.textContent = `#${t}`;
 tRow.appendChild(chip);
 });
 card.appendChild(tRow);
 }

 const actions = document.createElement('div');
 actions.className = 'flex-wrap-center';
 actions.style.cssText = 'justify-content:flex-end; margin-top:10px;';

 if (isLong) {
 const expBtn = document.createElement('button');
 expBtn.type = 'button'; expBtn.className = 'pill-btn';
 expBtn.textContent = isExp ? 'Collapse' : 'Read More';
 expBtn.addEventListener('click', () => { if (expandedIds.has(en.id)) expandedIds.delete(en.id); else expandedIds.add(en.id); renderCellArchive(); });
 actions.appendChild(expBtn);
 }

 if (en.category === 'Intention' || en.category === 'Gratitude') {
 const chBtn = document.createElement('button');
 chBtn.type = 'button'; chBtn.className = 'pill-btn';
 chBtn.textContent = '🕯 Light in Chapel';
 chBtn.addEventListener('click', () => lightInChapelFromEntry(en));
 actions.appendChild(chBtn);
 }

 const pinBtn = document.createElement('button');
 pinBtn.type = 'button'; pinBtn.className = `pill-btn${pinnedId === en.id ? ' active' : ''}`;
 pinBtn.textContent = pinnedId === en.id ? 'Pinned' : 'Pin';
 pinBtn.addEventListener('click', () => { pinnedId = pinnedId === en.id ? '' : en.id; savePinnedId(pinnedId); renderCellArchive(); });
 actions.appendChild(pinBtn);

 const copyOneBtn = document.createElement('button');
 copyOneBtn.type = 'button'; copyOneBtn.className = 'pill-btn';
 copyOneBtn.textContent = 'Copy';
 copyOneBtn.addEventListener('click', () => {
 const ta = document.createElement('textarea');
 ta.value = formatEntriesAsText([en]); ta.style.cssText = 'position:fixed;opacity:0;';
 document.body.appendChild(ta); ta.select();
 try { document.execCommand('copy'); showToast('Leaf copied.'); } catch (e) {}
 document.body.removeChild(ta);
 });
 actions.appendChild(copyOneBtn);

 const editBtn = document.createElement('button');
 editBtn.type = 'button'; editBtn.className = 'pill-btn'; editBtn.textContent = 'Edit';
 editBtn.addEventListener('click', () => {
 editingId = en.id; titleInput.value = en.title || ''; bodyInput.value = en.body || '';
 tagsInput.value = (en.tags || []).join(', '); activeCat = en.category || 'Reflection';
 updateCatButtons(); updateWordCount(); saveBtn.textContent = 'Update Entry'; cancelEditBtn.classList.remove('hidden'); titleInput.focus();
 });
 actions.appendChild(editBtn);

 if (isConfirming) {
 const yesBtn = document.createElement('button');
 yesBtn.type = 'button'; yesBtn.className = 'pill-btn';
 yesBtn.style.cssText = 'border-color:#c43e22; color:#ffb4a2; background:rgba(196,62,34,0.28);';
 yesBtn.textContent = 'Confirm?';
 yesBtn.addEventListener('click', () => {
 entries = entries.filter(x => x.id !== en.id);
 if (pinnedId === en.id) { pinnedId = ''; savePinnedId(''); }
 if (editingId === en.id) resetComposer();
 confirmDeleteId = null; saveEntries(entries); renderCellArchive(); showToast('Entry removed from The Cell.');
 });
 const noBtn = document.createElement('button');
 noBtn.type = 'button'; noBtn.className = 'pill-btn'; noBtn.textContent = 'Cancel';
 noBtn.addEventListener('click', () => { confirmDeleteId = null; renderCellArchive(); });
 actions.appendChild(yesBtn); actions.appendChild(noBtn);
 } else {
 const delBtn = document.createElement('button');
 delBtn.type = 'button'; delBtn.className = 'pill-btn'; delBtn.textContent = 'Delete';
 delBtn.addEventListener('click', () => { confirmDeleteId = en.id; renderCellArchive(); });
 actions.appendChild(delBtn);
 }
 card.appendChild(actions);
 listEl.appendChild(card);
 });
 }

 function resetComposer() {
 editingId = null; titleInput.value = ''; bodyInput.value = ''; tagsInput.value = '';
 saveBtn.textContent = 'Save Entry'; cancelEditBtn.classList.add('hidden');
 clearDraftStorage(); updateWordCount();
 }

 const draft = loadDraft();
 if (draft && (draft.body || draft.title || draft.tags)) {
 titleInput.value = draft.title || ''; bodyInput.value = draft.body || ''; tagsInput.value = draft.tags || '';
 if (draft.category) { activeCat = draft.category; updateCatButtons(); }
 if (draft.prompt) { promptTextEl.textContent = draft.prompt; document.getElementById('cellPromptStrip').classList.remove('hidden'); }
 document.getElementById('cellDraftBanner').classList.remove('hidden');
 }

 document.querySelectorAll('[data-cell-cat]').forEach(btn => {
 btn.addEventListener('click', () => { activeCat = btn.getAttribute('data-cell-cat'); updateCatButtons(); saveDraft(); });
 });
 document.getElementById('cellPromptBtn').addEventListener('click', () => {
 promptIdx = (promptIdx + 1) % PROMPTS.length;
 promptTextEl.textContent = PROMPTS[promptIdx];
 document.getElementById('cellPromptStrip').classList.remove('hidden');
 playChime(523.25, 0.35, 0.018); saveDraft();
 });
 document.getElementById('cellPromptDismiss').addEventListener('click', () => { document.getElementById('cellPromptStrip').classList.add('hidden'); saveDraft(); });
 document.getElementById('cellDiscardDraftBannerBtn').addEventListener('click', resetComposer);

 titleInput.addEventListener('input', saveDraft);
 tagsInput.addEventListener('input', saveDraft);
 bodyInput.addEventListener('input', () => { updateWordCount(); saveDraft(); });
 document.getElementById('cellClearDraftBtn').addEventListener('click', resetComposer);
 cancelEditBtn.addEventListener('click', resetComposer);

 saveBtn.addEventListener('click', () => {
 const body = bodyInput.value.trim();
 if (!body) { showToast('Write a brief reflection before saving.'); bodyInput.focus(); return; }
 const title = titleInput.value.trim();
 const tags = parseTags(tagsInput.value);
 if (editingId) {
 const target = entries.find(x => x.id === editingId);
 if (target) { target.title = title; target.body = body; target.category = activeCat; target.tags = tags; }
 showToast('Leaf updated in The Cell.');
 } else {
 const now = new Date();
 entries.unshift({
 id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
 title, body, category: activeCat, tags, createdAt: now.getTime(),
 dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
 hour: getCanonicalHourName(), starred: false
 });
 showToast('Saved to The Cell.');
 }
 saveEntries(entries); playChime(587.33, 0.7, 0.022); resetComposer(); renderCellArchive();
 });

 document.getElementById('cellSearchInput').addEventListener('input', e => { searchQuery = e.target.value; renderCellArchive(); });
 document.getElementById('cellSortSelect').addEventListener('change', e => { sortMode = e.target.value; renderCellArchive(); });
 document.getElementById('cellSpacingBtn').addEventListener('click', e => {
 compactSpacing = !compactSpacing;
 e.target.textContent = `Spacing: ${compactSpacing ? 'Compact' : 'Generous'}`;
 renderCellArchive();
 });
 document.querySelectorAll('[data-cell-time]').forEach(btn => {
 btn.addEventListener('click', () => {
 timeFilter = btn.getAttribute('data-cell-time');
 document.querySelectorAll('[data-cell-time]').forEach(b => b.classList.toggle('active', b === btn));
 renderCellArchive();
 });
 });
 document.querySelectorAll('[data-cell-filter]').forEach(btn => {
 btn.addEventListener('click', () => {
 filterCat = btn.getAttribute('data-cell-filter');
 document.querySelectorAll('[data-cell-filter]').forEach(b => b.classList.toggle('active', b === btn));
 renderCellArchive();
 });
 });
 document.getElementById('cellStarFilterBtn').addEventListener('click', e => { starredOnly = !starredOnly; e.target.classList.toggle('active', starredOnly); renderCellArchive(); });
 document.getElementById('cellUnpinBtn').addEventListener('click', () => { pinnedId = ''; savePinnedId(''); renderCellArchive(); });

 document.getElementById('cellExportBtn').addEventListener('click', () => {
 const list = getFilteredEntries();
 if (!list.length) { showToast('No entries to export.'); return; }
 const blob = new Blob([formatEntriesAsText(list)], { type: 'text/plain;charset=utf-8' });
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a'); a.href = url; a.download = 'abbey-of-light-cell-journal.txt';
 document.body.appendChild(a); a.click(); document.body.removeChild(a);
 setTimeout(() => URL.revokeObjectURL(url), 1000);
 showToast('Exported abbey-of-light-cell-journal.txt');
 });

 document.getElementById('cellCopyBtn').addEventListener('click', () => {
 const list = getFilteredEntries();
 if (!list.length) { showToast('No entries to copy.'); return; }
 const ta = document.createElement('textarea');
 ta.value = formatEntriesAsText(list); ta.style.cssText = 'position:fixed;opacity:0;';
 document.body.appendChild(ta); ta.select();
 try { document.execCommand('copy'); showToast('Writing Desk entries copied to clipboard.'); } catch (e) {}
 document.body.removeChild(ta);
 });

 const cellTabEl = document.getElementById('tab-cell');
 let cellFontIdx = 1; // 0=sm, 1=normal, 2=lg
 const fontLabels = ['Small', 'Normal', 'Large'];
 const fontBtn = document.getElementById('cellFontBtn');
 if (fontBtn && cellTabEl) {
 fontBtn.addEventListener('click', () => {
 cellFontIdx = (cellFontIdx + 1) % 3;
 cellTabEl.classList.remove('cell-font-sm', 'cell-font-lg');
 if (cellFontIdx === 0) cellTabEl.classList.add('cell-font-sm');
 if (cellFontIdx === 2) cellTabEl.classList.add('cell-font-lg');
 fontBtn.textContent = `Text: ${fontLabels[cellFontIdx]}`;
 });
 }
 const exportJsonBtn = document.getElementById('cellExportJsonBtn');
 if (exportJsonBtn) {
 exportJsonBtn.addEventListener('click', () => {
 if (!entries.length) { showToast('No entries to back up.'); return; }
 const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json;charset=utf-8' });
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a'); a.href = url; a.download = 'abbey-of-light-cell-backup.json';
 document.body.appendChild(a); a.click(); document.body.removeChild(a);
 setTimeout(() => URL.revokeObjectURL(url), 1000);
 showToast('Saved abbey-of-light-cell-backup.json');
 });
 }
 const prevCellHook2 = onEnter.cell;
 onEnter.cell = () => { if (typeof prevCellHook2 === 'function') prevCellHook2(); entries = loadEntries(); updateStamp(); renderCellArchive(); };
 updateStamp(); updateWordCount(); renderCellArchive();
}

