import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { chimesEnabled, ensureAudio, playChime, playChord } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { PIGMENTS, PHEX, PLATES } from '../data/plates-data.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { buildBlindSealSvg, drawBlindSealOnCanvas } from '../core/blind-seal.js';
import { saveIlluminationSnapshot, downloadIlluminationPng } from '../core/illuminations-store.js';

/* ============================================================
 * 6. TAB 4 — THE SCRIPTORIUM (36 PAIRED PLATES + REGION ID MASK)
 *    Dual-Mode Exception (ASSET_MANIFEST.md):
 *    - scriptorium/classic/*.webp serves Classic Mode AND doubles
 *      as the hidden offscreen connected-component Region ID mask.
 *    - scriptorium/illuminated/*.webp serves Illuminated Mode AND
 *      is sampled (2px-eroded core) to auto-lock genuine gold leaf.
 * ============================================================ */
 export function initScriptorium() {
 const EMPTY = '#efe1c1';
 const MASK_SIZE = 448;
 const INK_LUMA_THRESHOLD = 155; // keeps iron-gall ink crisp without choking narrow 4-8px channels
 const MIN_REGION_AREA = 2;      // preserves tiny corner knot eyelets & narrow wedges; 1px specks absorb into neighbors
 const PACE_MS = { slow: 380, contemplative: 165, brisk: 65 };
 // Strictly the 5 saturated core Insular pigments (excludes Swatch #6 Ochre & Swatch #7 Cream/White)
 const AUTO_PALETTE = ['woad', 'vermilion', 'orpiment', 'malachite', 'tyrian'];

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

 function isPaleHighlight(hex) {
 if (!hex || hex.toLowerCase() === EMPTY.toLowerCase()) return false;
 const [r, g, b] = hexToRgb(hex);
 return (0.299 * r + 0.587 * g + 0.114 * b) > 215;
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

 /* True 4-way Dihedral (D4) symmetry clustering — folds every centroid into the
  * canonical octant around (0.5, 0.5), unifying all 8 symmetries of the square
  * (H/V mirrors, 90°/180°/270° rotations, and both diagonal reflections). */
 function foldD4(cx, cy) {
 const dx = Math.abs(cx - 0.5);
 const dy = Math.abs(cy - 0.5);
 return [Math.max(dx, dy), Math.min(dx, dy)];
 }

 function assignSymmetryGroups(regions) {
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

 const OCTANT_TOL = 0.036; // folded octant centroid tolerance
 const AREA_RATIO = 0.62;  // ~38% D4 area tolerance
 const RADIAL_TOL = 0.035; // N-fold radial distance tolerance
 const RADIAL_AREA = 0.80; // ~20% N-fold area tolerance

 for (let i = 0; i < n; i++) {
 const ri = regions[i];
 const fi = foldD4(ri.cx, ri.cy);
 const ai = ri.count;
 for (let j = i + 1; j < n; j++) {
 const rj = regions[j];
 if (ri.isPreGilded !== rj.isPreGilded) continue;
 const aj = rj.count;
 const ratio = Math.min(ai, aj) / Math.max(ai, aj);
 const fj = foldD4(rj.cx, rj.cy);
 const d4Match = ratio >= AREA_RATIO && Math.hypot(fi[0] - fj[0], fi[1] - fj[1]) <= OCTANT_TOL;
 const radialMatch = ratio >= RADIAL_AREA && Math.abs(ri.dist - rj.dist) <= RADIAL_TOL;
 if (d4Match || radialMatch) {
 union(i, j);
 }
 }
 }

 const groupMap = new Map();
 regions.forEach((r, i) => {
 const root = find(i);
 if (!groupMap.has(root)) groupMap.set(root, []);
 groupMap.get(root).push(r);
 });

 // Order center-outward (tie-break by descending area) across the 5 rich Insular pigments
 const groups = Array.from(groupMap.values()).map(members => {
 const avgDist = members.reduce((acc, m) => acc + m.dist, 0) / members.length;
 const avgArea = members.reduce((acc, m) => acc + m.count, 0) / members.length;
 return { members, avgDist, avgArea };
 }).sort((a, b) => (a.avgDist - b.avgDist) || (b.avgArea - a.avgArea));

 groups.forEach((grp, gIdx) => {
 const sug = AUTO_PALETTE[gIdx % AUTO_PALETTE.length];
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
 const tinyPixels = []; // sub-15px noise speckles absorbed into adjacent paintable region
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
 let minX = sx, maxX = sx, minY = sy, maxY = sy;

 while (stack.length > 0) {
 const cur = stack.pop();
 count++;
 compPx.push(cur);
 const cx = cur % W;
 const cy = (cur / W) | 0;
 sumX += cx; sumY += cy;
 if (cx === 0 || cy === 0 || cx === W - 1 || cy === H - 1) touchesEdge = true;
 if (cx < minX) minX = cx;
 if (cx > maxX) maxX = cx;
 if (cy < minY) minY = cy;
 if (cy > maxY) maxY = cy;

 if (cx > 0 && !isWall[cur - 1] && rawLabels[cur - 1] === -1) { rawLabels[cur - 1] = rawId; stack.push(cur - 1); }
 if (cx < W - 1 && !isWall[cur + 1] && rawLabels[cur + 1] === -1) { rawLabels[cur + 1] = rawId; stack.push(cur + 1); }
 if (cy > 0 && !isWall[cur - W] && rawLabels[cur - W] === -1) { rawLabels[cur - W] = rawId; stack.push(cur - W); }
 if (cy < H - 1 && !isWall[cur + W] && rawLabels[cur + W] === -1) { rawLabels[cur + W] = rawId; stack.push(cur + W); }
 }

 if (!touchesEdge && count >= MIN_REGION_AREA) {
 // Sample 2px-eroded interior core against illuminated plate; when a region is too narrow
 // for 2px erosion (<5 core px), fall back to its brightest 35% pixels. Unlock any region
 // holding bright low-saturation cream vellum (paleFrac >= 0.16 or V>0.78 & S<0.24).
 let isPreGilded = false;
 if (iData) {
 const allSamples = [];
 const coreSamples = [];
 let paleCount = 0;
 for (let k = 0; k < compPx.length; k++) {
 const cur = compPx[k];
 const cx = cur % W, cy = (cur / W) | 0;
 const ip = cur * 4;
 const ir = iData[ip], ig = iData[ip + 1], ib = iData[ip + 2];
 const [svv, vvv] = rgbToHsvSV(ir, ig, ib);
 const lum = 0.299 * ir + 0.587 * ig + 0.114 * ib;
 const rb = ir - ib;
 if (vvv > 0.78 && svv < 0.22) paleCount++;
 allSamples.push([lum, svv, vvv, rb]);
 if (cx >= 2 && cx < W - 2 && cy >= 2 && cy < H - 2) {
 if (rawLabels[cur - 1] === rawId && rawLabels[cur + 1] === rawId &&
     rawLabels[cur - W] === rawId && rawLabels[cur + W] === rawId &&
     rawLabels[cur - 2] === rawId && rawLabels[cur + 2] === rawId &&
     rawLabels[cur - W * 2] === rawId && rawLabels[cur + W * 2] === rawId) {
 coreSamples.push([lum, svv, vvv, rb]);
 }
 }
 }
 let samp = coreSamples;
 if (coreSamples.length < 5) {
 allSamples.sort((a, b) => b[0] - a[0]);
 samp = allSamples.slice(0, Math.max(1, Math.floor(allSamples.length * 0.35)));
 }
 let ss = 0, sv = 0, srb = 0;
 for (let k = 0; k < samp.length; k++) { ss += samp[k][1]; sv += samp[k][2]; srb += samp[k][3]; }
 const avgS = ss / samp.length;
 const avgV = sv / samp.length;
 const avgRB = srb / samp.length;
 const paleFrac = paleCount / count;
 isPreGilded = (paleFrac >= 0.12 || (avgV > 0.76 && avgS < 0.30))
 ? false
 : ((avgS >= 0.34 && avgRB >= 78) || (avgV < 0.62 && avgS >= 0.22 && avgRB >= 42));
 }

 const regIndex = regions.length;
 const normCx = (sumX / count) / W;
 const normCy = (sumY / count) / H;
 const dist = Math.hypot(normCx - 0.5, normCy - 0.5);
 regions.push({
 rawId, id: regIndex, key: `m_${regIndex}`, count,
 isPreGilded, cx: normCx, cy: normCy, dist,
 symGroup: regIndex, sug: AUTO_PALETTE[regIndex % AUTO_PALETTE.length],
 minX, maxX, minY, maxY
 });
 keyToRegion[rawId] = regIndex;
 } else if (!touchesEdge && count > 0) {
 for (let k = 0; k < compPx.length; k++) tinyPixels.push(compPx[k]);
 }
 rawId++;
 }
 }

 // Compute D4 Symmetry Groups across all valid regions
 assignSymmetryGroups(regions);

 // Remap labels to compact region IDs (-1 for wall / margin / noise)
 const labels = new Int32Array(total);
 labels.fill(-1);
 for (let i = 0; i < total; i++) {
 const rid = rawLabels[i];
 if (rid !== -1 && keyToRegion[rid] !== undefined) {
 labels[i] = keyToRegion[rid];
 }
 }

 // Absorb sub-15px noise speckles into nearest valid neighbor region (2px search)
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

 // Border proximity (1–2px from compartment edge) for soft tempera edge-darkening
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

 return { width: W, height: H, labels, bleedLabels, borderShade, regions, gildedReady: Boolean(iData) };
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

 /* Legacy SVG fallback retained strictly for offline/error recovery */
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

 // 1x / 2x / 3x Zoom + pan (single-finger when zoomed, two-finger anytime)
 let msZoom = 1, msPanX = 0, msPanY = 0;
 let dragActive = false, dragMoved = false, dragStartX = 0, dragStartY = 0, panStartX = 0, panStartY = 0;
 let twoFingerPan = false, twoStartX = 0, twoStartY = 0;
 let isFullscreen = false;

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
 ['msZoomBtn', 'msFsZoomBtn'].forEach(id => {
 const zb = document.getElementById(id);
 if (!zb) return;
 zb.classList.toggle('active', msZoom > 1);
 zb.textContent = `Zoom: ${msZoom}×`;
 });
 }

 function cycleZoom() {
 msZoom = msZoom === 1 ? 2 : (msZoom === 2 ? 3 : 1);
 if (msZoom === 1) { msPanX = 0; msPanY = 0; }
 applyZoomTransform();
 }

 function setFullscreen(next) {
 const ws = document.getElementById('msWorkspace');
 if (!ws) return;
 isFullscreen = Boolean(next);
 ws.classList.toggle('is-fullscreen', isFullscreen);
 document.body.classList.toggle('abbey-fs-locked', isFullscreen || Boolean(document.querySelector('.abbey-workspace.is-fullscreen')));
 if (!isFullscreen) {
 msZoom = 1; msPanX = 0; msPanY = 0;
 }
 requestAnimationFrame(() => applyZoomTransform());
 }

 function renderPaletteInto(el) {
 if (!el) return;
 el.innerHTML = '';
 PIGMENTS.forEach(p => {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `swatch${activePigment === p.id ? ' active' : ''}`;
 b.title = p.name;
 b.setAttribute('aria-label', p.name);
 b.style.background = p.id === 'erase'
 ? `repeating-linear-gradient(45deg, ${EMPTY}, ${EMPTY} 5px, #d7c39c 5px, #d7c39c 10px)`
 : p.hex;
 b.addEventListener('click', () => {
 activePigment = p.id;
 document.getElementById('activePigmentLabel').textContent = p.name;
 renderPigments();
 playChime(523.25, 0.3, 0.02);
 });
 el.appendChild(b);
 });
 }

 function renderPigments() {
 renderPaletteInto(document.getElementById('pigmentPalette'));
 renderPaletteInto(document.getElementById('msFsPalette'));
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
 const peers = getActiveRegions(mask, isIlluminated()).filter(r => r.symGroup === reg.symGroup);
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
 const regIsWhite = new Uint8Array(mask.regions.length);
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
 if (isPaleHighlight(hex)) regIsWhite[r.id] = 1;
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
 if (rgb && !regIsWhite[bid]) {
 const n = (((x * 37 + y * 17) ^ (x * 13 - y * 29)) & 15) - 7;
 const edge = bShade[i];
 const shade = edge === 2 ? -14 : (edge === 1 ? -6 : 0);
 fd[p] = Math.max(0, Math.min(255, rgb[0] + n + shade));
 fd[p + 1] = Math.max(0, Math.min(255, rgb[1] + n + shade));
 fd[p + 2] = Math.max(0, Math.min(255, rgb[2] + (n >> 1) + shade));
 fd[p + 3] = Math.min(240, 224 + (n & 15));
 }
 }

 const rid = labels[i];
 if (rid === -1) continue;

 // Deliberate pale/white pigment renders via source-over (~0.75 opacity) on overlay layer
 if (regRgb[rid] && regIsWhite[rid]) {
 const wrgb = regRgb[rid];
 od[p] = wrgb[0]; od[p + 1] = wrgb[1]; od[p + 2] = wrgb[2]; od[p + 3] = 191;
 }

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
 const pct = total > 0 ? Math.round((painted / total) * 100) : 0;
 document.getElementById('msTitleLabel').textContent = s.name.toUpperCase();
 document.getElementById('msProgressBadge').textContent = `${painted} / ${total} Regions`;
 const fsTitle = document.getElementById('msFsTitle');
 if (fsTitle) fsTitle.textContent = s.name.toUpperCase();
 const fsPct = document.getElementById('msFsPct');
 if (fsPct) fsPct.textContent = `${pct}%`;

 const allPainted = total > 0 && painted === total;
 const banner = document.getElementById('msCompleteBanner');
 banner.classList.toggle('hidden', !allPainted);
 const leafCard = document.getElementById('msVellumCard');
 if (leafCard) leafCard.classList.toggle('gilded', allPainted && Boolean(ss.shellGold));
 const sealEl = document.getElementById('msSealStamp');
 if (sealEl) {
 if (!sealEl.dataset.blindReady) {
 sealEl.innerHTML = buildBlindSealSvg();
 sealEl.dataset.blindReady = '1';
 }
 sealEl.classList.toggle('hidden', !allPainted);
 }

 if (allPainted) {
 document.getElementById('msMottoText').textContent = s.motto;
 document.getElementById('msMottoSub').textContent = `“${s.sub}”`;
 if (!appState.platesIlluminated.includes(s.id)) {
 appState.platesIlluminated.push(s.id); saveState(); renderMsSelector(); playChord();
 }
 }

 document.getElementById('msTraditionLabel').textContent = s.tradition.toUpperCase();
 const mode = ss.textMode || 'latin';
 document.querySelectorAll('[data-ms-text]').forEach(b => b.classList.toggle('active', b.getAttribute('data-ms-text') === mode));
 document.getElementById('msNoteText').textContent = mode === 'gloss'
 ? `${s.motto} — “${s.sub}”`
 : (mode === 'verse' ? s.verse : `${s.motto} · ${s.tradition}`);

 const noUndo = getUndo(s.id).length === 0;
 document.getElementById('msUndoBtn').disabled = noUndo;
 const fsUndo = document.getElementById('msFsUndoBtn');
 if (fsUndo) fsUndo.disabled = noUndo;
 document.getElementById('msRedoBtn').disabled = getRedo(s.id).length === 0;

 document.getElementById('msGessoBtn').classList.toggle('active', Boolean(ss.gesso));
 document.getElementById('msGessoBtn').textContent = ss.gesso ? 'Gesso: On' : 'Gesso: Off';
 const fsGesso = document.getElementById('msFsGessoBtn');
 if (fsGesso) fsGesso.classList.toggle('active', Boolean(ss.gesso));

 document.getElementById('msGoldLeafBtn').classList.toggle('active', Boolean(ss.shellGold));
 document.getElementById('msGoldLeafBtn').textContent = ss.shellGold ? 'Shell Gold: On' : 'Shell Gold: Off';
 const fsGold = document.getElementById('msFsGoldBtn');
 if (fsGold) fsGold.classList.toggle('active', Boolean(ss.shellGold));

 const fmBtn = document.getElementById('msFillMatchBtn');
 if (fmBtn) {
 fmBtn.classList.toggle('active', fillMatchMode);
 fmBtn.textContent = fillMatchMode ? 'Fill Matching: On' : 'Fill Matching: Off';
 }
 const fsMatch = document.getElementById('msFsMatchBtn');
 if (fsMatch) {
 fsMatch.classList.toggle('active', fillMatchMode);
 fsMatch.textContent = fillMatchMode ? 'Match: On' : 'Fill Match';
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

 /* Tight hit-test: direct pixel always wins; nearest-region fallback ONLY triggers
  * on non-paintable divider pixels within 12 CSS px, strictly prioritizing
  * unfilled & smaller knotwork regions over large already-painted backgrounds. */
 function hitTestMask(clientX, clientY) {
 const fillCanvas = document.getElementById('msFillCanvas');
 const mask = maskCache[activePlate];
 if (!fillCanvas || !mask) return null;
 const rect = fillCanvas.getBoundingClientRect();
 if (!rect.width || !rect.height) return null;
 const x0 = Math.floor(((clientX - rect.left) / rect.width) * mask.width);
 const y0 = Math.floor(((clientY - rect.top) / rect.height) * mask.height);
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

 const maxR = Math.min(20, Math.max(3, Math.round((12 / rect.width) * mask.width)));
 const candidates = new Map();
 for (let r = 1; r <= maxR; r++) {
 const steps = Math.max(8, Math.round(r * 6));
 for (let k = 0; k < steps; k++) {
 const ang = (k / steps) * Math.PI * 2;
 const reg = checkPixel(Math.round(x0 + Math.cos(ang) * r), Math.round(y0 + Math.sin(ang) * r));
 if (!reg) continue;
 if (!candidates.has(reg.id)) {
 candidates.set(reg.id, { reg, dist: r, unfilled: !fills[reg.key] });
 }
 }
 }
 if (candidates.size === 0) return null;
 // Prioritize: (1) unfilled over filled, (2) smaller knotwork cell over huge bg, (3) closer
 const ranked = Array.from(candidates.values()).sort((a, b) => {
 if (a.unfilled !== b.unfilled) return a.unfilled ? -1 : 1;
 const aSmall = a.reg.count < 600, bSmall = b.reg.count < 600;
 if (aSmall !== bSmall) return aSmall ? -1 : 1;
 return (a.dist - b.dist) || (a.reg.count - b.reg.count);
 });
 return ranked[0].reg;
 }

 const fillCanvasEl = document.getElementById('msFillCanvas');
 if (fillCanvasEl) {
 fillCanvasEl.addEventListener('touchstart', e => {
 if (e.touches.length === 2) {
 twoFingerPan = true;
 dragActive = false;
 sweeping = false;
 twoStartX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
 twoStartY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
 panStartX = msPanX;
 panStartY = msPanY;
 e.preventDefault();
 }
 }, { passive: false });
 fillCanvasEl.addEventListener('touchmove', e => {
 if (twoFingerPan && e.touches.length === 2) {
 const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
 const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
 msPanX = panStartX + (mx - twoStartX);
 msPanY = panStartY + (my - twoStartY);
 applyZoomTransform();
 e.preventDefault();
 }
 }, { passive: false });
 fillCanvasEl.addEventListener('touchend', e => {
 if (e.touches.length < 2) twoFingerPan = false;
 });

 fillCanvasEl.addEventListener('pointerdown', e => {
 if (twoFingerPan) return;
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
 const reg = hitTestMask(e.clientX, e.clientY);
 if (!reg) return;
 sweeping = true;
 lastSweepKey = reg.key;
 applyTapToRegion(s, reg);
 });
 fillCanvasEl.addEventListener('pointermove', e => {
 if (twoFingerPan) return;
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
 const reg = hitTestMask(e.clientX, e.clientY);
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
 const reg = hitTestMask(e.clientX, e.clientY);
 if (reg) applyTapToRegion(s, reg);
 }
 }
 sweeping = false;
 lastSweepKey = null;
 });
 }

 window.addEventListener('pointerup', () => { sweeping = false; dragActive = false; lastSweepKey = null; });
 window.addEventListener('pointercancel', () => { sweeping = false; dragActive = false; lastSweepKey = null; });
 window.addEventListener('resize', () => { if (isFullscreen || msZoom > 1) applyZoomTransform(); });
 window.addEventListener('keydown', e => {
 if (e.key === 'Escape' && isFullscreen) setFullscreen(false);
 });

 function doUndo() {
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
 }

 function doRedo() {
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
 }

 function toggleFillMatch() {
 fillMatchMode = !fillMatchMode;
 showToast(fillMatchMode ? 'Fill Matching On: tap fills all D4 symmetrical counterparts.' : 'Fill Matching Off: tap paints a single region.');
 renderMs();
 }

 function runAutoIlluminate() {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const mask = maskCache[s.id];
 if (!mask) return;
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const ss = ensureScriptoriumSettings();
 const active = getActiveRegions(mask, isIlluminated()).filter(reg => !appState.plateFills[s.id][reg.key]);
 const byGroup = new Map();
 active.forEach(reg => {
 if (!byGroup.has(reg.symGroup)) byGroup.set(reg.symGroup, []);
 byGroup.get(reg.symGroup).push(reg);
 });
 const groupQueue = Array.from(byGroup.values());
 const delay = Math.max(100, PACE_MS[ss.pace] || PACE_MS.slow);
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
 }

 document.getElementById('msFilterBtn').addEventListener('click', e => {
 filterMode = filterMode === 'all' ? 'todo' : (filterMode === 'todo' ? 'done' : 'all');
 e.target.textContent = `Filter: ${filterMode === 'all' ? 'All' : (filterMode === 'todo' ? 'In Progress' : 'Illuminated')}`;
 renderMsSelector();
 });

 document.getElementById('msUndoBtn').addEventListener('click', doUndo);
 document.getElementById('msFsUndoBtn')?.addEventListener('click', doUndo);
 document.getElementById('msRedoBtn').addEventListener('click', doRedo);
 document.getElementById('msGessoBtn').addEventListener('click', () => { const ss = ensureScriptoriumSettings(); ss.gesso = !ss.gesso; saveState(); renderMs(); });
 document.getElementById('msFsGessoBtn')?.addEventListener('click', () => { const ss = ensureScriptoriumSettings(); ss.gesso = !ss.gesso; saveState(); renderMs(); });
 document.getElementById('msGoldLeafBtn').addEventListener('click', () => { const ss = ensureScriptoriumSettings(); ss.shellGold = !ss.shellGold; saveState(); renderMs(); });
 document.getElementById('msFsGoldBtn')?.addEventListener('click', () => { const ss = ensureScriptoriumSettings(); ss.shellGold = !ss.shellGold; saveState(); renderMs(); });
 document.getElementById('msFillMatchBtn').addEventListener('click', toggleFillMatch);
 document.getElementById('msFsMatchBtn')?.addEventListener('click', toggleFillMatch);
 document.getElementById('msZoomBtn')?.addEventListener('click', cycleZoom);
 document.getElementById('msFsZoomBtn')?.addEventListener('click', cycleZoom);
 document.getElementById('msFullscreenBtn')?.addEventListener('click', () => setFullscreen(true));
 document.getElementById('msFsExitBtn')?.addEventListener('click', () => setFullscreen(false));
 document.getElementById('msAutoBtn').addEventListener('click', runAutoIlluminate);
 document.getElementById('msFsAutoBtn')?.addEventListener('click', runAutoIlluminate);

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
 async function compositePlateDataUrl(s) {
 const OUT = 800;
 const out = document.createElement('canvas');
 out.width = OUT;
 out.height = OUT;
 const ctx = out.getContext('2d');
 ctx.fillStyle = '#efe1c1';
 ctx.fillRect(0, 0, OUT, OUT);

 const illum = isIlluminated();
 const baseSrc = illum ? getIlluminatedSrc(s) : getClassicSrc(s);
 try {
 const baseImg = await loadImage(baseSrc);
 ctx.drawImage(baseImg, 0, 0, OUT, OUT);
 } catch (_) {}

 const fillCanvas = document.getElementById('msFillCanvas');
 const overlayCanvas = document.getElementById('msOverlayCanvas');
 if (fillCanvas && !fillCanvas.classList.contains('hidden')) {
 ctx.save();
 ctx.globalCompositeOperation = 'multiply';
 ctx.drawImage(fillCanvas, 0, 0, OUT, OUT);
 ctx.restore();
 }
 if (overlayCanvas && !overlayCanvas.classList.contains('hidden')) {
 ctx.drawImage(overlayCanvas, 0, 0, OUT, OUT);
 }

 // Bake procedural Option C blind-embossed Celtic rosette flush into bottom-right margin
 drawBlindSealOnCanvas(ctx, OUT);
 return out.toDataURL('image/png');
 }

 document.getElementById('msSaveBookBtn')?.addEventListener('click', async () => {
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 const btn = document.getElementById('msSaveBookBtn');
 if (btn) btn.disabled = true;
 try {
 const dataUrl = await compositePlateDataUrl(s);
 await saveIlluminationSnapshot({
 plateId: s.id,
 plateName: s.name,
 motto: s.motto || '',
 mode: isIlluminated() ? 'illuminated' : 'classic',
 dataUrl
 });
 showToast(`✦ Saved “${s.name}” to Book of Illuminations.`);
 playChime(659.25, 0.55, 0.024);
 } catch (err) {
 showToast('Could not save edition. Please try again.');
 } finally {
 if (btn) btn.disabled = false;
 }
 });

 document.getElementById('msExportPngBtn')?.addEventListener('click', async () => {
 const s = PLATES.find(x => x.id === activePlate) || PLATES[0];
 try {
 const dataUrl = await compositePlateDataUrl(s);
 downloadIlluminationPng(dataUrl, s.name, Date.now());
 showToast(`Exported ${s.name} as PNG.`);
 playChime(587.33, 0.35, 0.018);
 } catch (_) {
 showToast('Could not export PNG.');
 }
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
 document.getElementById('msClearBtn').addEventListener('click', () => {
 if (autoMsTimer) { clearInterval(autoMsTimer); autoMsTimer = null; }
 // Safe reset: clears ONLY the active workbench canvas; never deletes saved Book of Illuminations
 // editions and never removes from appState.platesIlluminated (Chapters II/III stay unlocked).
 appState.plateFills[activePlate] = {};
 undoStack[activePlate] = []; redoStack[activePlate] = [];
 saveState(); renderMs();
 showToast('Workbench cleared — saved editions remain in Book of Illuminations.');
 });

 onEnter.scriptorium = () => { renderMsSelector(); renderPigments(); renderMs(); };
 onVisualModeChange(() => { renderMsSelector(); renderMs(); });
 renderMsSelector(); renderPigments(); renderMs();
 }
