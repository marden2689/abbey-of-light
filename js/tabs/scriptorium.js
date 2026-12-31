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
 const MIN_REGION_AREA = Math.round(MASK_SIZE * MASK_SIZE * 0.0012); // ~241px (~0.12% of plate)
 const PACE_MS = { slow: 380, contemplative: 165, brisk: 65 };
 const INSULAR_PALETTE = ['woad', 'vermilion', 'orpiment', 'malachite', 'tyrian', 'ochre'];

 const maskCache = {};    // plateId -> mask object
 const maskPromises = {}; // reqKey -> Promise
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

 /* Cluster regions into Spatial Symmetry Groups via union-find across
  * vertical, horizontal, 180°, and 90°/270° mirror/rotational symmetries. */
 function assignSymmetryGroups(regions, W, H) {
 const n = regions.length;
 if (n === 0) return;
 const parent = Array.from({ length: n }, (_, i) => i);
 const find = (x) => {
 while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
 return x;
 };
 const union = (a, b) => {
 const ra = find(a), rb = find(b);
 if (ra !== rb) parent[rb] = ra;
 };

 const TOL = 0.05;      // 5% normalized centroid tolerance
 const AREA_MIN = 0.65; // ~35% area tolerance

 for (let i = 0; i < n; i++) {
 const ri = regions[i];
 const cxi = ri.cx, cyi = ri.cy, ai = ri.count;
 const targets = [
 [1 - cxi, cyi],      // vertical mirror
 [cxi, 1 - cyi],      // horizontal mirror
 [1 - cxi, 1 - cyi],  // 180° rotational
 [1 - cyi, cxi],      // 90° rotational
 [cyi, 1 - cxi]       // 270° rotational
 ];
 for (let j = i + 1; j < n; j++) {
 const rj = regions[j];
 if (ri.isPreGilded !== rj.isPreGilded) continue;
 const aj = rj.count;
 const ratio = Math.min(ai, aj) / Math.max(ai, aj);
 if (ratio < AREA_MIN) continue;
 let matched = false;
 for (let t = 0; t < targets.length; t++) {
 const d = Math.hypot(rj.cx - targets[t][0], rj.cy - targets[t][1]);
 if (d <= TOL) { matched = true; break; }
 }
 if (matched) union(i, j);
 }
 }

 const groupMap = new Map();
 regions.forEach((r, i) => {
 const root = find(i);
 if (!groupMap.has(root)) groupMap.set(root, []);
 groupMap.get(root).push(r);
 });

 // Sort groups from center outward so neighboring concentric rings contrast in Insular colors
 const groups = Array.from(groupMap.values()).map(members => {
 const avgDist = members.reduce((acc, m) => acc + m.dist, 0) / members.length;
 const avgArea = members.reduce((acc, m) => acc + m.count, 0) / members.length;
 return { members, avgDist, avgArea };
 }).sort((a, b) => (a.avgDist - b.avgDist) || (b.avgArea - a.avgArea));

 groups.forEach((grp, gIdx) => {
 // Rich authentic Insular color cycling across concentric rings/symmetry families
 const sug = INSULAR_PALETTE[gIdx % INSULAR_PALETTE.length];
 grp.members.forEach(m => {
 m.symGroup = gIdx;
 m.sug = sug;
 });
 });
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

 const rawLabels = new Int32Array(total);
 rawLabels.fill(-1);
 const regions = [];
 const stack = [];
 const keyToRegion = {};
 const tinyPixels = []; // absorb tiny noise slivers into adjacent valid regions
 let rawId = 0;

 for (let sy = 0; sy < H; sy++) {
 const rowOff = sy * W;
 for (let sx = 0; sx < W; sx++) {
 const startIdx = rowOff + sx;
 if (isWall[startIdx] || rawLabels[startIdx] !== -1) continue;

 stack.length = 0;
 stack.push(startIdx);
 rawLabels[startIdx] = rawId;

 const compPx = [];
 let count = 0, touchesEdge = false;
 let sumX = 0, sumY = 0;
 let sumR = 0, sumG = 0, sumB = 0, sumS = 0, sumV = 0;
 let minX = sx, maxX = sx, minY = sy, maxY = sy;

 while (stack.length > 0) {
 const cur = stack.pop();
 count++;
 const cx = cur % W;
 const cy = (cur / W) | 0;
 sumX += cx; sumY += cy;
 if (cx === 0 || cy === 0 || cx === W - 1 || cy === H - 1) touchesEdge = true;
 if (cx < minX) minX = cx;
 if (cx > maxX) maxX = cx;
 if (cy < minY) minY = cy;
 if (cy > maxY) maxY = cy;

 if (count <= MIN_REGION_AREA) compPx.push(cur);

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
 const normCx = (sumX / count) / W;
 const normCy = (sumY / count) / H;
 const dist = Math.hypot(normCx - 0.5, normCy - 0.5);
 regions.push({
 rawId, id: regIndex, key: `m_${regIndex}`, count,
 isPreGilded, cx: normCx, cy: normCy, dist,
 symGroup: regIndex, sug: INSULAR_PALETTE[regIndex % INSULAR_PALETTE.length],
 minX, maxX, minY, maxY
 });
 keyToRegion[rawId] = regIndex;
 } else if (!touchesEdge && count > 0) {
 for (let k = 0; k < compPx.length; k++) tinyPixels.push(compPx[k]);
 }
 rawId++;
 }
 }

 // Compute cohesive Spatial Symmetry Groups across all valid regions
 assignSymmetryGroups(regions, W, H);

 // Remap labels to compact region IDs (-1 for wall / margin / noise)
 const labels = new Int32Array(total);
 labels.fill(-1);
 for (let i = 0; i < total; i++) {
 const rid = rawLabels[i];
 if (rid !== -1 && keyToRegion[rid] !== undefined) {
 labels[i] = keyToRegion[rid];
 }
 }

 // Absorb tiny noise slivers into nearest valid neighbor region (2px radius check)
 for (let k = 0; k < tinyPixels.length; k++) {
 const idx = tinyPixels[k];
 const tx = idx % W, ty = (idx / W) | 0;
 let found = -1;
 for (let dy = -2; dy <= 2 && found === -1; dy++) {
 const ny = ty + dy;
 if (ny < 0 || ny >= H) continue;
 for (let dx = -2; dx <= 2; dx++) {
 const nx = tx + dx;
 if (nx < 0 || nx >= W) continue;
 const nr = labels[ny * W + nx];
 if (nr !== -1) { found = nr; break; }
 }
 }
 if (found !== -1) labels[idx] = found;
 }

 // 2-pass outward dilation (2px) so multiply pigments tuck cleanly under ink & gold dividers
 let src = new Int32Array(labels);
 let dst = new Int32Array(labels);
 for (let pass = 0; pass < 2; pass++) {
 dst.set(src);
 for (let y = 1; y < H - 1; y++) {
 const row = y * W;
 for (let x = 1; x < W - 1; x++) {
 const i = row + x;
 if (src[i] !== -1) continue;
 const n = src[i - 1] !== -1 ? src[i - 1]
 : src[i + 1] !== -1 ? src[i + 1]
 : src[i - W] !== -1 ? src[i - W]
 : src[i + W] !== -1 ? src[i + W] : -1;
 if (n !== -1) dst[i] = n;
 }
 }
 const tmp = src; src = dst; dst = tmp;
 }
 const bleedLabels = src;

 // Precompute subtle border proximity (1–3px from compartment edge) for tempera edge-darkening
 const borderShade = new Uint8Array(total);
 for (let y = 2; y < H - 2; y++) {
 const row = y * W;
 for (let x = 2; x < W - 2; x++) {
 const i = row + x;
 const rid = labels[i];
 if (rid === -1) continue;
 if (labels[i - 1] !== rid || labels[i + 1] !== rid || labels[i - W] !== rid || labels[i + W] !== rid) {
 borderShade[i] = 2;
 } else if (labels[i - 2] !== rid || labels[i + 2] !== rid || labels[i - W * 2] !== rid || labels[i + W * 2] !== rid) {
 borderShade[i] = 1;
 }
 }
 }

 return {
 width: W,
 height: H,
 labels,
 bleedLabels,
 borderShade,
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

 /* Legacy SVG fallback retained for offline error recovery & Chapel preview helper */
 function plateSvg(s, idx) {
 const ink = '#3a2617';
 const rot = (idx * 90) % 360;
 let sh = `<rect class="ms-region" data-r="bg" data-s="woad" x="52" y="52" width="396" height="396" rx="12" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<rect class="ms-region" data-r="frame" data-s="ochre" x="68" y="68" width="364" height="364" rx="8" fill="${EMPTY}" stroke="${ink}" stroke-width="2.4" />`;
 if (s.layout === 'cross') {
 sh += `<circle class="ms-region" data-r="ring" data-s="malachite" cx="250" cy="250" r="142" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 sh += `<path class="ms-region" data-r="arm" data-s="orpiment" d="M220 82 L280 82 L272 220 L418 212 L418 288 L272 280 L280 418 L220 418 L228 280 L82 288 L82 212 L228 220 Z" fill="${EMPTY}" stroke="${ink}" stroke-width="3.2" />`;
 sh += `<circle class="ms-region" data-r="boss" data-s="vermilion" cx="250" cy="250" r="34" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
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
 let fillMatchMode = false;
 let filterMode = 'all';
 let sweeping = false;
 let lastSweepKey = null;
 let renderToken = 0;

 // 1x / 2x Zoom + single-finger pan state
 let msZoom = 1, msPanX = 0, msPanY = 0;
 let dragActive = false, dragMoved = false, dragStartX = 0, dragStartY = 0, panStartX = 0, panStartY = 0;

 const undoStack = {}, redoStack = {};
 function getUndo(id) { if (!undoStack[id]) undoStack[id] = []; return undoStack[id]; }
 function getRedo(id) { if (!redoStack[id]) redoStack[id] = []; return redoStack[id]; }

 function isMsChUnlocked(ch) {
 if (ch === 1) return true;
 if (ch === 2) return PLATES.slice(0, 12).every(p => appState.platesIlluminated.includes(p.id));
 return PLATES.slice(12, 24).every(p => appState.platesIlluminated.includes(p.id));
 }

 function getActiveRegions(mask, illum) {
 if (!mask) return [];
 return illum ? mask.regions.filter(r => !r.isPreGilded) : mask.regions;
 }

 function isRegionLocked(region, illum) {
 return Boolean(illum && region && region.isPreGilded);
 }

 function applyZoomTransform() {
 const inner = document.getElementById('msZoomInner');
 const card = document.getElementById('msVellumCard');
 if (!inner || !card) return;
 if (msZoom <= 1) {
 msPanX = 0; msPanY = 0;
 inner.style.transform = 'translate(0px, 0px) scale(1)';
 } else {
 const rect = card.getBoundingClientRect();
 const maxX = Math.max(0, (rect.width * (msZoom - 1)) / 2);
 const maxY = Math.max(0, (rect.height * (msZoom - 1)) / 2);
 msPanX = Math.max(-maxX, Math.min(maxX, msPanX));
 msPanY = Math.max(-maxY, Math.min(maxY, msPanY));
 inner.style.transform = `translate(${msPanX.toFixed(1)}px, ${msPanY.toFixed(1)}px) scale(${msZoom})`;
 }
 const zb = document.getElementById('msZoomBtn');
 if (zb) {
 zb.classList.toggle('active', msZoom > 1);
 zb.textContent = msZoom > 1 ? 'Zoom: 2×' : 'Zoom: 1×';
 }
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
 msZoom = 1; applyZoomTransform();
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
 activePlate = s.id; msZoom = 1; applyZoomTransform();
 renderMsSelector(); renderMs(); playChime(493.88, 0.4, 0.02);
 });
 sel.appendChild(b);
 });
 }

 function applyRegionBatch(s, regs, recordHistory = true) {
 if (!regs || regs.length === 0) return;
 const ss = ensureScriptoriumSettings();
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const next = activePigment === 'erase' ? undefined : PHEX[activePigment];
 const changes = [];
 regs.forEach(reg => {
 const prev = appState.plateFills[s.id][reg.key];
 if (prev === next) return;
 changes.push({ rid: reg.key, prev: prev || null, next: next || null });
 if (next === undefined) delete appState.plateFills[s.id][reg.key];
 else appState.plateFills[s.id][reg.key] = next;
 });
 if (changes.length === 0) return;
 if (recordHistory) {
 getUndo(s.id).push(changes);
 redoStack[s.id] = [];
 }
 ss.strokes = (Number(ss.strokes) || 0) + changes.length;
 playQuillStroke(activePigment === 'erase');
 saveState();
 renderMs();
 }

 function applyTapToRegion(s, reg) {
 const mask = maskCache[s.id];
 if (fillMatchMode && mask) {
 const illum = isIlluminated();
 const peers = getActiveRegions(mask, illum).filter(r => r.symGroup === reg.symGroup);
 applyRegionBatch(s, peers.length ? peers : [reg], true);
 } else {
 applyRegionBatch(s, [reg], true);
 }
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

 const bleed = mask.bleedLabels;
 const labels = mask.labels;
 const bShade = mask.borderShade;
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
 // Hand-painted medieval tempera modulation: soft edge darkening + gentle parchment grain
 const n = (((x * 37 + y * 17) ^ (x * 13 - y * 29)) & 15) - 7; // -7..+8
 const edge = bShade[i]; // 0 interior, 1 near edge, 2 right at border
 const shade = edge === 2 ? -14 : (edge === 1 ? -6 : 0);
 const r = Math.max(0, Math.min(255, rgb[0] + n + shade));
 const g = Math.max(0, Math.min(255, rgb[1] + n + shade));
 const b = Math.max(0, Math.min(255, rgb[2] + (n >> 1) + shade));
 const alpha = 224 + (n & 15); // ~0.88 - 0.94 alpha so vellum fiber shows through
 fd[p] = r; fd[p + 1] = g; fd[p + 2] = b; fd[p + 3] = Math.min(240, alpha);
 }
 }

 const rid = labels[i];
 if (rid === -1) continue;

 const guide = regGuideRgb[rid];
 if (guide) {
 od[p] = guide[0]; od[p + 1] = guide[1]; od[p + 2] = guide[2]; od[p + 3] = 84;
 }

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
 const fmBtn = document.getElementById('msFillMatchBtn');
 if (fmBtn) {
 fmBtn.classList.toggle('active', fillMatchMode);
 fmBtn.textContent = fillMatchMode ? 'Fill Matching: On' : 'Fill Matching: Off';
 }
 document.querySelectorAll('[data-ms-pace]').forEach(b => b.classList.toggle('active', b.getAttribute('data-ms-pace') === (ss.pace || 'contemplative')));
 document.getElementById('msStatFolios').textContent = String(appState.platesIlluminated.length);
 document.getElementById('msStatStrokes').textContent = String(Number(ss.strokes) || 0);
 applyZoomTransform();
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
 el.addEventListener('pointerdown', e => {
 e.preventDefault();
 applyRegionBatch(s, [{ key: rid }], true);
 });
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

 /* Forgiving mobile hit-test: exact pixel first, then concentric rings up to 20 CSS px
  * prioritizing UNFILLED paintable compartments over already-filled ones. */
 function hitTestMask(e) {
 const fillCanvas = document.getElementById('msFillCanvas');
 const mask = maskCache[activePlate];
 if (!fillCanvas || !mask) return null;
 const rect = fillCanvas.getBoundingClientRect();
 if (!rect.width || !rect.height) return null;
 const x0 = Math.floor(((e.clientX - rect.left) / rect.width) * mask.width);
 const y0 = Math.floor(((e.clientY - rect.top) / rect.height) * mask.height);
 const illum = isIlluminated();
 const fills = appState.plateFills[activePlate] || {};

 const checkPixel = (x, y) => {
 if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) return null;
 const rid = mask.labels[y * mask.width + x];
 if (rid === -1) return null;
 const reg = mask.regions[rid];
 if (!reg || isRegionLocked(reg, illum)) return null;
 return reg;
 };

 const exact = checkPixel(x0, y0);
 if (exact) return exact;

 const maxR = Math.min(36, Math.max(4, Math.round((20 / rect.width) * mask.width)));
 let bestFilled = null;
 for (let r = 1; r <= maxR; r++) {
 const steps = Math.max(8, Math.round(r * 6));
 for (let k = 0; k < steps; k++) {
 const ang = (k / steps) * Math.PI * 2;
 const reg = checkPixel(Math.round(x0 + Math.cos(ang) * r), Math.round(y0 + Math.sin(ang) * r));
 if (!reg) continue;
 if (!fills[reg.key]) return reg; // prioritize unfilled nearby region!
 if (!bestFilled) bestFilled = reg;
 }
 if (bestFilled && r >= 6) return bestFilled;
 }
 return bestFilled;
 }

 const fillCanvasEl = document.getElementById('msFillCanvas');
 if (fillCanvasEl) {
 fillCanvasEl.addEventListener('pointerdown', e => {
 e.preventDefault();
 if (msZoom > 1) {
 dragActive = true;
 dragMoved = false;
 dragStartX = e.clientX;
 dragStartY = e.clientY;
 panStartX = msPanX;
 panStartY = msPanY;
 return;
 }
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const reg = hitTestMask(e);
 if (!reg) return;
 sweeping = true;
 lastSweepKey = reg.key;
 applyTapToRegion(s, reg);
 });
 fillCanvasEl.addEventListener('pointermove', e => {
 if (dragActive && msZoom > 1) {
 const dx = e.clientX - dragStartX;
 const dy = e.clientY - dragStartY;
 if (Math.hypot(dx, dy) > 7) dragMoved = true;
 if (dragMoved) {
 msPanX = panStartX + dx;
 msPanY = panStartY + dy;
 applyZoomTransform();
 }
 return;
 }
 if (!sweeping) return;
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const reg = hitTestMask(e);
 if (!reg || reg.key === lastSweepKey) return;
 lastSweepKey = reg.key;
 applyTapToRegion(s, reg);
 });
 fillCanvasEl.addEventListener('pointerup', e => {
 if (dragActive && msZoom > 1) {
 const wasTap = !dragMoved;
 dragActive = false;
 if (wasTap) {
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const reg = hitTestMask(e);
 if (reg) applyTapToRegion(s, reg);
 }
 }
 sweeping = false;
 lastSweepKey = null;
 });
 }

 window.addEventListener('pointerup', () => { sweeping = false; dragActive = false; lastSweepKey = null; });
 window.addEventListener('pointercancel', () => { sweeping = false; dragActive = false; lastSweepKey = null; });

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
 const items = Array.isArray(step) ? step : [step];
 items.forEach(it => {
 if (it.prev) appState.plateFills[activePlate][it.rid] = it.prev;
 else delete appState.plateFills[activePlate][it.rid];
 });
 playQuillStroke(true); saveState(); renderMs();
 });

 document.getElementById('msRedoBtn').addEventListener('click', () => {
 const r = getRedo(activePlate);
 const step = r.pop();
 if (!step) return;
 getUndo(activePlate).push(step);
 if (!appState.plateFills[activePlate]) appState.plateFills[activePlate] = {};
 const items = Array.isArray(step) ? step : [step];
 items.forEach(it => {
 if (it.next) appState.plateFills[activePlate][it.rid] = it.next;
 else delete appState.plateFills[activePlate][it.rid];
 });
 playQuillStroke(false); saveState(); renderMs();
 });

 document.getElementById('msGessoBtn').addEventListener('click', () => {
 const ss = ensureScriptoriumSettings();
 ss.gesso = !ss.gesso; saveState(); renderMs();
 });

 document.getElementById('msFillMatchBtn').addEventListener('click', () => {
 fillMatchMode = !fillMatchMode;
 updateMetaUI(
 PLATES.find(x => x.id === activePlate) || PLATES[0],
 Object.keys(appState.plateFills[activePlate] || {}).filter(k => k.startsWith('m_')).length,
 maskCache[activePlate] ? getActiveRegions(maskCache[activePlate], isIlluminated()).length : 0
 );
 showToast(fillMatchMode ? 'Fill Matching On: tap fills symmetrical counterparts.' : 'Fill Matching Off: tap paints a single region.');
 renderMs();
 });

 const zoomBtn = document.getElementById('msZoomBtn');
 if (zoomBtn) {
 zoomBtn.addEventListener('click', () => {
 msZoom = msZoom > 1 ? 1 : 2;
 if (msZoom === 1) { msPanX = 0; msPanY = 0; }
 applyZoomTransform();
 });
 }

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

 /* Symmetrical Auto-Illuminate: paints one cohesive Insular pigment per Symmetry Group */
 document.getElementById('msAutoBtn').addEventListener('click', () => {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const mask = maskCache[s.id];
 if (!mask) return;
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const ss = ensureScriptoriumSettings();
 const active = getActiveRegions(mask, isIlluminated()).filter(reg => !appState.plateFills[s.id][reg.key]);
 // Group remaining unpainted regions by Symmetry Group so each ring/quadrant paints cohesively
 const byGroup = new Map();
 active.forEach(reg => {
 if (!byGroup.has(reg.symGroup)) byGroup.set(reg.symGroup, []);
 byGroup.get(reg.symGroup).push(reg);
 });
 const groupQueue = Array.from(byGroup.values());
 const delay = Math.max(120, PACE_MS[ss.pace] || PACE_MS.slow);
 let i = 0;
 autoMsTimer = setInterval(() => {
 if (i >= groupQueue.length || activePlate !== s.id) { clearInterval(autoMsTimer); autoMsTimer = null; return; }
 const grp = groupQueue[i++];
 const hex = PHEX[grp[0].sug] || '#e0a826';
 const changes = [];
 grp.forEach(reg => {
 const prev = appState.plateFills[s.id][reg.key] || null;
 if (prev !== hex) {
 changes.push({ rid: reg.key, prev, next: hex });
 appState.plateFills[s.id][reg.key] = hex;
 }
 });
 if (changes.length > 0) {
 getUndo(s.id).push(changes);
 redoStack[s.id] = [];
 ss.strokes = (Number(ss.strokes) || 0) + changes.length;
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
