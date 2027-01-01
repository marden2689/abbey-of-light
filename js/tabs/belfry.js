import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { playChime, BELL_PROFILES, BELL_ORDER, getActiveBellProfile, synthesizeBell, playBronzeBell, setWakeLock, AbbeyShared } from '../core/audio.js';
import { showToast, unlockRefreshCallbacks, checkAllUnlocks } from '../core/unlocks.js';
import { emitGardenEvent } from '../core/garden-events.js';
import { buildSkyMarkup, syncAllCoastalScenes } from '../core/coastal-scenes.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';

 /* ============================================================
 * 9. TAB 7 — THE BELFRY (CANONICAL HOURS, BELL & VIGIL TIMER)
 * ============================================================ */
 export function initBelfry() {
 const HOURS = [
 { id: 'matins', name: 'Matins', sub: 'The Night Watch', start: 0, end: 3, win: '00:00–03:59', ref: 'In the deep quiet of the night watch, keep vigil with a calm and listening heart.' },
 { id: 'lauds', name: 'Lauds', sub: 'Dawn Praise', start: 4, end: 5, win: '04:00–05:59', ref: 'As the first silver light touches the eastern stone, welcome the mercy of a new morning.' },
 { id: 'prime', name: 'Prime', sub: 'First Hour of the Day', start: 6, end: 8, win: '06:00–08:59', ref: 'Offer the work of your hands today without hurry, anchoring your first steps in peace.' },
 { id: 'terce', name: 'Terce', sub: 'Mid-Morning', start: 9, end: 11, win: '09:00–11:59', ref: 'Pause amid the morning’s motion to breathe deeply and remember what is enduring.' },
 { id: 'sext', name: 'Sext', sub: 'High Noon', start: 12, end: 14, win: '12:00–14:59', ref: 'At the height of the sun, step into the cool shade of stillness and renew your strength.' },
 { id: 'none', name: 'None', sub: 'Mid-Afternoon', start: 15, end: 16, win: '15:00–16:59', ref: 'As the afternoon lengthens, release fatigue and continue with gentle perseverance.' },
 { id: 'vespers', name: 'Vespers', sub: 'Evening Lamp-Lighting', start: 17, end: 19, win: '17:00–19:59', ref: 'Kindle the evening lamps and let gratitude gather the day’s labors into quiet rest.' },
 { id: 'compline', name: 'Compline', sub: 'Night Prayer & Rest', start: 20, end: 23, win: '20:00–23:59', ref: 'Lay down every unfinished care; entrust the night to stillness and peaceful sleep.' }
 ];

 function getCurrentHourObj() {
 const h = new Date().getHours();
 return HOURS.find(x => h >= x.start && h <= x.end) || HOURS[0];
 }

 let selectedHourId = getCurrentHourObj().id;

 function renderHours() {
 const nowObj = getCurrentHourObj();
 const shown = HOURS.find(x => x.id === selectedHourId) || nowObj;
 document.getElementById('hourCurrentTag').textContent = shown.id === nowObj.id ? 'CURRENT CANONICAL HOUR' : 'CANONICAL HOUR REFLECTION';
 document.getElementById('hourName').textContent = `${shown.name} — ${shown.sub}`;
 document.getElementById('hourWindow').textContent = shown.win;
 document.getElementById('hourReflection').textContent = shown.ref;

 const strip = document.getElementById('hoursStrip'); strip.innerHTML = '';
 HOURS.forEach(item => {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `hour-chip${item.id === nowObj.id ? ' current' : ''}${item.id === shown.id ? ' selected' : ''}`;
 b.textContent = item.name;
 b.addEventListener('click', () => { selectedHourId = item.id; renderHours(); });
 strip.appendChild(b);
 });
 }

 function tickClock() {
 const now = new Date();
 document.getElementById('belfryLiveClock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
 }
 tickClock(); renderHours();
 setInterval(tickClock, 1000);
 setInterval(renderHours, 30000);

 const skyHost = document.getElementById('belfryIllumSky');
 if (skyHost && !skyHost.querySelector('.illum-sky-layer')) {
 skyHost.innerHTML = buildSkyMarkup('belfry');
 syncAllCoastalScenes();
 }

 let bellSwingTimer = null;
 function animateBellSwing() {
 const pivot = document.getElementById('bellPivotGroup');
 const heroPivot = document.getElementById('belfrySwingPivot');
 const waves = ['bellWave1', 'bellWave2', 'bellWave3'].map(id => document.getElementById(id)).filter(Boolean);
 const heroWaves = Array.from(document.querySelectorAll('.belfry-hero-wave'));
 if (bellSwingTimer) { clearTimeout(bellSwingTimer); bellSwingTimer = null; }
 if (pivot) { pivot.classList.remove('bell-swinging'); pivot.style.animation = 'none'; }
 if (heroPivot) { heroPivot.classList.remove('bell-swinging'); heroPivot.style.animation = 'none'; }
 [...waves, ...heroWaves].forEach(w => { w.classList.remove('radiate'); w.style.animation = 'none'; });
 if (pivot) void pivot.getBoundingClientRect();
 if (heroPivot) void heroPivot.getBoundingClientRect();
 requestAnimationFrame(() => {
 if (pivot) { pivot.style.animation = ''; pivot.classList.add('bell-swinging'); }
 if (heroPivot) { heroPivot.style.animation = ''; heroPivot.classList.add('bell-swinging'); }
 [...waves, ...heroWaves].forEach(w => { w.style.animation = ''; w.classList.add('radiate'); });
 bellSwingTimer = setTimeout(() => {
 if (pivot) pivot.classList.remove('bell-swinging');
 if (heroPivot) heroPivot.classList.remove('bell-swinging');
 [...waves, ...heroWaves].forEach(w => w.classList.remove('radiate'));
 bellSwingTimer = null;
 }, 4700);
 });
 }

 function triggerBell(strength = 1.0) {
 playBronzeBell(strength);
 emitGardenEvent('belfry_ring');
 animateBellSwing();
 }

 const heroStage = document.getElementById('belfryHeroStage') || document.getElementById('belfryBellSvg');
 if (heroStage) {
 heroStage.addEventListener('click', () => triggerBell(1.0));
 heroStage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerBell(1.0); } });
 }
 document.getElementById('ringBellBtn').addEventListener('click', () => triggerBell(1.0));
 const VIGIL_LOG_KEY = 'abbey_vigil_log_v1';
 function loadVigilLog() {
 try { const p = JSON.parse(localStorage.getItem(VIGIL_LOG_KEY) || '{}'); return p.day === new Date().toDateString() && Array.isArray(p.items) ? p.items : []; }
 catch (e) { return []; }
 }
 function recordVigilLog(mins) {
 const items = loadVigilLog();
 items.unshift(`${mins}m vigil · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
 try { localStorage.setItem(VIGIL_LOG_KEY, JSON.stringify({ day: new Date().toDateString(), items: items.slice(0, 6) })); } catch (e) {}
 renderVigilLog();
 }
 function renderVigilLog() {
 const el = document.getElementById('vigilLogStrip');
 if (!el) return;
 const items = loadVigilLog();
 el.textContent = items.length ? `Today: ${items.join(' · ')}` : 'No vigils completed yet today.';
 }
 document.getElementById('angelusBellBtn').addEventListener('click', () => {
 [0, 1800, 3600].forEach((delay, idx) => setTimeout(() => triggerBell(0.75 - idx * 0.1), delay));
 showToast('Angelus bell rung.');
 });

 const CIRC = 364.42;
 let vigilMinutes = 5, vigilTotalSec = 300, vigilRemSec = 300, vigilRunning = false, vigilIntervalId = null, halfwayRung = false;
 const fmtTime = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

 function updateVigilUI() {
 if (window.AbbeyShared && window.AbbeyShared.setWakeLock) window.AbbeyShared.setWakeLock('belfry', Boolean(vigilRunning));
 document.getElementById('vigilDisplay').textContent = fmtTime(vigilRemSec);
 const ratio = vigilTotalSec > 0 ? (vigilTotalSec - vigilRemSec) / vigilTotalSec : 0;
 document.getElementById('vigilRing').style.strokeDashoffset = String((CIRC * (1 - ratio)).toFixed(2));
 document.getElementById('vigilStartBtn').textContent = vigilRunning ? 'Pause Vigil' : (vigilRemSec < vigilTotalSec && vigilRemSec > 0 ? 'Resume Vigil' : 'Start Vigil');
 document.getElementById('vigilStateLabel').textContent = vigilRunning ? 'In Silence' : (vigilRemSec === 0 ? 'Complete' : (vigilRemSec < vigilTotalSec ? 'Paused' : 'Ready'));
 const pill = document.getElementById('belfryStatusPill');
 pill.classList.toggle('hidden', !vigilRunning);
 document.getElementById('belfryPillText').textContent = `Vigil ${fmtTime(vigilRemSec)}`;
 }

 function stopVigilLoop() {
 if (vigilIntervalId) { clearInterval(vigilIntervalId); vigilIntervalId = null; }
 vigilRunning = false;
 }

 function completeVigil() {
 stopVigilLoop();
 vigilRemSec = 0;
 appState.vigilsCompleted += 1;
 appState.silenceMinutes += vigilMinutes;
 saveState();
 recordVigilLog(vigilMinutes);
 updateVigilUI();
 triggerBell(0.95);
 setTimeout(() => triggerBell(0.8), 1900);
 setTimeout(() => triggerBell(0.7), 3800);
 }

 document.querySelectorAll('[data-vigil-min]').forEach(btn => {
 btn.addEventListener('click', () => {
 stopVigilLoop();
 vigilMinutes = Number(btn.getAttribute('data-vigil-min'));
 vigilTotalSec = vigilMinutes * 60;
 vigilRemSec = vigilTotalSec;
 halfwayRung = false;
 document.querySelectorAll('[data-vigil-min]').forEach(b => b.classList.toggle('active', b === btn));
 updateVigilUI();
 });
 });

 document.getElementById('vigilStartBtn').addEventListener('click', () => {
 if (vigilRunning) { stopVigilLoop(); updateVigilUI(); return; }
 if (vigilRemSec <= 0) { vigilRemSec = vigilTotalSec; halfwayRung = false; }
 const freshStart = vigilRemSec === vigilTotalSec;
 vigilRunning = true;
 if (freshStart) triggerBell(0.9);
 updateVigilUI();
 vigilIntervalId = setInterval(() => {
 vigilRemSec = Math.max(0, vigilRemSec - 1);
 if (document.getElementById('vigilIntervalToggle').checked && !halfwayRung && vigilRemSec === Math.floor(vigilTotalSec / 2) && vigilRemSec > 0) {
 halfwayRung = true;
 triggerBell(0.45);
 }
 updateVigilUI();
 if (vigilRemSec <= 0) completeVigil();
 }, 1000);
 });

 document.getElementById('vigilResetBtn').addEventListener('click', () => {
 stopVigilLoop(); vigilRemSec = vigilTotalSec; halfwayRung = false; updateVigilUI();
 });

 const customMinInput = document.getElementById('vigilCustomMin');
 const customSetBtn = document.getElementById('vigilCustomSetBtn');
 if (customSetBtn && customMinInput) {
 customSetBtn.addEventListener('click', () => {
 const m = Math.max(1, Math.min(180, Math.round(Number(customMinInput.value) || 5)));
 customMinInput.value = String(m);
 stopVigilLoop();
 vigilMinutes = m;
 vigilTotalSec = m * 60;
 vigilRemSec = vigilTotalSec;
 halfwayRung = false;
 document.querySelectorAll('[data-vigil-min]').forEach(b => b.classList.toggle('active', Number(b.getAttribute('data-vigil-min')) === m));
 updateVigilUI();
 showToast(`Vigil set to ${m} minute${m === 1 ? '' : 's'}.`);
 });
 }
 const vigilSaveCellBtn = document.getElementById('vigilSaveCellBtn');
 if (vigilSaveCellBtn) {
 vigilSaveCellBtn.addEventListener('click', () => {
 const CELL_KEY = 'abbey_cell_entries_v1';
 try {
 const arr = JSON.parse(localStorage.getItem(CELL_KEY) || '[]');
 if (!Array.isArray(arr)) return;
 const now = new Date();
 const logItems = loadVigilLog();
 const note = logItems.length ? `Today's vigils:\n${logItems.join('\n')}` : `Kept a ${vigilMinutes}-minute vigil in The Belfry.`;
 arr.unshift({
 id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
 title: `Belfry Vigil — ${getCurrentHourObj().name}`,
 body: note,
 category: 'Vigil Note',
 tags: ['belfry', 'vigil'],
 createdAt: now.getTime(),
 dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
 hour: getCurrentHourObj().name,
 starred: false
 });
 localStorage.setItem(CELL_KEY, JSON.stringify(arr));
 showToast('Vigil logged to The Cell.');
 checkAllUnlocks(true);
 playChime(659.25, 0.5, 0.02);
 } catch (e) {}
 });
 }
 const BELL_ILLUM_FILES = {
 bronze: './assets/illuminated/belfry/belfry_bell_aged_bronze.webp',
 sanctus: './assets/illuminated/belfry/belfry_bell_cloister_sanctus.webp',
 iona: './assets/illuminated/belfry/belfry_bell_iona_sea.webp',
 scriptorium: './assets/illuminated/belfry/belfry_bell_scriptorium_bowl.webp',
 bourdon: './assets/illuminated/belfry/belfry_bell_cathedral_bourdon.webp',
 carillon: './assets/illuminated/belfry/belfry_bell_stained_glass_carillon.webp'
 };
 const BELL_SWING_FILES = {
 bronze: './assets/illuminated/belfry/belfry_swing_aged_bronze.webp',
 sanctus: './assets/illuminated/belfry/belfry_swing_cloister_sanctus.webp',
 iona: './assets/illuminated/belfry/belfry_swing_iona_sea.webp',
 scriptorium: './assets/illuminated/belfry/belfry_swing_scriptorium_bowl.webp',
 bourdon: './assets/illuminated/belfry/belfry_swing_cathedral_bourdon.webp',
 carillon: './assets/illuminated/belfry/belfry_swing_stained_glass_carillon.webp'
 };
 function applyBellVisual() {
 const prof = getActiveBellProfile();
 const stops = document.querySelectorAll('#bronzeGrad stop');
 if (stops.length === 5 && Array.isArray(prof.grad)) {
 prof.grad.forEach((col, i) => stops[i].setAttribute('stop-color', col));
 }
 const illumImg = document.getElementById('belfryIllumBellImg');
 if (illumImg && BELL_ILLUM_FILES[prof.id]) {
 illumImg.setAttribute('href', BELL_ILLUM_FILES[prof.id]);
 }
 const swingImg = document.getElementById('belfrySwingBellImg');
 if (swingImg && BELL_SWING_FILES[prof.id]) {
 if (swingImg.getAttribute('src') !== BELL_SWING_FILES[prof.id]) {
 swingImg.setAttribute('src', BELL_SWING_FILES[prof.id]);
 }
 swingImg.alt = prof.name;
 }
 const titleEl = document.getElementById('belfryBellTitle');
 if (titleEl) titleEl.textContent = `${prof.name.toUpperCase()} ABBEY BELL`;
 const desc = document.getElementById('belfryBellDesc');
 if (desc) desc.textContent = `${prof.name} — ${prof.desc} (synced to Chapel, Labyrinth & Stations)`;
 const ringBtn = document.getElementById('ringBellBtn');
 if (ringBtn) ringBtn.textContent = `🔔 Ring ${prof.name}`;
 }
 function renderBellSelector() {
 const sel = document.getElementById('belfryBellSelector');
 if (!sel) return;
 sel.innerHTML = '';
 const activeId = getActiveBellProfile().id;
 sel.classList.remove('hidden');
 BELL_ORDER.forEach(id => {
 const prof = BELL_PROFILES[id];
 const chk = prof.check();
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `belfry-medallion-btn${id === activeId ? ' active' : ''}${chk.ok ? '' : ' is-locked'}`;
 b.disabled = !chk.ok;
 b.setAttribute('aria-pressed', id === activeId ? 'true' : 'false');
 b.title = chk.ok ? `${prof.name} — ${prof.desc}` : `Locked: ${prof.unlockText}${chk.prog ? ` (${chk.prog})` : ''}`;
 b.innerHTML = `
 <img class="belfry-medallion-thumb" src="${BELL_ILLUM_FILES[id]}" alt="" decoding="async" loading="lazy" />
 <span class="belfry-medallion-swatch" style="background:linear-gradient(135deg, ${prof.grad[1]}, ${prof.grad[2]});" aria-hidden="true"></span>
 <span class="belfry-medallion-name">${prof.name}</span>
 ${chk.ok ? '' : `<span class="belfry-medallion-lock" aria-hidden="true">🔒 ${chk.prog || 'Locked'}</span>`}
 `;
 if (chk.ok) {
 b.addEventListener('click', () => {
 appState.selectedBell = id;
 saveState();
 renderBellSelector();
 applyBellVisual();
 triggerBell(0.95);
 showToast(`${prof.name} selected for Belfry, Chapel, Labyrinth & Stations.`);
 });
 }
 sel.appendChild(b);
 });
 applyBellVisual();
 }
 unlockRefreshCallbacks.push(renderBellSelector);
 renderBellSelector();
 function initBelfryGames() {
 const toggleBtn = document.getElementById('belfryGamesToggleBtn');
 const panel = document.getElementById('belfryGamesPanel');
 if (!toggleBtn || !panel) return;

 const GAMES_KEY = 'abbey_belfry_games_v1';
 function loadStats() {
 try {
 const p = JSON.parse(localStorage.getItem(GAMES_KEY) || '{}');
 return {
 echoBest: Number(p.echoBest) || 0,
 changesSolved: Number(p.changesSolved) || 0,
 pairsBest: Number(p.pairsBest) || 0
 };
 } catch (e) { return { echoBest: 0, changesSolved: 0, pairsBest: 0 }; }
 }
 let gStats = loadStats();
 function saveStats() {
 try { localStorage.setItem(GAMES_KEY, JSON.stringify(gStats)); } catch (e) {}
 renderStats();
 }
 const statusEl = document.getElementById('bgStatusText');
 const statsEl = document.getElementById('bgStatsStrip');
 function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }
 function renderStats() {
 if (!statsEl) return;
 statsEl.textContent = `Echo Best: ${gStats.echoBest} · Changes Solved: ${gStats.changesSolved} · Pairs Best Moves: ${gStats.pairsBest || '—'}`;
 }

 // 5 pentatonic ratios for gentle harmonic bells
 const RATIOS = [1.0, 1.1225, 1.2599, 1.4983, 1.6818];
 const LABELS = ['I', 'II', 'III', 'IV', 'V'];
 const NOTES = ['Do', 'Re', 'Mi', 'Sol', 'La'];

 function ringSlot(idx, dur = 1.6, strength = 0.72) {
 const prof = getActiveBellProfile();
 synthesizeBell(prof, strength, prof.base * RATIOS[idx % RATIOS.length], dur);
 animateBellSwing();
 }
 function softMiss() {
 const prof = getActiveBellProfile();
 synthesizeBell(prof, 0.38, prof.base * 0.75, 0.9);
 }
 function flashEl(el, cls = 'ringing', ms = 420) {
 if (!el) return;
 el.classList.add(cls);
 setTimeout(() => el.classList.remove(cls), ms);
 }

 // Mode switcher
 let activeMode = 'echo';
 document.querySelectorAll('[data-bg-mode]').forEach(btn => {
 btn.addEventListener('click', () => {
 activeMode = btn.getAttribute('data-bg-mode');
 document.querySelectorAll('[data-bg-mode]').forEach(b => b.classList.toggle('active', b === btn));
 document.getElementById('bgPaneEcho').classList.toggle('hidden', activeMode !== 'echo');
 document.getElementById('bgPaneChanges').classList.toggle('hidden', activeMode !== 'changes');
 document.getElementById('bgPanePairs').classList.toggle('hidden', activeMode !== 'pairs');
 if (activeMode === 'pairs' && !document.getElementById('bgPairsGrid').children.length) startPairs();
 setStatus('Ready.');
 });
 });

 toggleBtn.addEventListener('click', () => {
 const open = panel.classList.toggle('hidden') === false;
 toggleBtn.classList.toggle('active', open);
 toggleBtn.textContent = open ? 'Hide Chime Games' : 'Show Chime Games';
 if (open) renderStats();
 });

 // ---- MODE 1: CARILLON ECHO ----
 const echoWrap = document.getElementById('bgEchoBells');
 const echoBtns = [];
 let echoSeq = [], echoStep = 0, echoBusy = false, echoStill = true;

 LABELS.forEach((lbl, i) => {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = 'bg-bell-btn';
 b.innerHTML = `<span style="font-size:1.15rem;">🔔</span><span class="font-title" style="font-size:0.72rem;">${lbl} · ${NOTES[i]}</span>`;
 b.addEventListener('click', () => {
 if (echoBusy || !echoSeq.length) { ringSlot(i); flashEl(b); return; }
 ringSlot(i);
 flashEl(b);
 if (i === echoSeq[echoStep]) {
 echoStep++;
 if (echoStep === echoSeq.length) {
 const len = echoSeq.length;
 if (len > gStats.echoBest) { gStats.echoBest = len; saveStats(); }
 setStatus(`Round ${len} echoed cleanly! Listen for the next chime...`);
 if (len === 1 || len % 3 === 0) {
 showToast(`✦ Carillon Echo — Round ${len} complete!`);
 }
 echoBusy = true;
 setTimeout(() => {
 echoSeq.push(Math.floor(Math.random() * 5));
 echoStep = 0;
 playEchoSeq();
 }, 950);
 }
 } else {
 softMiss();
 flashEl(b, 'miss', 520);
 setStatus(`Gentle miss on chime ${echoStep + 1}. Tap Replay to hear it again, or Start anew.`);
 showToast('Better luck next time!');
 echoStep = 0;
 }
 });
 echoWrap.appendChild(b);
 echoBtns.push(b);
 });

 function playEchoSeq() {
 echoBusy = true;
 const gap = echoStill ? 760 : 520;
 setStatus(`Listening (${echoSeq.length} chime${echoSeq.length === 1 ? '' : 's'})...`);
 echoSeq.forEach((idx, pos) => {
 setTimeout(() => {
 ringSlot(idx, 1.5, 0.72);
 flashEl(echoBtns[idx], 'ringing', Math.min(460, gap - 80));
 if (pos === echoSeq.length - 1) {
 setTimeout(() => { echoBusy = false; setStatus('Your turn — tap the bells in order.'); }, gap);
 }
 }, pos * gap + 120);
 });
 }

 document.getElementById('bgEchoStartBtn').addEventListener('click', () => {
 echoSeq = [Math.floor(Math.random() * 5), Math.floor(Math.random() * 5)];
 echoStep = 0;
 playEchoSeq();
 });
 document.getElementById('bgEchoReplayBtn').addEventListener('click', () => {
 if (!echoSeq.length || echoBusy) return;
 echoStep = 0;
 playEchoSeq();
 });
 document.getElementById('bgEchoPaceBtn').addEventListener('click', e => {
 echoStill = !echoStill;
 e.target.textContent = echoStill ? 'Pace: Still' : 'Pace: Standard';
 e.target.classList.toggle('active', echoStill);
 });

 // ---- MODE 2: VESPER CHANGES ----
 const changesWrap = document.getElementById('bgChangesBells');
 const changesBtns = [];
 let chBase = [], chAlt = [], chTarget = -1, chBusy = false;

 for (let i = 0; i < 4; i++) {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = 'bg-bell-btn';
 b.innerHTML = `<span style="font-size:1.1rem;">🔔</span><span class="font-title" style="font-size:0.72rem;">Beat ${i + 1}</span>`;
 b.addEventListener('click', () => {
 if (chBusy || chTarget === -1) return;
 if (i === chTarget) {
 gStats.changesSolved++;
 saveStats();
 ringSlot(chAlt[i], 1.8, 0.78);
 flashEl(b);
 setStatus(`Correct — Beat ${i + 1} changed! Tap New Phrase to listen again.`);
 showToast(`✦ Spot the Change — Beat ${i + 1} found!`);
 chTarget = -1;
 } else {
 softMiss();
 flashEl(b, 'miss', 500);
 setStatus(`Not Beat ${i + 1}. Tap Hear Again to compare the two phrases.`);
 showToast('Better luck next time!');
 }
 });
 changesWrap.appendChild(b);
 changesBtns.push(b);
 }

 function playChangesPair() {
 if (!chBase.length || chBusy) return;
 chBusy = true;
 const gap = 580;
 setStatus('First phrase...');
 chBase.forEach((idx, pos) => {
 setTimeout(() => { ringSlot(idx, 1.3, 0.68); flashEl(changesBtns[pos], 'ringing', 360); }, pos * gap + 80);
 });
 const offset2 = 4 * gap + 780;
 setTimeout(() => setStatus('Second phrase — listen for the change...'), offset2 - 260);
 chAlt.forEach((idx, pos) => {
 setTimeout(() => {
 ringSlot(idx, 1.3, 0.68);
 flashEl(changesBtns[pos], 'ringing', 360);
 if (pos === 3) {
 setTimeout(() => { chBusy = false; setStatus('Which beat changed in the second phrase?'); }, gap);
 }
 }, offset2 + pos * gap);
 });
 }

 document.getElementById('bgChangesStartBtn').addEventListener('click', () => {
 chBase = Array.from({ length: 4 }, () => Math.floor(Math.random() * 5));
 chAlt = [...chBase];
 chTarget = Math.floor(Math.random() * 4);
 let next = Math.floor(Math.random() * 5);
 while (next === chBase[chTarget]) next = (next + 1) % 5;
 chAlt[chTarget] = next;
 playChangesPair();
 });
 document.getElementById('bgChangesReplayBtn').addEventListener('click', playChangesPair);

 // ---- MODE 3: SANCTUARY PAIRS ----
 const pairsGrid = document.getElementById('bgPairsGrid');
 let pairCount = 4; // 4 => 2x4, 6 => 3x4
 let pairDeck = [], pairFlipped = [], pairMatched = new Set(), pairMoves = 0, pairLock = false;

 function startPairs() {
 const syms = ['✦', '☾', '✠', '❖', '❦', '☉'];
 pairDeck = [];
 for (let i = 0; i < pairCount; i++) {
 pairDeck.push({ pitch: i, sym: syms[i] });
 pairDeck.push({ pitch: i, sym: syms[i] });
 }
 for (let i = pairDeck.length - 1; i > 0; i--) {
 const j = Math.floor(Math.random() * (i + 1));
 [pairDeck[i], pairDeck[j]] = [pairDeck[j], pairDeck[i]];
 }
 pairFlipped = [];
 pairMatched.clear();
 pairMoves = 0;
 pairLock = false;
 pairsGrid.innerHTML = '';
 pairDeck.forEach((card, idx) => {
 const t = document.createElement('button');
 t.type = 'button';
 t.className = 'bg-pair-tile';
 t.textContent = '?';
 t.addEventListener('click', () => {
 if (pairLock || pairMatched.has(idx) || pairFlipped.includes(idx)) return;
 ringSlot(card.pitch, 1.3, 0.70);
 t.textContent = card.sym;
 t.classList.add('flipped');
 pairFlipped.push(idx);
 if (pairFlipped.length === 2) {
 pairMoves++;
 const [a, b] = pairFlipped;
 const ta = pairsGrid.children[a], tb = pairsGrid.children[b];
 if (pairDeck[a].pitch === pairDeck[b].pitch) {
 pairMatched.add(a); pairMatched.add(b);
 ta.classList.remove('flipped'); tb.classList.remove('flipped');
 ta.classList.add('matched'); tb.classList.add('matched');
 pairFlipped = [];
 if (pairMatched.size === pairDeck.length) {
 if (!gStats.pairsBest || pairMoves < gStats.pairsBest) { gStats.pairsBest = pairMoves; saveStats(); }
 setStatus(`All ${pairCount} pairs matched in ${pairMoves} moves!`);
 } else {
 setStatus(`Matched! Moves: ${pairMoves}`);
 }
 } else {
 pairLock = true;
 setStatus(`Not a match. Moves: ${pairMoves}`);
 setTimeout(() => {
 ta.textContent = '?'; tb.textContent = '?';
 ta.classList.remove('flipped'); tb.classList.remove('flipped');
 pairFlipped = [];
 pairLock = false;
 }, 750);
 }
 }
 });
 pairsGrid.appendChild(t);
 });
 setStatus(`Match ${pairCount} chime pairs by ear.`);
 }

 document.getElementById('bgPairsNewBtn').addEventListener('click', startPairs);
 document.getElementById('bgPairsSizeBtn').addEventListener('click', e => {
 pairCount = pairCount === 4 ? 6 : 4;
 e.target.textContent = pairCount === 4 ? 'Size: 2×4' : 'Size: 3×4';
 startPairs();
 });

 renderStats();
 }
 initBelfryGames();

 // ---- SHARED OCEAN MP4 PLAYBACK & BATTERY DISCIPLINE ----
 const belfryVideo = document.getElementById('belfryOceanVideo');
 const belfryTabEl = document.getElementById('tab-belfry');
 function shouldPlayBelfryVideo() {
 if (!belfryVideo || !belfryTabEl || !belfryTabEl.classList.contains('active')) return false;
 if (!isIlluminated() || document.hidden) return false;
 const vistaEl = document.getElementById('oceanVistaOverlay');
 if (vistaEl && !vistaEl.classList.contains('hidden')) return false;
 return true;
 }
 function syncBelfryVideo() {
 if (!belfryVideo) return;
 if (shouldPlayBelfryVideo()) {
 const p = belfryVideo.play();
 if (p && typeof p.catch === 'function') p.catch(() => {});
 } else {
 try { belfryVideo.pause(); } catch (e) {}
 }
 }
 if (belfryVideo) {
 if (belfryTabEl) {
 new MutationObserver(syncBelfryVideo).observe(belfryTabEl, { attributes: true, attributeFilter: ['class'] });
 }
 document.addEventListener('visibilitychange', syncBelfryVideo);
 onVisualModeChange(syncBelfryVideo);
 document.addEventListener('pointerdown', () => {
 if (shouldPlayBelfryVideo() && belfryVideo.paused) {
 const p = belfryVideo.play();
 if (p && typeof p.catch === 'function') p.catch(() => {});
 }
 }, { passive: true });
 }

 onEnter.belfry = () => { renderHours(); updateVigilUI(); renderVigilLog(); renderBellSelector(); syncBelfryVideo(); };
 renderVigilLog();
 updateVigilUI();
 syncBelfryVideo();
 }

