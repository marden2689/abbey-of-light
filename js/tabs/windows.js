import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { chimesEnabled, ensureAudio, playChime, playChord, AbbeyShared } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';
import { WINS, WINDOW_CHAPTERS } from '../data/windows-data.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { applyAntiqueGlassPass } from '../core/stained-glass.js';

/* ============================================================
 * 5. TAB 3 — 12 STAINED-GLASS WINDOWS (SWAP + ROTATE & 4x4)
 * ============================================================ */
 export function initWindows() {

 function buildWindowCanvas(s) {
 const c = document.createElement('canvas');
 c.width = 400; c.height = 400;
 const g = c.getContext('2d');
 const lead = '#111014';

 g.fillStyle = s.bg; g.fillRect(0, 0, 400, 400);
 g.strokeStyle = s.c3; g.lineWidth = 16; g.strokeRect(10, 10, 380, 380);
 g.strokeStyle = lead; g.lineWidth = 5;
 g.beginPath(); g.arc(200, 200, 166, 0, Math.PI * 2); g.stroke();

 g.save();
 g.translate(200, 200);
 if (s.type === 'rose' || s.type === 'star') {
 for (let i = 0; i < s.n; i++) {
 g.save();
 g.rotate((Math.PI * 2 * i) / s.n);
 g.fillStyle = i % 2 === 0 ? s.c1 : s.c2;
 g.strokeStyle = lead; g.lineWidth = 4;
 g.beginPath();
 if (s.type === 'rose') {
 g.moveTo(0, 0); g.quadraticCurveTo(-24, -86, 0, -152); g.quadraticCurveTo(24, -86, 0, 0);
 } else {
 g.moveTo(0, 0); g.lineTo(-16, -96); g.lineTo(0, -162); g.lineTo(16, -96); g.closePath();
 }
 g.fill(); g.stroke();
 g.restore();
 }
 } else if (s.type === 'cross') {
 g.strokeStyle = lead; g.lineWidth = 28; g.beginPath(); g.arc(0, 0, 114, 0, Math.PI * 2); g.stroke();
 g.strokeStyle = s.c1; g.lineWidth = 20; g.beginPath(); g.arc(0, 0, 114, 0, Math.PI * 2); g.stroke();
 g.fillStyle = s.c2; g.strokeStyle = lead; g.lineWidth = 5;
 g.fillRect(-30, -162, 60, 324); g.strokeRect(-30, -162, 60, 324);
 g.fillRect(-162, -30, 324, 60); g.strokeRect(-162, -30, 324, 60);
 } else if (s.type === 'tri') {
 [s.c1, s.c2, s.c3].forEach((col, i) => {
 g.save(); g.rotate((i * Math.PI * 2) / 3);
 g.fillStyle = col; g.strokeStyle = lead; g.lineWidth = 5;
 g.beginPath(); g.arc(0, -60, 72, 0, Math.PI * 2); g.fill(); g.stroke();
 g.restore();
 });
 } else if (s.type === 'lancet') {
 g.fillStyle = s.c1; g.strokeStyle = lead; g.lineWidth = 5;
 g.beginPath(); g.moveTo(-124, 176); g.lineTo(-124, -20); g.quadraticCurveTo(-124, -155, 0, -176); g.quadraticCurveTo(124, -155, 124, -20); g.lineTo(124, 176); g.closePath(); g.fill(); g.stroke();
 g.fillStyle = s.c2;
 g.beginPath(); g.moveTo(-90, 176); g.lineTo(-90, -12); g.quadraticCurveTo(-90, -118, 0, -138); g.quadraticCurveTo(90, -118, 90, -12); g.lineTo(90, 176); g.closePath(); g.fill(); g.stroke();
 g.fillStyle = s.c3; g.beginPath(); g.arc(0, -34, 52, 0, Math.PI * 2); g.fill(); g.stroke();
 } else if (s.type === 'chirho') {
 g.fillStyle = s.c1; g.strokeStyle = lead; g.lineWidth = 5;
 g.save(); g.rotate(0.62); g.fillRect(-18, -148, 36, 296); g.strokeRect(-18, -148, 36, 296); g.restore();
 g.save(); g.rotate(-0.62); g.fillRect(-18, -148, 36, 296); g.strokeRect(-18, -148, 36, 296); g.restore();
 g.fillStyle = s.c3; g.fillRect(-16, -156, 32, 312); g.strokeRect(-16, -156, 32, 312);
 } else {
 g.fillStyle = s.c3; g.strokeStyle = lead; g.lineWidth = 5;
 g.beginPath(); g.arc(0, -90, 44, 0, Math.PI * 2); g.fill(); g.stroke();
 g.fillStyle = s.c1;
 g.beginPath(); g.moveTo(-72, -26); g.lineTo(72, -26); g.quadraticCurveTo(64, 52, 0, 60); g.quadraticCurveTo(-64, 52, -72, -26); g.closePath(); g.fill(); g.stroke();
 g.fillRect(-14, 58, 28, 72); g.strokeRect(-14, 58, 28, 72);
 g.fillStyle = s.c2; g.beginPath(); g.moveTo(-72, 152); g.lineTo(72, 152); g.lineTo(34, 126); g.lineTo(-34, 126); g.closePath(); g.fill(); g.stroke();
 }

 g.fillStyle = s.c1; g.strokeStyle = lead; g.lineWidth = 5;
 g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2); g.fill(); g.stroke();
 g.fillStyle = s.c3;
 g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill(); g.stroke();
 if ((s.ch || 1) >= 2) {
 // Chapter II: inner gilded tracery ring & 12 jeweled roundels
 g.strokeStyle = s.c1; g.lineWidth = 3.5;
 g.beginPath(); g.arc(0, 0, 146, 0, Math.PI * 2); g.stroke();
 g.strokeStyle = lead; g.lineWidth = 2;
 g.beginPath(); g.arc(0, 0, 138, 0, Math.PI * 2); g.stroke();
 for (let j = 0; j < 12; j++) {
 const a = (j / 12) * Math.PI * 2;
 g.fillStyle = j % 2 === 0 ? s.c1 : s.c3;
 g.beginPath(); g.arc(Math.cos(a) * 146, Math.sin(a) * 146, 6.5, 0, Math.PI * 2); g.fill();
 g.strokeStyle = lead; g.lineWidth = 1.6; g.stroke();
 }
 }
 if ((s.ch || 1) >= 3) {
 // Chapter III: outer cathedral cusp ring & jeweled corner bosses
 g.strokeStyle = '#fff0ad'; g.lineWidth = 2.4;
 g.beginPath(); g.arc(0, 0, 178, 0, Math.PI * 2); g.stroke();
 for (let j = 0; j < 16; j++) {
 const a = (j / 16) * Math.PI * 2;
 g.fillStyle = j % 2 === 0 ? '#ffe08a' : s.c2;
 g.beginPath(); g.arc(Math.cos(a) * 178, Math.sin(a) * 178, 5, 0, Math.PI * 2); g.fill();
 g.strokeStyle = lead; g.lineWidth = 1.4; g.stroke();
 }
 [[-174,-174],[174,-174],[-174,174],[174,174]].forEach(([cx,cy]) => {
 g.fillStyle = s.c1; g.strokeStyle = lead; g.lineWidth = 2.2;
 g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.fill(); g.stroke();
 g.fillStyle = s.c2;
 g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
 });
 }
 if ((s.ch || 1) >= 4) {
 // Chapters IV-VII: subtle saints/testament halo dots & arched corner studs
 const ch = s.ch || 1;
 const ringCol = ch === 4 ? '#f5d26b' : ch === 5 ? '#d8b4fe' : ch === 6 ? '#f2b866' : '#fff4bc';
 const dots = ch === 7 ? 24 : 16;
 g.save();
 g.strokeStyle = ringCol;
 g.globalAlpha = 0.72;
 g.lineWidth = ch === 7 ? 2.2 : 1.6;
 g.beginPath(); g.arc(0, 0, 160, 0, Math.PI * 2); g.stroke();
 for (let j = 0; j < dots; j++) {
 const a = (j / dots) * Math.PI * 2;
 g.fillStyle = j % 2 === 0 ? ringCol : s.c3;
 g.beginPath(); g.arc(Math.cos(a) * 160, Math.sin(a) * 160, ch === 7 ? 4.2 : 3.4, 0, Math.PI * 2); g.fill();
 }
 g.restore();
 }
 g.restore();
 return c;
 }

 function playGlassClink() {
 if (!chimesEnabled) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 [1174.66, 1760.0].forEach((freq, i) => {
 const osc = ctx.createOscillator();
 const g = ctx.createGain();
 osc.type = 'sine';
 osc.frequency.setValueAtTime(freq, now + i * 0.035);
 g.gain.setValueAtTime(0.0001, now + i * 0.035);
 g.gain.exponentialRampToValueAtTime(0.022, now + i * 0.035 + 0.008);
 g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.035 + 0.22);
 osc.connect(g); g.connect(ctx.destination);
 osc.start(now + i * 0.035);
 osc.stop(now + i * 0.035 + 0.25);
 });
 } catch (e) {}
 }

 const canvasCache = {};
 const illumCanvasCache = {};
 const illumWebpCache = {};
 const illumWebpStatus = {}; // id -> 'loading' | 'ready' | 'error'
 const targetSnapCache = {};

 function getWindowCanvas(s) {
 if (!canvasCache[s.id]) {
 const c = buildWindowCanvas(s);
 canvasCache[s.id] = c;
 targetSnapCache[s.id] = new Uint8ClampedArray(c.getContext('2d').getImageData(0, 0, 400, 400).data);
 }
 return canvasCache[s.id];
 }

 function ensureWindowWebp(s, onReady) {
 if (!s || !s.asset) return null;
 if (illumWebpCache[s.id]) return illumWebpCache[s.id];
 if (illumWebpStatus[s.id] === 'loading' || illumWebpStatus[s.id] === 'error') return null;
 illumWebpStatus[s.id] = 'loading';
 const img = new Image();
 img.decoding = 'async';
 img.onload = () => {
 const c = document.createElement('canvas');
 c.width = 400; c.height = 400;
 const ctx = c.getContext('2d');
 // Uniform aspect-ratio-locked cover draw (all 36 panes are 1:1 800x800)
 const iw = img.naturalWidth || 400;
 const ih = img.naturalHeight || 400;
 const side = Math.min(iw, ih);
 const sx = (iw - side) / 2;
 const sy = (ih - side) / 2;
 ctx.drawImage(img, sx, sy, side, side, 0, 0, 400, 400);
 illumWebpCache[s.id] = c;
 illumWebpStatus[s.id] = 'ready';
 if (typeof onReady === 'function') onReady(s.id);
 };
 img.onerror = () => {
 illumWebpStatus[s.id] = 'error';
 };
 img.src = `./assets/illuminated/windows/${s.asset}`;
 return null;
 }

 function getDisplayWindowCanvas(s) {
 const base = getWindowCanvas(s);
 if (!isIlluminated()) return base;
 const webpCanvas = ensureWindowWebp(s, (loadedId) => {
 if (activeWin === loadedId && isIlluminated()) renderWin();
 });
 if (webpCanvas) return webpCanvas;
 if (!illumCanvasCache[s.id]) {
 const c = document.createElement('canvas');
 c.width = 400; c.height = 400;
 const ctx = c.getContext('2d');
 ctx.drawImage(base, 0, 0);
 const winIdx = WINS.findIndex(w => w.id === s.id);
 applyAntiqueGlassPass(ctx, 400, 400, {
 tintHex: s.c1 || '#e0a826',
 tintSec: s.c2 || s.bg || '#244b8f',
 warm: true,
 circular: false,
 seed: (winIdx >= 0 ? winIdx + 1 : 1) * 17,
 saddleBars: true,
 outerLead: true,
 glowStrength: 0.22
 });
 illumCanvasCache[s.id] = c;
 }
 return illumCanvasCache[s.id];
 }

 function isPaneCorrect(s, st, slotIdx) {
 const rot = ((st.rots[slotIdx] % 4) + 4) % 4;
 const srcIdx = st.order[slotIdx];
 if (srcIdx === slotIdx && rot === 0) return true;
 getWindowCanvas(s);
 const data = targetSnapCache[s.id];
 const dr = Math.floor(slotIdx / 4), dc = slotIdx % 4;
 const sr = Math.floor(srcIdx / 4), sc = srcIdx % 4;
 const srcBaseX = sc * 100, srcBaseY = sr * 100;
 const dstBaseX = dc * 100, dstBaseY = dr * 100;
 const maxBad = 200; // <= 2% of 100x100 tile for minor subpixel AA variance on symmetric panes
 let bad = 0;
 for (let dy = 0; dy < 100; dy++) {
 const dstRowOff = (dstBaseY + dy) * 400;
 for (let dx = 0; dx < 100; dx++) {
 let sx, sy;
 if (rot === 0) { sx = dx; sy = dy; }
 else if (rot === 1) { sx = dy; sy = 99 - dx; }
 else if (rot === 2) { sx = 99 - dx; sy = 99 - dy; }
 else { sx = 99 - dy; sy = dx; }
 const di = (dstRowOff + dstBaseX + dx) * 4;
 const si = ((srcBaseY + sy) * 400 + srcBaseX + sx) * 4;
 const diff = Math.abs(data[si] - data[di]) + Math.abs(data[si + 1] - data[di + 1]) + Math.abs(data[si + 2] - data[di + 2]);
 if (diff > 36) {
 bad++;
 if (bad > maxBad) return false;
 }
 }
 }
 return true;
 }

 function isVisuallySolved(s, st) {
 for (let i = 0; i < 16; i++) {
 if (!isPaneCorrect(s, st, i)) return false;
 }
 return true;
 }

 let activeWin = WINS[0].id, activeWinChapter = 1, winGuide = false;
 let winIdleTimer = null;
 const WIN_IDLE_MS = 15000;
 const winStates = {};

 function clearWinIdleHint() {
 if (winIdleTimer) { clearTimeout(winIdleTimer); winIdleTimer = null; }
 document.querySelectorAll('#glassGrid .glass-tile.win-idle-hint').forEach(el => el.classList.remove('win-idle-hint'));
 }

 function scheduleWinIdleHint() {
 clearWinIdleHint();
 const tab = document.getElementById('tab-windows');
 if (!tab || !tab.classList.contains('active')) return;
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 const st = winStates[s.id];
 if (!st || st.solved) return;
 winIdleTimer = setTimeout(() => {
 const liveTab = document.getElementById('tab-windows');
 if (!liveTab || !liveTab.classList.contains('active')) return;
 const curS = WINS.find(x => x.id === activeWin) || WINS[0];
 const curSt = winStates[curS.id];
 if (!curSt || curSt.solved) return;
 document.querySelectorAll('#glassGrid .glass-tile').forEach(el => {
 const slot = Number(el.dataset.slot);
 if (!Number.isNaN(slot) && !isPaneCorrect(curS, curSt, slot)) {
 el.classList.add('win-idle-hint');
 }
 });
 }, WIN_IDLE_MS);
 }
 function isWinChUnlocked(ch) {
 if (ch === 1) return true;
 if (ch >= 4 && ch <= 7) return true;
 const prev = WINS.filter(w => (w.ch || 1) === ch - 1);
 return prev.length > 0 && prev.every(w => appState.windowsRestored.includes(w.id));
 }

 function createShuffledState(s, mode, forceUnsolved) {
 const alreadyDone = !forceUnsolved && (
 mode === 'swap' ? appState.windowsMasterwork.includes(s.id) : appState.windowsRestored.includes(s.id)
 );
 if (alreadyDone) {
 return { order: Array.from({ length: 16 }, (_, i) => i), rots: new Array(16).fill(0), moves: 0, selected: null, solved: true, mode };
 }
 let st, tries = 0;
 do {
 const order = Array.from({ length: 16 }, (_, i) => i);
 if (mode === 'swap') {
 for (let i = order.length - 1; i > 0; i--) {
 const j = Math.floor(Math.random() * (i + 1));
 [order[i], order[j]] = [order[j], order[i]];
 }
 }
 const rots = Array.from({ length: 16 }, () => mode === 'swap' ? Math.floor(Math.random() * 4) : (Math.floor(Math.random() * 3) + 1));
 st = { order, rots, moves: 0, selected: null, solved: false, mode };
 tries++;
 } while (isVisuallySolved(s, st) && tries < 6);
 return st;
 }

 function ensureWinState(s, force = false) {
 const mode = appState.windowMode || 'swap';
 if (force || !winStates[s.id] || winStates[s.id].mode !== mode) {
 winStates[s.id] = createShuffledState(s, mode, force);
 }
 return winStates[s.id];
 }

 function updateModeUI() {
 const isSwap = appState.windowMode === 'swap';
 document.getElementById('winModeSwapBtn').classList.toggle('active', isSwap);
 document.getElementById('winModeRotateBtn').classList.toggle('active', !isSwap);
 document.getElementById('winModeHint').textContent = isSwap
 ? 'Tap a pane to select · Tap again to rotate · Tap another to swap · Placed panes auto-deselect'
 : 'Tap any glass pane to rotate it 90° clockwise until restored.';
 document.getElementById('winRotateSelBtn').classList.toggle('hidden', !isSwap);
 }

 function renderWinSelector() {
 const chBar = document.getElementById('winChapterBar');
 if (chBar) {
 chBar.innerHTML = '';
 const unlockedChs = WINDOW_CHAPTERS.filter(c => isWinChUnlocked(c.ch));
 chBar.classList.toggle('hidden', unlockedChs.length <= 1);
 unlockedChs.forEach(meta => {
 const ch = meta.ch;
 const btn = document.createElement('button');
 btn.type = 'button';
 btn.className = `chapter-btn${activeWinChapter === ch ? ' active' : ''}`;
 const chWins = WINS.filter(w => (w.ch || 1) === ch);
 const doneInCh = chWins.filter(w => appState.windowsRestored.includes(w.id)).length;
 btn.textContent = `${meta.short} (${doneInCh}/${chWins.length})`;
 btn.title = meta.label;
 btn.setAttribute('aria-label', `${meta.label}, ${doneInCh} of ${chWins.length} restored`);
 btn.setAttribute('aria-selected', activeWinChapter === ch ? 'true' : 'false');
 btn.addEventListener('click', () => {
 activeWinChapter = ch;
 const first = WINS.find(w => (w.ch || 1) === ch);
 if (first) activeWin = first.id;
 renderWinSelector(); renderWin(); playChime(587.33, 0.4, 0.02);
 });
 chBar.appendChild(btn);
 if (activeWinChapter === ch && typeof btn.scrollIntoView === 'function') {
 setTimeout(() => { try { btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 0);
 }
 });
 }
 const sel = document.getElementById('windowSelector'); sel.innerHTML = '';
 WINS.filter(w => (w.ch || 1) === activeWinChapter).forEach(w => {
 const b = document.createElement('button');
 b.type = 'button';
 const isMaster = appState.windowsMasterwork.includes(w.id);
 const isRestored = appState.windowsRestored.includes(w.id);
 b.className = `pill-btn win-gallery-pill${w.id === activeWin ? ' active' : isRestored ? ' done' : ''}`;
 if (isIlluminated() && w.asset) {
 const thumb = document.createElement('img');
 thumb.className = 'win-pill-thumb';
 thumb.src = `./assets/illuminated/windows/${w.asset}`;
 thumb.alt = '';
 thumb.loading = 'lazy';
 thumb.decoding = 'async';
 b.appendChild(thumb);
 }
 const label = document.createElement('span');
 label.textContent = isMaster ? `✦ ${w.name}` : w.name;
 b.appendChild(label);
 b.addEventListener('click', () => { activeWin = w.id; renderWinSelector(); renderWin(); playChime(523.25, 0.4, 0.024); });
 sel.appendChild(b);
 });
 }

 function checkWinAfterMove(s, st) {
 if (st.solved) return;
 if (isVisuallySolved(s, st)) {
 st.solved = true;
 st.selected = null;
 clearWinIdleHint();
 if (!appState.windowsRestored.includes(s.id)) appState.windowsRestored.push(s.id);
 if (st.mode === 'swap' && !appState.windowsMasterwork.includes(s.id)) appState.windowsMasterwork.push(s.id);
 saveState();
 renderWinSelector();
 window.dispatchEvent(new CustomEvent('abbey:windows-updated', { detail: { restoredId: s.id } }));
 showToast(`✦ Window Restored: ${s.name}`, false, 3000);
 playChord();
 }
 }

 function renderWin() {
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 const st = ensureWinState(s, false);
 const fullCanvas = getDisplayWindowCanvas(s);
 const grid = document.getElementById('glassGrid');
 document.getElementById('winTitleLabel').textContent = s.name.toUpperCase();
 const metaLine = document.getElementById('winMetaLine');
 if (metaLine) {
 if (s.scripture || s.reflection) {
 metaLine.innerHTML = '';
 if (s.scripture) {
 const stEl = document.createElement('strong');
 stEl.textContent = s.scripture;
 metaLine.appendChild(stEl);
 if (s.reflection) metaLine.appendChild(document.createTextNode(' — '));
 }
 if (s.reflection) metaLine.appendChild(document.createTextNode(s.reflection));
 metaLine.classList.remove('hidden');
 } else {
 metaLine.classList.add('hidden');
 }
 }
 grid.innerHTML = '';

 let exactOk = 0;
 for (let i = 0; i < 16; i++) {
 const srcIdx = st.order[i];
 const sr = Math.floor(srcIdx / 4), sc = srcIdx % 4;
 const rot = st.rots[i] % 4;
 if (isPaneCorrect(s, st, i)) exactOk++;

 const btn = document.createElement('button');
 btn.type = 'button';
 const paneAligned = isPaneCorrect(s, st, i);
 btn.className = `glass-tile${st.selected === i && !st.solved ? ' selected' : ''}${paneAligned && !st.solved ? ' aligned-bloom' : ''}`;
 btn.dataset.slot = String(i);
 const tc = document.createElement('canvas');
 tc.width = 100; tc.height = 100;
 tc.getContext('2d').drawImage(fullCanvas, sc * 100, sr * 100, 100, 100, 0, 0, 100, 100);
 tc.style.transform = `rotate(${rot * 90}deg)`;
 btn.appendChild(tc);

 btn.addEventListener('click', () => {
 if (st.solved) return;
 if (st.mode === 'rotate') {
 st.rots[i] = (st.rots[i] + 1) % 4;
 st.moves++;
 const placed = isPaneCorrect(s, st, i);
 playChime(placed ? 659.25 : 420, 0.35, 0.022);
 checkWinAfterMove(s, st);
 renderWin();
 } else {
 if (st.selected === null) {
 st.selected = i;
 playChime(523.25, 0.22, 0.018);
 renderWin();
 } else if (st.selected === i) {
 st.rots[i] = (st.rots[i] + 1) % 4;
 st.moves++;
 const placed = isPaneCorrect(s, st, i);
 if (placed) st.selected = null;
 playChime(placed ? 659.25 : 440, 0.32, 0.022);
 checkWinAfterMove(s, st);
 renderWin();
 } else {
 const a = st.selected, b = i;
 [st.order[a], st.order[b]] = [st.order[b], st.order[a]];
 [st.rots[a], st.rots[b]] = [st.rots[b], st.rots[a]];
 st.selected = null;
 st.moves++;
 playGlassClink();
 if (isPaneCorrect(s, st, a) || isPaneCorrect(s, st, b)) {
 setTimeout(() => playChime(659.25, 0.35, 0.022), 90);
 }
 checkWinAfterMove(s, st);
 renderWin();
 }
 }
 });

 btn.addEventListener('contextmenu', e => {
 e.preventDefault();
 if (st.solved) return;
 st.rots[i] = (st.rots[i] + 1) % 4;
 st.moves++;
 const placed = isPaneCorrect(s, st, i);
 if (placed && st.selected === i) st.selected = null;
 playChime(placed ? 659.25 : 440, 0.3, 0.02);
 checkWinAfterMove(s, st);
 renderWin();
 });

 grid.appendChild(btn);
 }

 const guide = document.createElement('div');
 guide.className = `glass-guide${winGuide ? ' visible' : ''}`;
 const gc = document.createElement('canvas');
 gc.width = 400; gc.height = 400;
 gc.getContext('2d').drawImage(fullCanvas, 0, 0);
 guide.appendChild(gc);
 grid.appendChild(guide);

 grid.classList.toggle('complete', st.solved);
 const shownCount = st.solved ? 16 : exactOk;
 document.getElementById('winMovesBadge').textContent = `Moves: ${st.moves}`;
 document.getElementById('winProgressBadge').textContent = st.solved
 ? '✦ Window Restored'
 : `${shownCount} / 16 ${st.mode === 'swap' ? 'Placed' : 'Aligned'}`;
 document.getElementById('winProgressBar').style.width = `${Math.round((shownCount / 16) * 100)}%`;

 const rotBtn = document.getElementById('winRotateSelBtn');
 rotBtn.disabled = st.selected === null || st.solved;
 rotBtn.style.opacity = rotBtn.disabled ? '0.5' : '1';
 const mountBtn = document.getElementById('winMountChapelBtn');
 if (mountBtn) {
 const isRestored = appState.windowsRestored.includes(s.id);
 const isMounted = Boolean(appState.chapelSettings && appState.chapelSettings.mountedWindow === s.id);
 mountBtn.disabled = !isRestored;
 mountBtn.style.opacity = isRestored ? '1' : '0.45';
 mountBtn.classList.toggle('active', isMounted && isRestored);
 mountBtn.textContent = isMounted && isRestored ? '✦ Mounted in Chapel' : 'Set as Chapel Window';
 }
 const fsTitle = document.getElementById('winFsTitle');
 if (fsTitle) fsTitle.textContent = s.name.toUpperCase();
 const fsBadge = document.getElementById('winFsBadge');
 if (fsBadge) fsBadge.textContent = st.solved ? '✦ Restored' : `${shownCount} / 16`;
 const pct = Math.round((shownCount / 16) * 100);
 const fsFill = document.getElementById('winFsProgressFill');
 if (fsFill) {
 fsFill.style.width = `${pct}%`;
 const track = fsFill.parentElement;
 if (track) track.setAttribute('aria-valuenow', String(shownCount));
 }
 const fsHint = document.getElementById('winFsHintBtn');
 if (fsHint) {
 fsHint.classList.toggle('active', winGuide);
 fsHint.textContent = winGuide ? 'Hide Hint' : 'Hint';
 }
 const fsMount = document.getElementById('winFsMountBtn');
 if (fsMount) {
 const isRestored = appState.windowsRestored.includes(s.id);
 const isMounted = Boolean(appState.chapelSettings && appState.chapelSettings.mountedWindow === s.id);
 fsMount.disabled = !isRestored;
 fsMount.style.opacity = isRestored ? '1' : '0.45';
 fsMount.classList.toggle('active', isMounted && isRestored);
 fsMount.textContent = isMounted && isRestored ? '✦ In Chapel' : 'Set as Chapel Window';
 }
 scheduleWinIdleHint();
 }

 document.getElementById('winRotateSelBtn').addEventListener('click', () => {
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 const st = ensureWinState(s, false);
 if (st.selected === null || st.solved) return;
 const idx = st.selected;
 st.rots[idx] = (st.rots[idx] + 1) % 4;
 st.moves++;
 const placed = isPaneCorrect(s, st, idx);
 if (placed) st.selected = null;
 playChime(placed ? 659.25 : 440, 0.32, 0.022);
 checkWinAfterMove(s, st);
 renderWin();
 });

 document.querySelectorAll('[data-win-mode]').forEach(btn => {
 btn.addEventListener('click', () => {
 const nextMode = btn.getAttribute('data-win-mode');
 if (appState.windowMode === nextMode) return;
 appState.windowMode = nextMode;
 saveState();
 updateModeUI();
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 ensureWinState(s, false);
 renderWin();
 });
 });

 document.getElementById('winGuideBtn').addEventListener('click', e => {
 winGuide = !winGuide; e.target.classList.toggle('active', winGuide);
 e.target.textContent = winGuide ? 'Hide Guide' : 'Show Guide'; renderWin();
 });
 document.getElementById('winResetMovesBtn').addEventListener('click', () => {
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 const st = ensureWinState(s, false);
 st.moves = 0;
 renderWin();
 showToast('Move counter reset.');
 });
 window.addEventListener('keydown', e => {
 if (!document.getElementById('tab-windows').classList.contains('active')) return;
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 const st = ensureWinState(s, false);
 if (st.solved) return;
 if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
 e.preventDefault();
 }
 let cur = st.selected !== null ? st.selected : 0;
 if (e.key === 'ArrowRight') { st.selected = (cur + 1) % 16; renderWin(); }
 else if (e.key === 'ArrowLeft') { st.selected = (cur + 15) % 16; renderWin(); }
 else if (e.key === 'ArrowDown') { st.selected = (cur + 4) % 16; renderWin(); }
 else if (e.key === 'ArrowUp') { st.selected = (cur + 12) % 16; renderWin(); }
 else if (e.key === ' ' && st.selected !== null) {
 st.rots[st.selected] = (st.rots[st.selected] + 1) % 4;
 st.moves++;
 const placed = isPaneCorrect(s, st, st.selected);
 if (placed) st.selected = null;
 playChime(placed ? 659.25 : 440, 0.32, 0.022);
 checkWinAfterMove(s, st);
 renderWin();
 }
 });
 document.getElementById('winShuffleBtn').addEventListener('click', () => {
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 ensureWinState(s, true);
 renderWin();
 });
 function mountActiveWindow() {
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 if (!appState.windowsRestored.includes(s.id)) {
 showToast('Restore this window first to mount it in The Chapel.');
 return;
 }
 if (!appState.chapelSettings) appState.chapelSettings = { mountedWindow: 'rose', burnDown: true, roomTone: false, showLancets: false, totalKindled: 0 };
 appState.chapelSettings.mountedWindow = s.id;
 saveState();
 renderWin();
 window.dispatchEvent(new CustomEvent('abbey:windows-updated', { detail: { mountedId: s.id } }));
 showToast(`${s.name} mounted in The Chapel oculus.`);
 playChime(659.25, 0.45, 0.024);
 }

 const mountChapelBtn = document.getElementById('winMountChapelBtn');
 if (mountChapelBtn) mountChapelBtn.addEventListener('click', mountActiveWindow);
 const fsMountBtn = document.getElementById('winFsMountBtn');
 if (fsMountBtn) fsMountBtn.addEventListener('click', mountActiveWindow);

 let winFullscreen = false;
 function setWinFullscreen(next) {
 const ws = document.getElementById('winWorkspace');
 if (!ws) return;
 winFullscreen = Boolean(next);
 ws.classList.toggle('is-fullscreen', winFullscreen);
 document.body.classList.toggle('abbey-fs-locked', winFullscreen || Boolean(document.querySelector('.abbey-workspace.is-fullscreen')));
 }
 function stepActiveWindow(delta) {
 const list = WINS.filter(w => isWinChUnlocked(w.ch || 1));
 if (!list.length) return;
 const idx = Math.max(0, list.findIndex(w => w.id === activeWin));
 const next = list[(idx + delta + list.length) % list.length];
 activeWin = next.id;
 activeWinChapter = next.ch || 1;
 renderWinSelector(); renderWin();
 playChime(523.25, 0.35, 0.02);
 }
 document.getElementById('winFullscreenBtn')?.addEventListener('click', () => setWinFullscreen(true));
 document.getElementById('winFsExitBtn')?.addEventListener('click', () => setWinFullscreen(false));
 document.getElementById('winFsPrevBtn')?.addEventListener('click', () => stepActiveWindow(-1));
 document.getElementById('winFsNextBtn')?.addEventListener('click', () => stepActiveWindow(1));
 document.getElementById('winFsHintBtn')?.addEventListener('click', () => {
 winGuide = !winGuide;
 const gb = document.getElementById('winGuideBtn');
 if (gb) { gb.classList.toggle('active', winGuide); gb.textContent = winGuide ? 'Hide Guide' : 'Show Guide'; }
 renderWin();
 });
 document.getElementById('winFsResetBtn')?.addEventListener('click', () => {
 const s = WINS.find(x => x.id === activeWin) || WINS[0];
 ensureWinState(s, true);
 renderWin();
 });
 window.addEventListener('keydown', e => {
 if (e.key === 'Escape' && winFullscreen) setWinFullscreen(false);
 });

 if (window.AbbeyShared) {
 window.AbbeyShared.getWindowList = () => WINS.map(w => ({ id: w.id, name: w.name, ch: w.ch || 1, oculusAsset: w.oculusAsset || w.asset }));
 window.AbbeyShared.getWindowCanvasById = (id) => {
 const found = WINS.find(w => w.id === id);
 if (!found) return null;
 if (isIlluminated()) {
 const webp = ensureWindowWebp(found, () => {
 if (typeof onEnter.chapel === 'function' && document.getElementById('tab-chapel')?.classList.contains('active')) {
 onEnter.chapel();
 }
 });
 if (webp) return webp;
 }
 return getWindowCanvas(found);
 };
 window.AbbeyShared.getWindowPaletteById = (id) => {
 const found = WINS.find(w => w.id === id);
 return found ? { bg: found.bg, c1: found.c1, c2: found.c2, c3: found.c3 } : null;
 };
 }
 window.dispatchEvent(new CustomEvent('abbey:windows-updated', { detail: { ready: true } }));
 const winTabEl = document.getElementById('tab-windows');
 if (winTabEl && typeof MutationObserver !== 'undefined') {
 new MutationObserver(() => {
 if (!winTabEl.classList.contains('active')) clearWinIdleHint();
 }).observe(winTabEl, { attributes: true, attributeFilter: ['class'] });
 }
 onEnter.windows = () => { updateModeUI(); renderWinSelector(); renderWin(); };
 onVisualModeChange(() => { renderWinSelector(); renderWin(); });
 updateModeUI();
 renderWinSelector();
 renderWin();
 }

