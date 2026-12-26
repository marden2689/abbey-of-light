import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { chimesEnabled, ensureAudio, playChime, playChord, AbbeyShared } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { PIGMENTS, PHEX, PLATES } from '../data/plates-data.js';

 /* ============================================================
 * 6. TAB 4 — THE SCRIPTORIUM (12 INSULAR PLATES + 7 PIGMENTS)
 * ============================================================ */
 export function initScriptorium() {
 const EMPTY = '#efe1c1';

 const PACE_MS = { slow: 380, contemplative: 165, brisk: 65 };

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
 // quiet parchment brush only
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
 body: `“${s.sub}”
${s.verse}
(${s.tradition})`,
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

 function plateSvg(s, idx) {
 const ink = '#3a2617';
 const rot = (idx * 90) % 360;
 // Layer 1: background vellum panel inside inner border
 let sh = `<rect class="ms-region" data-r="bg" data-s="woad" x="52" y="52" width="396" height="396" rx="12" fill="${EMPTY}" stroke="${ink}" stroke-width="3" />`;
 // Layer 2: secondary framing ring / border struts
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
 const chNum = s.ch || 1;
 const ch2Decor = chNum >= 2 ? `<g pointer-events="none"><rect x="18" y="18" width="464" height="464" rx="18" fill="none" stroke="#e0a826" stroke-width="2.4" stroke-dasharray="6,4" /><g fill="#e0a826" stroke="${ink}" stroke-width="1.4"><circle cx="34" cy="34" r="7"/><circle cx="466" cy="34" r="7"/><circle cx="34" cy="466" r="7"/><circle cx="466" cy="466" r="7"/></g></g>` : '';
 const ch3Decor = chNum >= 3 ? `<g pointer-events="none"><rect x="10" y="10" width="480" height="480" rx="22" fill="none" stroke="#6a2e63" stroke-width="2.8" /><g fill="#c43e22" stroke="#e0a826" stroke-width="1.4"><circle cx="250" cy="18" r="5.5"/><circle cx="250" cy="482" r="5.5"/><circle cx="18" cy="250" r="5.5"/><circle cx="482" cy="250" r="5.5"/></g><circle cx="250" cy="250" r="204" fill="none" stroke="#e0a826" stroke-width="1.5" stroke-dasharray="2,6" opacity="0.65"/></g>` : '';
 return `${defs}<rect width="500" height="500" fill="#f3e5c5" />${ch3Decor}${ch2Decor}<rect x="26" y="26" width="448" height="448" rx="14" fill="none" stroke="${ink}" stroke-width="3" pointer-events="none" /><rect x="36" y="36" width="428" height="428" rx="10" fill="none" stroke="#c43e22" stroke-width="1.6" stroke-dasharray="3,6" pointer-events="none" />${sh}${corners}`;
 }
 
let activePlate = PLATES[0].id, activeMsChapter = 1, activePigment = 'orpiment', msGuide = false, autoMsTimer = null;
 function isMsChUnlocked(ch) {
 if (ch === 1) return true;
 if (ch === 2) return PLATES.slice(0, 12).every(p => appState.platesIlluminated.includes(p.id));
 return PLATES.slice(12, 24).every(p => appState.platesIlluminated.includes(p.id));
 }
 let filterMode = 'all'; // 'all' | 'todo' | 'done'
 let sweeping = false;
 const undoStack = {}, redoStack = {};

 function getUndo(id) { if (!undoStack[id]) undoStack[id] = []; return undoStack[id]; }
 function getRedo(id) { if (!redoStack[id]) redoStack[id] = []; return redoStack[id]; }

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
 btn.textContent = `Chapter ${['I','II','III'][ch-1]} (${doneInCh}/12)`;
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
 const count = Object.keys(fills).length;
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

 function applyRegionPaint(s, rid, sug, recordHistory = true) {
 const ss = ensureScriptoriumSettings();
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const prev = appState.plateFills[s.id][rid];
 const next = activePigment === 'erase' ? undefined : PHEX[activePigment];
 if (prev === next) return;
 if (recordHistory) {
 getUndo(s.id).push({ rid, prev: prev || null, next: next || null });
 redoStack[s.id] = [];
 }
 if (next === undefined) delete appState.plateFills[s.id][rid];
 else appState.plateFills[s.id][rid] = next;
 ss.strokes = (Number(ss.strokes) || 0) + 1;
 playQuillStroke(activePigment === 'erase');
 saveState();
 renderMs();
 }

 function renderMs() {
 const ss = ensureScriptoriumSettings();
 const idx = Math.max(0, PLATES.findIndex(x => x.id === activePlate));
 const s = PLATES[idx] || PLATES[0];
 if (!appState.plateFills[s.id]) appState.plateFills[s.id] = {};
 const svg = document.getElementById('scriptoriumSvg');
 document.getElementById('msTitleLabel').textContent = s.name.toUpperCase();
 svg.innerHTML = plateSvg(s, idx);
 const regs = svg.querySelectorAll('.ms-region');
 let painted = 0;

 let lastSweepRid = null;
 regs.forEach(el => {
 const rid = el.getAttribute('data-r'), sug = el.getAttribute('data-s');
 const hex = appState.plateFills[s.id][rid];
 el.classList.toggle('embossed', Boolean(ss.gesso));
 el.classList.remove('gold-leaf');
 if (hex && hex !== EMPTY) {
 el.classList.add('ink-shadow');
 el.setAttribute('fill', hex);
 el.setAttribute('fill-opacity', '1');
 if (ss.shellGold && hex.toLowerCase() === '#e0a826') el.classList.add('gold-leaf');
 painted++;
 } else if (msGuide) {
 el.setAttribute('fill', PHEX[sug] || EMPTY);
 el.setAttribute('fill-opacity', '0.32');
 } else {
 el.setAttribute('fill', EMPTY);
 el.setAttribute('fill-opacity', '1');
 }
 el.addEventListener('pointerdown', e => {
 e.preventDefault();
 sweeping = true;
 lastSweepRid = rid;
 applyRegionPaint(s, rid, sug, true);
 });
 el.addEventListener('pointerenter', () => {
 if (sweeping && lastSweepRid !== rid) {
 lastSweepRid = rid;
 applyRegionPaint(s, rid, sug, true);
 }
 });
 });

 document.getElementById('msProgressBadge').textContent = `${painted} / ${regs.length} Regions`;
 const done = regs.length > 0 && painted === regs.length;
 const banner = document.getElementById('msCompleteBanner');
 banner.classList.toggle('hidden', !done);
 const leafCard = document.getElementById('msVellumCard');
 if (leafCard) leafCard.classList.toggle('gilded', done && Boolean(ss.shellGold));
 const sealEl = document.getElementById('msSealStamp');
 if (sealEl) sealEl.classList.toggle('hidden', !done);

 if (done) {
 document.getElementById('msMottoText').textContent = s.motto;
 document.getElementById('msMottoSub').textContent = `“${s.sub}”`;
 if (!appState.platesIlluminated.includes(s.id)) {
 appState.platesIlluminated.push(s.id); saveState(); renderMsSelector(); playChord();
 }
 }

 // Tradition & text mode drawer
 document.getElementById('msTraditionLabel').textContent = s.tradition.toUpperCase();
 const mode = ss.textMode || 'latin';
 document.querySelectorAll('[data-ms-text]').forEach(b => b.classList.toggle('active', b.getAttribute('data-ms-text') === mode));
 document.getElementById('msNoteText').textContent = mode === 'gloss'
 ? `${s.motto} — “${s.sub}”`
 : (mode === 'verse' ? s.verse : `${s.motto} · ${s.tradition}`);

 // Toolbar states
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

 window.addEventListener('pointerup', () => { sweeping = false; });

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
 const regs = Array.from(document.querySelectorAll('#scriptoriumSvg .ms-region'));
 if (!appState.plateFills[activePlate]) appState.plateFills[activePlate] = {};
 let filled = 0;
 regs.forEach(el => {
 const rid = el.getAttribute('data-r');
 const sug = el.getAttribute('data-s');
 if (sug === activePigment && !appState.plateFills[activePlate][rid]) {
 appState.plateFills[activePlate][rid] = PHEX[activePigment];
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
 const ss = ensureScriptoriumSettings();
 const todo = Array.from(document.querySelectorAll('#scriptoriumSvg .ms-region')).filter(el => !appState.plateFills[activePlate][el.getAttribute('data-r')]);
 const delay = PACE_MS[ss.pace] || PACE_MS.slow;
 let i = 0;
 autoMsTimer = setInterval(() => {
 if (i >= todo.length) { clearInterval(autoMsTimer); autoMsTimer = null; return; }
 const el = todo[i++];
 const rid = el.getAttribute('data-r');
 const sug = el.getAttribute('data-s');
 const hex = PHEX[sug] || '#e0a826';
 const prev = appState.plateFills[activePlate][rid] || null;
 if (prev !== hex) {
 getUndo(activePlate).push({ rid, prev, next: hex });
 redoStack[activePlate] = [];
 appState.plateFills[activePlate][rid] = hex;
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
 renderMsSelector(); renderPigments(); renderMs();
}

