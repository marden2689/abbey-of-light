import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { chimesEnabled, ensureAudio, playChime, playChord } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { PIGMENTS, PHEX, PLATES } from '../data/plates-data.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';

/* ============================================================
 * 6. TAB 4 — THE SCRIPTORIUM (36 PAIRED PLATES + REGION ID MASK)
 *    Dual-Mode Exception (ASSET_MANIFEST.md):
 *    - scriptorium/classic/*.webp serves Classic Mode AND doubles
 *      as the hidden offscreen connected-component Region ID mask.
 *    - scriptorium/illuminated/*.webp serves Illuminated Mode AND
 *      is sampled to auto-lock pre-gilded gold-leaf regions.
 * ============================================================ */
 export function initScriptorium() {
 const EMPTY = '#efe1c1';
 const MASK_SIZE = 448;
 const INK_LUMA_THRESHOLD = 185;
 const MIN_REGION_AREA = 220;
 const PACE_MS = { slow: 380, contemplative: 165, brisk: 65 };
 const SUG_ORDER = ['woad', 'malachite', 'vermilion', 'orpiment', 'tyrian', 'ochre'];

 const maskCache = {};    // plateId -> { width, height, labels, regions, edgeMask, gildedReady }
 const maskPromises = {}; // plateId -> Promise
 const imgCache = {};     // src -> HTMLImageElement

 function ensureScriptoriumSettings() {
 if (!appState.scriptoriumSettings || typeof appState.scriptoriumSettings !== 'object') {
 appState.scriptoriumSettings = { strokes: 0, gesso: false, shellGold: true, pace: 'contemplative', textMode: 'latin' };
 }
 return appState.scriptoriumSettings;
 }

 function playQuillStroke(isErase) {
 if (!chimesEnabled) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const len = Math.floor(ctx.sampleRate * (isErase ? 0.08 : 0.11));
 const buf = ctx.createBuffer(1, len, ctx.sampleRate);
 const d = buf.getChannelData(0);
 for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.0);
 const src = ctx.createBufferSource(); src.buffer = buf;
 const flt = ctx.createBiquadFilter();
 flt.type = isErase ? 'lowpass' : 'bandpass';
 flt.frequency.value = isErase ? 620 : (1900 + Math.random() * 900);
 flt.Q.value = 2.2;
 const g = ctx.createGain();
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(isErase ? 0.022 : 0.028, now + 0.01);
 g.gain.exponentialRampToValueAtTime(0.0001, now + (isErase ? 0.075 : 0.105));
 src.connect(flt); flt.connect(g); g.connect(ctx.destination);
 src.start(now);
 } catch (e) {}
 }

 function sendMottoToCell(s) {
 const CELL_KEY = 'abbey_cell_entries_v1';
 try {
 const raw = localStorage.getItem(CELL_KEY);
 const arr = raw ? JSON.parse(raw) : [];
 if (!Array.isArray(arr)) return false;
 const now = new Date();
 arr.unshift({
 id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
 title: `${s.name} — ${s.motto}`,
 body: `“${s.sub}”\n${s.verse}\n(${s.tradition})`,
 category: 'Passage',
 dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
 hour: now.getHours() < 6 ? 'Lauds' : (now.getHours() < 12 ? 'Terce' : (now.getHours() < 18 ? 'None' : 'Vespers')),
 starred: false
 });
 localStorage.setItem(CELL_KEY, JSON.stringify(arr));
 checkAllUnlocks(true);
 return true;
 } catch (e) { return false; }
 }

 function hexToRgb(hex) {
 const clean = String(hex || '').replace('#', '');
 if (clean.length !== 6) return [224, 168, 38];
 return [
 parseInt(clean.slice(0, 2), 16),
 parseInt(clean.slice(2, 4), 16),
 parseInt(clean.slice(4, 6), 16)
 ];
 }

 function rgbToHsvSV(r, g, b) {
 const rn = r / 255, gn = g / 255, bn = b / 255;
 const mx = Math.max(rn, gn, bn);
 const mn = Math.min(rn, gn, bn);
 const s = mx === 0 ? 0 : (mx - mn) / mx;
 return [s, mx];
 }

 function loadImage(src) {
 if (imgCache[src]) {
 const cached = imgCache[src];
 if (cached.complete && cached.naturalWidth > 0) return Promise.resolve(cached);
 }
 return new Promise((resolve, reject) => {
 const img = new Image();
 img.decoding = 'async';
 img.onload = () => { imgCache[src] = img; resolve(img); };
 img.onerror = () => reject(new Error(`Failed to load ${src}`));
 img.src = src;
 });
 }

 function getClassicSrc(s) {
 return `./assets/illuminated/scriptorium/classic/${s.asset}`;
 }

 function getIlluminatedSrc(s) {
 return `./assets/illuminated/scriptorium/illuminated/${s.asset}`;
 }

 function buildRegionMask(classicImg, illumImg) {
 const W = MASK_SIZE, H = MASK_SIZE;
 const offC = document.createElement('canvas');
 offC.width = W; offC.height = H;
 const cctx = offC.getContext('2d', { willReadFrequently: true });
 cctx.drawImage(classicImg, 0, 0, W, H);
 const cData = cctx.getImageData(0, 0, W, H).data;

 let iData = null;
 if (illumImg) {
 const offI = document.createElement('canvas');
 offI.width = W; offI.height = H;
 const ictx = offI.getContext('2d', { willReadFrequently: true });
 ictx.drawImage(illumImg, 0, 0, W, H);
 iData = ictx.getImageData(0, 0, W, H).data;
 }

 const total = W * H;
 const isWall = new Uint8Array(total);
 for (let i = 0; i < total; i++) {
 const p = i * 4;
 const lum = 0.299 * cData[p] + 0.587 * cData[p + 1] + 0.114 * cData[p + 2];
 if (lum < INK_LUMA_THRESHOLD) isWall[i] = 1;
 }

 // Connected-component labeling (iterative stack — safe on mobile, zero recursion)
 const rawLabels = new Int32Array(total);
 rawLabels.fill(-1);
 const regions = [];
 const stack = [];
 let rawId = 0;
 const keyToRegion = {};

 for (let sy = 0; sy < H; sy++) {
 const rowOff = sy * W;
 for (let sx = 0; sx < W; sx++) {
 const startIdx = rowOff + sx;
 if (isWall[startIdx] || rawLabels[startIdx] !== -1) continue;

 stack.length = 0;
 stack.push(startIdx);
 rawLabels[startIdx] = rawId;

 let count = 0, touchesEdge = false;
 let sumR = 0, sumG = 0, sumB = 0, sumS = 0, sumV = 0;
 let minX = sx, maxX = sx, minY = sy, maxY = sy;

 while (stack.length > 0) {
 const cur = stack.pop();
 count++;
 const cx = cur % W;
 const cy = (cur / W) | 0;
 if (cx === 0 || cy === 0 || cx === W - 1 || cy === H - 1) touchesEdge = true;
 if (cx < minX) minX = cx;
 if (cx > maxX) maxX = cx;
 if (cy < minY) minY = cy;
 if (cy > maxY) maxY = cy;

 if (iData) {
 const ip = cur * 4;
 const ir = iData[ip], ig = iData[ip + 1], ib = iData[ip + 2];
 sumR += ir; sumG += ig; sumB += ib;
 const [sv, vv] = rgbToHsvSV(ir, ig, ib);
 sumS += sv; sumV += vv;
 }

 if (cx > 0 && !isWall[cur - 1] && rawLabels[cur - 1] === -1) { rawLabels[cur - 1] = rawId; stack.push(cur - 1); }
 if (cx < W - 1 && !isWall[cur + 1] && rawLabels[cur + 1] === -1) { rawLabels[cur + 1] = rawId; stack.push(cur + 1); }
 if (cy > 0 && !isWall[cur - W] && rawLabels[cur - W] === -1) { rawLabels[cur - W] = rawId; stack.push(cur - W); }
 if (cy < H - 1 && !isWall[cur + W] && rawLabels[cur + W] === -1) { rawLabels[cur + W] = rawId; stack.push(cur + W); }
 }

 if (!touchesEdge && count >= MIN_REGION_AREA) {
 const avgR = iData ? sumR / count : 240;
 const avgG = iData ? sumG / count : 230;
 const avgB = iData ? sumB / count : 205;
 const avgS = iData ? sumS / count : 0;
 const avgV = iData ? sumV / count : 1;
 const isPreGilded = Boolean(iData && ((avgS >= 0.22 && (avgR - avgB) >= 18) || avgV < 0.72));
 const regIndex = regions.length;
 const key = `m_${regIndex}`;
 const dist = Math.hypot((minX + maxX) / 2 - W / 2, (minY + maxY) / 2 - H / 2);
 const band = Math.min(SUG_ORDER.length - 1, Math.floor((dist / (W * 0.48)) * SUG_ORDER.length));
 const sug = SUG_ORDER[(band + regIndex % 2) % SUG_ORDER.length];
 const rec = { rawId, id: regIndex, key, count, isPreGilded, sug, minX, maxX, minY, maxY };
 regions.push(rec);
 keyToRegion[rawId] = regIndex;
 }
 rawId++;
 }
 }

 // Remap labels to compact region IDs (-1 for wall / ignored / margin)
 const labels = new Int32Array(total);
 labels.fill(-1);
 for (let i = 0; i < total; i++) {
 const rid = rawLabels[i];
 if (rid !== -1 && keyToRegion[rid] !== undefined) {
 labels[i] = keyToRegion[rid];
 }
 }

 // Precompute 1px dilated region lookup so multiply pigment tucks cleanly under ink/gold lines
 const bleedLabels = new Int32Array(labels);
 for (let y = 1; y < H - 1; y++) {
 const row = y * W;
 for (let x = 1; x < W - 1; x++) {
 const i = row + x;
 if (labels[i] !== -1) continue;
 const n = labels[i - 1] !== -1 ? labels[i - 1]
 : labels[i + 1] !== -1 ? labels[i + 1]
 : labels[i - W] !== -1 ? labels[i - W]
 : labels[i + W] !== -1 ? labels[i + W] : -1;
 if (n !== -1) bleedLabels[i] = n;
 }
 }

 return {
 width: W,
 height: H,
 labels,
 bleedLabels,
 regions,
 gildedReady: Boolean(iData)
 };
 }

 function ensurePlateMask(s, needIllum) {
 const cached = maskCache[s.id];
 if (cached && (!needIllum || cached.gildedReady)) return Promise.resolve(cached);
 const reqKey = `${s.id}_${needIllum ? 'i' : 'c'}`;
 if (maskPromises[reqKey]) return maskPromises[reqKey];
 const p = (async () => {
 const classicImg = await loadImage(getClassicSrc(s));
 let illumImg = null;
 if (needIllum) {
 try { illumImg = await loadImage(getIlluminatedSrc(s)); } catch (_) {}
 }
 const built = buildRegionMask(classicImg, illumImg);
 maskCache[s.id] = built;
 delete maskPromises[reqKey];
 return built;
 })().catch((err) => {
 delete maskPromises[reqKey];
 throw err;
 });
 maskPromises[reqKey] = p;
 return p;
 }

 /* Legacy SVG generator retained strictly as offline/error fallback and Chapel preview helper */
 function plateSvg(s, idx) {
 const ink = '#3a2617';
 const rot = (idx * 90) % 360;
 let sh = `<rect class="ms-region" data-r="bg" data-s="woad" x="52" y="52" width="396" height="396" rx="12" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<rect class="ms-region" data-r="frame" data-s="ochre" x="68" y="68" width="364" height="364" rx="8" fill="${EMPTY}" stroke="${ink}" stroke-width="2.4" />`;
 if (s.layout === 'cross') {
 sh += `<circle class="ms-region" data-r="ring" data-s="malachite" cx="250" cy="250" r="142" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<path class="ms-region" data-r="arm" data-s="orpiment" d="M220 82 L280 82 L272 220 L418 212 L418 288 L272 280 L280 418 L220 418 L228 280 L82 288 L82 212 L228 220 Z" fill="${EMPTY}" stroke="${ink}" stroke-width="3.2" />`;
 sh += `<circle class="ms-region" data-r="boss" data-s="vermilion" cx="250" cy="250" r="34" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 } else if (s.layout === 'chirho') {
 sh += `<circle class="ms-region" data-r="halo" data-s="tyrian" cx="250" cy="250" r="150" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<polygon class="ms-region" data-r="x1" data-s="orpiment" points="122,118 164,118 378,382 336,382" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<polygon class="ms-region" data-r="x2" data-s="ochre" points="336,118 378,118 164,382 122,382" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<circle class="ms-region" data-r="boss" data-s="vermilion" cx="250" cy="250" r="32" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 } else if (s.layout === 'tri') {
 sh += `<circle class="ms-region" data-r="t1" data-s="orpiment" cx="250" cy="186" r="74" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="t2" data-s="malachite" cx="196" cy="284" r="74" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="t3" data-s="vermilion" cx="304" cy="284" r="74" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="tc" data-s="tyrian" cx="250" cy="250" r="28" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 } else if (s.layout === 'carpet') {
 sh += `<rect class="ms-region" data-r="q1" data-s="malachite" x="86" y="86" width="152" height="152" rx="6" fill="${EMPTY}" stroke="${ink}" stroke-width="2.6" />`;
 sh += `<rect class="ms-region" data-r="q2" data-s="vermilion" x="262" y="86" width="152" height="152" rx="6" fill="${EMPTY}" stroke="${ink}" stroke-width="2.6" />`;
 sh += `<rect class="ms-region" data-r="q3" data-s="tyrian" x="86" y="262" width="152" height="152" rx="6" fill="${EMPTY}" stroke="${ink}" stroke-width="2.6" />`;
 sh += `<rect class="ms-region" data-r="q4" data-s="ochre" x="262" y="262" width="152" height="152" rx="6" fill="${EMPTY}" stroke="${ink}" stroke-width="2.6" />`;
 sh += `<polygon class="ms-region" data-r="mid" data-s="orpiment" points="250,158 342,250 250,342 158,250" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 } else if (s.layout === 'pillar') {
 sh += `<rect class="ms-region" data-r="l1" data-s="malachite" x="98" y="98" width="84" height="304" rx="14" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<rect class="ms-region" data-r="r1" data-s="ochre" x="318" y="98" width="84" height="304" rx="14" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<rect class="ms-region" data-r="stem" data-s="orpiment" x="200" y="84" width="100" height="332" rx="10" fill="${EMPTY}" stroke="${ink}" stroke-width="3.2" />`;
 sh += `<circle class="ms-region" data-r="boss" data-s="vermilion" cx="250" cy="250" r="32" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 } else if (s.layout === 'diamond') {
 sh += `<circle class="ms-region" data-r="outer" data-s="malachite" cx="250" cy="250" r="154" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<polygon class="ms-region" data-r="d1" data-s="orpiment" points="250,104 396,250 250,396 104,250" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<circle class="ms-region" data-r="d2" data-s="vermilion" cx="250" cy="250" r="58" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="d3" data-s="ochre" cx="250" cy="250" r="22" fill="${EMPTY}" stroke="${ink}" stroke-width="2.5" />`;
 } else if (s.layout === 'chalice') {
 sh += `<circle class="ms-region" data-r="host" data-s="orpiment" cx="250" cy="148" r="46" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<path class="ms-region" data-r="cup" data-s="ochre" d="M170 216 L330 216 Q324 306 250 314 Q176 306 170 216 Z" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<rect class="ms-region" data-r="stem" data-s="orpiment" x="235" y="314" width="30" height="66" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 sh += `<path class="ms-region" data-r="base" data-s="vermilion" d="M168 410 L332 410 L284 380 L216 380 Z" fill="${EMPTY}" stroke="${ink}" stroke-width="2.8" />`;
 } else {
 sh += `<circle class="ms-region" data-r="m1" data-s="malachite" cx="250" cy="250" r="154" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="m2" data-s="tyrian" cx="250" cy="250" r="110" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="m3" data-s="orpiment" cx="250" cy="250" r="64" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<circle class="ms-region" data-r="m4" data-s="vermilion" cx="250" cy="250" r="22" fill="${EMPTY}" stroke="${ink}" stroke-width="2.6" />`;
 }
 const defs = `<defs><linearGradient id="msGoldLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fff0ad"/><stop offset="48%" stop-color="#e0a826"/><stop offset="100%" stop-color="#9e6b14"/></linearGradient></defs>`;
 const corners = `<g transform="rotate(${rot} 250 250)" fill="none" stroke="#8c5828" stroke-width="2.2" opacity="0.72" pointer-events="none"><path d="M58 92 L58 58 L92 58"/><path d="M442 92 L442 58 L408 58"/><path d="M58 408 L58 442 L92 442"/><path d="M442 408 L442 442 L408 442"/></g>`;
 return `${defs}<rect width="500" height="500" fill="#f3e5c5" /><rect x="26" y="26" width="448" height="448" rx="14" fill="none" stroke="${ink}" stroke-width="3" pointer-events="none" />${sh}${corners}`;
 }

 let activePlate = PLATES[0].id, activeMsChapter = 1, activePigment = 'orpiment', msGuide = false, autoMsTimer = null;
 let filterMode = 'all'; // 'all' | 'todo' | 'done'
 let sweeping = false;
 let lastSweepKey = null;
 let renderToken = 0;
 const undoStack = {}, redoStack = {};

 function isMsChUnlocked(ch) {
 if (ch === 1) return true;
 if (ch === 2) return PLATES.slice(0, 12).every(p => appState.platesIlluminated.includes(p.id));
 return PLATES.slice(12, 24).every(p => appState.platesIlluminated.includes(p.id));
 }

 function getUndo(id) { if (!undoStack[id]) undoStack[id] = []; return undoStack[id]; }
 function getRedo(id) { if (!redoStack[id]) redoStack[id] = []; return redoStack[id]; }

 function getActiveRegions(mask, illum) {
 if (!mask) return [];
 return illum ? mask.regions.filter(r => !r.isPreGilded) : mask.regions;
 }

 function isRegionLocked(region, illum) {
 return Boolean(illum && region && region.isPreGilded);
 }

 function renderPigments() {
 const el = document.getElementById('pigmentPalette'); el.innerHTML = '';
 PIGMENTS.forEach(p => {
 const b = document.createElement('button');
 b.type = 'button'; b.className = `swatch${activePigment === p.id ? ' active' : ''}`; b.title = p.name;
 b.style.background = p.id === 'erase' ? `repeating-linear-gradient(45deg, ${EMPTY}, ${EMPTY} 5px, #d7c39c 5px, #d7c39c 10px)` : p.hex;
 b.addEventListener('click', () => {
 activePigment = p.id;
 document.getElementById('activePigmentLabel').textContent = p.name;
 renderPigments(); playChime(523.25, 0.3, 0.02);
 });
 el.appendChild(b);
 });
 }

 function renderMsSelector() {
 const chBar = document.getElementById('msChapterBar');
 if (chBar) {
 chBar.innerHTML = '';
 const unlockedChs = [1, 2, 3].filter(ch => isMsChUnlocked(ch));
 chBar.classList.toggle('hidden', unlockedChs.length <= 1);
 unlockedChs.forEach(ch => {
 const btn = document.createElement('button');
 btn.type = 'button';
 btn.className = `chapter-btn${activeMsChapter === ch ? ' active' : ''}`;
 const doneInCh = PLATES.filter(p => (p.ch || 1) === ch && appState.platesIlluminated.includes(p.id)).length;
 btn.textContent = `Chapter ${['I','II','III'][ch - 1]} (${doneInCh}/12)`;
 btn.addEventListener('click', () => {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 activeMsChapter = ch;
 const first = PLATES.find(p => (p.ch || 1) === ch);
 if (first) activePlate = first.id;
 renderMsSelector(); renderMs(); playChime(587.33, 0.4, 0.02);
 });
 chBar.appendChild(btn);
 });
 }
 const sel = document.getElementById('msSelector'); sel.innerHTML = '';
 PLATES.filter(s => (s.ch || 1) === activeMsChapter).forEach(s => {
 const isDone = appState.platesIlluminated.includes(s.id);
 const fills = appState.plateFills[s.id] || {};
 const count = Object.keys(fills).filter(k => k.startsWith('m_')).length;
 if (filterMode === 'todo' && isDone) return;
 if (filterMode === 'done' && !isDone) return;
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `pill-btn${s.id === activePlate ? ' active' : isDone ? ' done' : ''}`;
 b.textContent = `${s.name}${count && !isDone ? ` (${count})` : ''}`;
 b.addEventListener('click', () => {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 activePlate = s.id; renderMsSelector(); renderMs(); playChime(493.88, 0.4, 0.02);
 });
 sel.appendChild(b);
 });
 }

 function applyRegionPaint(s, ridKey, recordHistory = true) {
 const ss = ensureScriptoriumSettings();
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const prev = appState.plateFills[s.id][ridKey];
 const next = activePigment === 'erase' ? undefined : PHEX[activePigment];
 if (prev === next) return;
 if (recordHistory) {
 getUndo(s.id).push({ rid: ridKey, prev: prev || null, next: next || null });
 redoStack[s.id] = [];
 }
 if (next === undefined) delete appState.plateFills[s.id][ridKey];
 else appState.plateFills[s.id][ridKey] = next;
 ss.strokes = (Number(ss.strokes) || 0) + 1;
 playQuillStroke(activePigment === 'erase');
 saveState();
 renderMs();
 }

 function paintRasterLayers(s, mask, illum) {
 const fillCanvas = document.getElementById('msFillCanvas');
 const overlayCanvas = document.getElementById('msOverlayCanvas');
 if (!fillCanvas || !overlayCanvas || !mask) return { painted: 0, total: 0 };

 const W = mask.width, H = mask.height;
 if (fillCanvas.width !== W || fillCanvas.height !== H) { fillCanvas.width = W; fillCanvas.height = H; }
 if (overlayCanvas.width !== W || overlayCanvas.height !== H) { overlayCanvas.width = W; overlayCanvas.height = H; }

 const fctx = fillCanvas.getContext('2d');
 const octx = overlayCanvas.getContext('2d');
 const fImg = fctx.createImageData(W, H);
 const fd = fImg.data;
 const oImg = octx.createImageData(W, H);
 const od = oImg.data;

 const fills = appState.plateFills[s.id] || {};
 const ss = ensureScriptoriumSettings();
 const regRgb = new Array(mask.regions.length).fill(null);
 const regGold = new Uint8Array(mask.regions.length);
 const regGuideRgb = new Array(mask.regions.length).fill(null);

 let painted = 0;
 let totalActive = 0;

 mask.regions.forEach(r => {
 if (isRegionLocked(r, illum)) return;
 totalActive++;
 const hex = fills[r.key];
 if (hex && hex !== EMPTY) {
 regRgb[r.id] = hexToRgb(hex);
 if (ss.shellGold && hex.toLowerCase() === '#e0a826') regGold[r.id] = 1;
 painted++;
 } else if (msGuide) {
 regGuideRgb[r.id] = hexToRgb(PHEX[r.sug] || EMPTY);
 }
 });

 const totalPx = W * H;
 const bleed = mask.bleedLabels;
 const labels = mask.labels;
 const useGesso = Boolean(ss.gesso);
 const useGold = Boolean(ss.shellGold);

 for (let y = 0; y < H; y++) {
 const row = y * W;
 for (let x = 0; x < W; x++) {
 const i = row + x;
 const bid = bleed[i];
 const p = i * 4;

 if (bid !== -1) {
 const rgb = regRgb[bid];
 if (rgb) {
 fd[p] = rgb[0]; fd[p + 1] = rgb[1]; fd[p + 2] = rgb[2]; fd[p + 3] = 242;
 }
 }

 const rid = labels[i];
 if (rid === -1) continue;

 // Layer 3: Show Guide wash on unpainted active regions
 const guide = regGuideRgb[rid];
 if (guide) {
 od[p] = guide[0]; od[p + 1] = guide[1]; od[p + 2] = guide[2]; od[p + 3] = 84;
 }

 // Layer 3: Shell Gold specular shimmer & Gesso raised bevel on painted regions
 if (regRgb[rid]) {
 if (useGold && regGold[rid]) {
 const diag = (x + y * 0.72) % 44;
 if (diag < 6) {
 od[p] = 255; od[p + 1] = 245; od[p + 2] = 194; od[p + 3] = diag < 2 ? 120 : 62;
 } else if (((x * 13 + y * 29) & 63) === 7) {
 od[p] = 255; od[p + 1] = 248; od[p + 2] = 212; od[p + 3] = 140;
 }
 }
 if (useGesso && x > 1 && y > 1 && x < W - 2 && y < H - 2) {
 const upOut = labels[i - W * 2] !== rid || labels[i - 2] !== rid;
 const dnOut = labels[i + W * 2] !== rid || labels[i + 2] !== rid;
 if (upOut) {
 od[p] = 255; od[p + 1] = 242; od[p + 2] = 210; od[p + 3] = Math.max(od[p + 3], 115);
 } else if (dnOut) {
 od[p] = 28; od[p + 1] = 16; od[p + 2] = 6; od[p + 3] = Math.max(od[p + 3], 110);
 }
 }
 }
 }
 }

 fctx.putImageData(fImg, 0, 0);
 octx.putImageData(oImg, 0, 0);

 return { painted, total: totalActive };
 }

 function updateMetaUI(s, painted, total) {
 const ss = ensureScriptoriumSettings();
 document.getElementById('msTitleLabel').textContent = s.name.toUpperCase();
 document.getElementById('msProgressBadge').textContent = `${painted} / ${total} Regions`;
 const done = (total > 0 && painted === total) || appState.platesIlluminated.includes(s.id);
 const banner = document.getElementById('msCompleteBanner');
 banner.classList.toggle('hidden', !done);
 const leafCard = document.getElementById('msVellumCard');
 if (leafCard) leafCard.classList.toggle('gilded', done && Boolean(ss.shellGold));
 const sealEl = document.getElementById('msSealStamp');
 if (sealEl) sealEl.classList.toggle('hidden', !done);

 if (total > 0 && painted === total) {
 document.getElementById('msMottoText').textContent = s.motto;
 document.getElementById('msMottoSub').textContent = `“${s.sub}”`;
 if (!appState.platesIlluminated.includes(s.id)) {
 appState.platesIlluminated.push(s.id); saveState(); renderMsSelector(); playChord();
 }
 } else if (done) {
 document.getElementById('msMottoText').textContent = s.motto;
 document.getElementById('msMottoSub').textContent = `“${s.sub}”`;
 }

 document.getElementById('msTraditionLabel').textContent = s.tradition.toUpperCase();
 const mode = ss.textMode || 'latin';
 document.querySelectorAll('[data-ms-text]').forEach(b => b.classList.toggle('active', b.getAttribute('data-ms-text') === mode));
 document.getElementById('msNoteText').textContent = mode === 'gloss'
 ? `${s.motto} — “${s.sub}”`
 : (mode === 'verse' ? s.verse : `${s.motto} · ${s.tradition}`);

 document.getElementById('msUndoBtn').disabled = getUndo(s.id).length === 0;
 document.getElementById('msRedoBtn').disabled = getRedo(s.id).length === 0;
 document.getElementById('msGessoBtn').classList.toggle('active', Boolean(ss.gesso));
 document.getElementById('msGessoBtn').textContent = ss.gesso ? 'Gesso: On' : 'Gesso: Off';
 document.getElementById('msGoldLeafBtn').classList.toggle('active', Boolean(ss.shellGold));
 document.getElementById('msGoldLeafBtn').textContent = ss.shellGold ? 'Shell Gold: On' : 'Shell Gold: Off';
 document.querySelectorAll('[data-ms-pace]').forEach(b => b.classList.toggle('active', b.getAttribute('data-ms-pace') === (ss.pace || 'contemplative')));
 document.getElementById('msStatFolios').textContent = String(appState.platesIlluminated.length);
 document.getElementById('msStatStrokes').textContent = String(Number(ss.strokes) || 0);
 }

 function renderSvgFallback(s, idx) {
 const baseImg = document.getElementById('msBaseImg');
 const fillCanvas = document.getElementById('msFillCanvas');
 const overlayCanvas = document.getElementById('msOverlayCanvas');
 const svg = document.getElementById('scriptoriumSvg');
 if (baseImg) baseImg.classList.add('hidden');
 if (fillCanvas) fillCanvas.classList.add('hidden');
 if (overlayCanvas) overlayCanvas.classList.add('hidden');
 if (!svg) return;
 svg.classList.remove('hidden');
 svg.innerHTML = plateSvg(s, idx);
 const regs = svg.querySelectorAll('.ms-region');
 let painted = 0;
 regs.forEach(el => {
 const rid = el.getAttribute('data-r'), sug = el.getAttribute('data-s');
 const hex = appState.plateFills[s.id][rid];
 if (hex && hex !== EMPTY) { el.setAttribute('fill', hex); painted++; }
 else if (msGuide) { el.setAttribute('fill', PHEX[sug] || EMPTY); el.setAttribute('fill-opacity', '0.32'); }
 el.addEventListener('pointerdown', e => { e.preventDefault(); applyRegionPaint(s, rid, true); });
 });
 updateMetaUI(s, painted, regs.length);
 }

 function renderMs() {
 const idx = Math.max(0, PLATES.findIndex(x => x.id === activePlate));
 const s = PLATES[idx] || PLATES[0];
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const illum = isIlluminated();

 const baseImg = document.getElementById('msBaseImg');
 const fillCanvas = document.getElementById('msFillCanvas');
 const overlayCanvas = document.getElementById('msOverlayCanvas');
 const svg = document.getElementById('scriptoriumSvg');

 if (!baseImg || !fillCanvas || !overlayCanvas || !s.asset) {
 renderSvgFallback(s, idx);
 return;
 }

 baseImg.classList.remove('hidden');
 fillCanvas.classList.remove('hidden');
 overlayCanvas.classList.remove('hidden');
 if (svg) svg.classList.add('hidden');

 const desiredSrc = illum ? getIlluminatedSrc(s) : getClassicSrc(s);
 if (baseImg.getAttribute('src') !== desiredSrc) {
 baseImg.setAttribute('src', desiredSrc);
 }
 baseImg.alt = `${s.name} (${illum ? 'Illuminated vellum' : 'Classic line art'})`;

 const cached = maskCache[s.id];
 if (cached && (!illum || cached.gildedReady)) {
 const { painted, total } = paintRasterLayers(s, cached, illum);
 updateMetaUI(s, painted, total);
 return;
 }

 // Clear stale fill while new plate mask builds
 const fctx = fillCanvas.getContext('2d');
 const octx = overlayCanvas.getContext('2d');
 fctx.clearRect(0, 0, fillCanvas.width, fillCanvas.height);
 octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
 updateMetaUI(s, 0, cached ? getActiveRegions(cached, illum).length : 0);

 const myToken = ++renderToken;
 ensurePlateMask(s, illum)
 .then(mask => {
 if (myToken !== renderToken || activePlate !== s.id) return;
 const { painted, total } = paintRasterLayers(s, mask, isIlluminated());
 updateMetaUI(s, painted, total);
 })
 .catch(() => {
 if (myToken !== renderToken || activePlate !== s.id) return;
 renderSvgFallback(s, idx);
 });
 }

 function hitTestMask(e) {
 const fillCanvas = document.getElementById('msFillCanvas');
 const mask = maskCache[activePlate];
 if (!fillCanvas || !mask) return null;
 const rect = fillCanvas.getBoundingClientRect();
 if (!rect.width || !rect.height) return null;
 const x = Math.floor(((e.clientX - rect.left) / rect.width) * mask.width);
 const y = Math.floor(((e.clientY - rect.top) / rect.height) * mask.height);
 if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) return null;
 const rid = mask.labels[y * mask.width + x];
 if (rid === -1) return null;
 const reg = mask.regions[rid];
 if (!reg || isRegionLocked(reg, isIlluminated())) return null;
 return reg;
 }

 const fillCanvasEl = document.getElementById('msFillCanvas');
 if (fillCanvasEl) {
 fillCanvasEl.addEventListener('pointerdown', e => {
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const reg = hitTestMask(e);
 if (!reg) return;
 e.preventDefault();
 sweeping = true;
 lastSweepKey = reg.key;
 applyRegionPaint(s, reg.key, true);
 });
 fillCanvasEl.addEventListener('pointermove', e => {
 if (!sweeping) return;
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const reg = hitTestMask(e);
 if (!reg || reg.key === lastSweepKey) return;
 lastSweepKey = reg.key;
 applyRegionPaint(s, reg.key, true);
 });
 }

 window.addEventListener('pointerup', () => { sweeping = false; lastSweepKey = null; });
 window.addEventListener('pointercancel', () => { sweeping = false; lastSweepKey = null; });

 document.getElementById('msFilterBtn').addEventListener('click', e => {
 filterMode = filterMode === 'all' ? 'todo' : (filterMode === 'todo' ? 'done' : 'all');
 e.target.textContent = `Filter: ${filterMode === 'all' ? 'All' : (filterMode === 'todo' ? 'In Progress' : 'Illuminated')}`;
 renderMsSelector();
 });

 document.getElementById('msUndoBtn').addEventListener('click', () => {
 const u = getUndo(activePlate);
 const step = u.pop();
 if (!step) return;
 getRedo(activePlate).push(step);
 if (!appState.plateFills[activePlate]) appState.plateFills[activePlate] = {};
 if (step.prev) appState.plateFills[activePlate][step.rid] = step.prev;
 else delete appState.plateFills[activePlate][step.rid];
 playQuillStroke(true); saveState(); renderMs();
 });

 document.getElementById('msRedoBtn').addEventListener('click', () => {
 const r = getRedo(activePlate);
 const step = r.pop();
 if (!step) return;
 getUndo(activePlate).push(step);
 if (!appState.plateFills[activePlate]) appState.plateFills[activePlate] = {};
 if (step.next) appState.plateFills[activePlate][step.rid] = step.next;
 else delete appState.plateFills[activePlate][step.rid];
 playQuillStroke(false); saveState(); renderMs();
 });

 document.getElementById('msGessoBtn').addEventListener('click', () => {
 const ss = ensureScriptoriumSettings();
 ss.gesso = !ss.gesso; saveState(); renderMs();
 });

 document.getElementById('msFillMatchBtn').addEventListener('click', () => {
 if (activePigment === 'erase') { showToast('Pick a pigment first to fill matching regions.'); return; }
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const mask = maskCache[s.id];
 if (!mask) return;
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const activeRegs = getActiveRegions(mask, isIlluminated());
 let filled = 0;
 activeRegs.forEach(reg => {
 if (reg.sug === activePigment && !appState.plateFills[s.id][reg.key]) {
 appState.plateFills[s.id][reg.key] = PHEX[activePigment];
 filled++;
 }
 });
 if (filled > 0) {
 ensureScriptoriumSettings().strokes = (Number(ensureScriptoriumSettings().strokes) || 0) + filled;
 playQuillStroke(false);
 saveState(); renderMs();
 showToast(`Filled ${filled} matching region${filled === 1 ? '' : 's'}.`);
 } else {
 showToast('No unpainted matching regions for this pigment.');
 }
 });

 document.getElementById('msGoldLeafBtn').addEventListener('click', () => {
 const ss = ensureScriptoriumSettings();
 ss.shellGold = !ss.shellGold; saveState(); renderMs();
 });

 document.querySelectorAll('[data-ms-text]').forEach(btn => {
 btn.addEventListener('click', () => {
 ensureScriptoriumSettings().textMode = btn.getAttribute('data-ms-text');
 saveState(); renderMs();
 });
 });

 document.querySelectorAll('[data-ms-pace]').forEach(btn => {
 btn.addEventListener('click', () => {
 ensureScriptoriumSettings().pace = btn.getAttribute('data-ms-pace');
 saveState(); renderMs();
 });
 });

 document.getElementById('msSendCellBtn').addEventListener('click', () => {
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 if (sendMottoToCell(s)) {
 showToast(`Sent “${s.motto}” to The Cell.`);
 playChime(659.25, 0.5, 0.02);
 }
 });

 document.getElementById('msGuideBtn').addEventListener('click', e => {
 msGuide = !msGuide; e.target.classList.toggle('active', msGuide);
 e.target.textContent = msGuide ? 'Hide Guide' : 'Show Guide'; renderMs();
 });

 document.getElementById('msAutoBtn').addEventListener('click', () => {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const mask = maskCache[s.id];
 if (!mask) return;
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const ss = ensureScriptoriumSettings();
 const todo = getActiveRegions(mask, isIlluminated()).filter(reg => !appState.plateFills[s.id][reg.key]);
 const delay = PACE_MS[ss.pace] || PACE_MS.slow;
 let i = 0;
 autoMsTimer = setInterval(() => {
 if (i >= todo.length || activePlate !== s.id) { clearInterval(autoMsTimer); autoMsTimer = null; return; }
 const reg = todo[i++];
 const hex = PHEX[reg.sug] || '#e0a826';
 const prev = appState.plateFills[s.id][reg.key] || null;
 if (prev !== hex) {
 getUndo(s.id).push({ rid: reg.key, prev, next: hex });
 redoStack[s.id] = [];
 appState.plateFills[s.id][reg.key] = hex;
 ss.strokes = (Number(ss.strokes) || 0) + 1;
 playQuillStroke(false);
 saveState(); renderMs();
 }
 }, delay);
 });

 document.getElementById('msClearBtn').addEventListener('click', () => {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 appState.plateFills[activePlate] = {};
 undoStack[activePlate] = []; redoStack[activePlate] = [];
 saveState(); renderMs();
 });

 if (window.AbbeyShared) {
 window.AbbeyShared.getScriptoriumPlateList = () => PLATES.map(p => ({ id: p.id, name: p.name }));
 window.AbbeyShared.getScriptoriumPlateSvg = (id) => {
 const idx = PLATES.findIndex(x => x.id === id);
 if (idx === -1) return null;
 const s = PLATES[idx];
 const tmp = document.createElement('div');
 tmp.innerHTML = `<svg viewBox="0 0 500 500">${plateSvg(s, idx)}</svg>`;
 const fills = (appState.plateFills && appState.plateFills[s.id]) || {};
 tmp.querySelectorAll('.ms-region').forEach(el => {
 const rid = el.getAttribute('data-r');
 const sug = el.getAttribute('data-s');
 const hex = fills[rid] || PHEX[sug] || '#e0a826';
 el.setAttribute('fill', hex);
 el.setAttribute('fill-opacity', fills[rid] ? '1' : '0.78');
 });
 return tmp.innerHTML;
 };
 }

 onEnter.scriptorium = () => { renderMsSelector(); renderPigments(); renderMs(); };
 onVisualModeChange(() => { renderMsSelector(); renderMs(); });
 renderMsSelector(); renderPigments(); renderMs();
 }
