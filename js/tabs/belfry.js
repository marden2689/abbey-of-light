import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { playChime, BELL_PROFILES, BELL_ORDER, getActiveBellProfile, synthesizeBell, playBronzeBell, setWakeLock, AbbeyShared } from '../core/audio.js';
import { showToast, unlockRefreshCallbacks, checkAllUnlocks } from '../core/unlocks.js';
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

 let bellSwingTimer = null;
 function triggerBell(strength = 1.0) {
 try { playBronzeBell(strength); } catch (e) {}
 const pivot = document.getElementById('bellPivotGroup');
 const waves = ['bellWave1', 'bellWave2', 'bellWave3'].map(id => document.getElementById(id));
 const isBowl = isIlluminated() && getActiveBellProfile().id === 'scriptorium';
 const animCls = isBowl ? 'bowl-ringing' : 'bell-swinging';
 if (bellSwingTimer) { clearTimeout(bellSwingTimer); bellSwingTimer = null; }
 pivot.classList.remove('bell-swinging', 'bowl-ringing');
 pivot.style.animation = 'none';
 waves.forEach(w => { w.classList.remove('radiate'); w.style.animation = 'none'; });
 void pivot.getBoundingClientRect();
 requestAnimationFrame(() => {
 pivot.style.animation = '';
 pivot.classList.add(animCls);
 waves.forEach(w => { w.style.animation = ''; w.classList.add('radiate'); });
 bellSwingTimer = setTimeout(() => {
 pivot.classList.remove('bell-swinging', 'bowl-ringing');
 waves.forEach(w => w.classList.remove('radiate'));
 bellSwingTimer = null;
 }, 4700);
 });
 }

 document.getElementById('belfryBellSvg').addEventListener('click', () => triggerBell(1.0));
 document.getElementById('belfryBellSvg').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerBell(1.0); } });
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

 let vigilEndMs = 0;
 document.getElementById('vigilStartBtn').addEventListener('click', () => {
 if (vigilRunning) { stopVigilLoop(); updateVigilUI(); return; }
 if (vigilRemSec <= 0) { vigilRemSec = vigilTotalSec; halfwayRung = false; }
 const freshStart = vigilRemSec === vigilTotalSec;
 vigilRunning = true;
 vigilEndMs = Date.now() + vigilRemSec * 1000;
 updateVigilUI();
 if (freshStart) triggerBell(0.9);
 vigilIntervalId = setInterval(() => {
 vigilRemSec = Math.max(0, Math.round((vigilEndMs - Date.now()) / 1000));
 if (document.getElementById('vigilIntervalToggle').checked && !halfwayRung && vigilRemSec <= Math.floor(vigilTotalSec / 2) && vigilRemSec > 0) {
 halfwayRung = true;
 triggerBell(0.45);
 }
 updateVigilUI();
 if (vigilRemSec <= 0) completeVigil();
 }, 500);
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
 function buildIlluminatedBellSvg(prof) {
 const id = prof.id || 'bronze';
 const g = Array.isArray(prof.grad) && prof.grad.length === 5
 ? prof.grad
 : ['#5a4326', '#b88c4a', '#e3be76', '#876332', '#47331c'];

 // Distinct silhouette, patina & hardware for every bell in BELL_ORDER
 if (id === 'scriptorium') {
 // Hand-hammered singing/altar bowl seated on dark cloth cushion ring (no hanging yoke)
 return `
 <g class="bell-bowl-group">
 <!-- Aged oak shelf plinth -->
 <rect x="52" y="168" width="196" height="14" rx="2" fill="url(#bfOakPat)" stroke="#140d08" stroke-width="1.4" />
 <line x1="54" y1="169" x2="246" y2="169" stroke="rgba(232,198,136,0.28)" stroke-width="0.9" />
 <!-- Grounded contact shadow & dark woven cushion ring -->
 <ellipse cx="150" cy="168" rx="56" ry="7" fill="rgba(0,0,0,0.58)" />
 <ellipse cx="150" cy="163" rx="44" ry="8.5" fill="#2c1722" stroke="#12090e" stroke-width="1.2" />
 <ellipse cx="150" cy="161" rx="38" ry="5.5" fill="#462234" stroke="rgba(214,174,94,0.34)" stroke-width="0.8" />
 <!-- Singing bowl outer hammered bronze body -->
 <path d="M90 120 Q92 162 150 163 Q208 162 210 120 Z" fill="url(#bfBellCyl)" stroke="#24160b" stroke-width="2" />
 <!-- Concentric lathe/hammer rings -->
 <path d="M94 132 Q150 140 206 132" fill="none" stroke="rgba(255,232,178,0.24)" stroke-width="1" />
 <path d="M98 143 Q150 151 202 143" fill="none" stroke="rgba(42,24,10,0.44)" stroke-width="1.2" />
 <path d="M108 154 Q150 160 192 154" fill="none" stroke="rgba(255,228,168,0.16)" stroke-width="0.8" />
 <!-- Bowl rim & warm inner cavity -->
 <ellipse cx="150" cy="120" rx="60" ry="11.5" fill="url(#bfBellCyl)" stroke="#24160b" stroke-width="1.6" />
 <ellipse cx="150" cy="120" rx="54" ry="8.5" fill="url(#bfBowlInside)" stroke="rgba(255,232,176,0.35)" stroke-width="0.8" />
 <!-- Subtle specular crescent -->
 <path d="M102 126 Q110 150 128 158" fill="none" stroke="rgba(255,244,208,0.32)" stroke-width="2.4" stroke-linecap="round" />
 <!-- Resting wooden & leather mallet -->
 <g transform="translate(186,158) rotate(-14)">
 <rect x="0" y="-2.5" width="46" height="5" rx="2.5" fill="url(#bfOakPat)" stroke="#140d08" stroke-width="0.9" />
 <rect x="34" y="-4" width="12" height="8" rx="3" fill="#5e3a20" stroke="#140d08" stroke-width="0.9" />
 </g>
 </g>`;
 }

 if (id === 'carillon') {
 // Luminous jewel-toned Stained-Glass Carillon (multi-chime assembly)
 return `
 <g class="bell-carillon-group">
 <!-- Brass suspension cross-bar -->
 <rect x="88" y="64" width="124" height="8" rx="3" fill="url(#bfBrassYoke)" stroke="#1b140b" stroke-width="1.3" />
 <circle cx="150" cy="58" r="5.5" fill="url(#bfBrassYoke)" stroke="#1b140b" stroke-width="1.2" />
 <line x1="150" y1="63" x2="150" y2="66" stroke="#c99d42" stroke-width="2" />
 <!-- Suspension rods -->
 <line x1="108" y1="72" x2="108" y2="94" stroke="#d8b462" stroke-width="1.6" />
 <line x1="150" y1="72" x2="150" y2="82" stroke="#d8b462" stroke-width="1.8" />
 <line x1="192" y1="72" x2="192" y2="94" stroke="#d8b462" stroke-width="1.6" />
 <!-- Left Sapphire Chime Bell -->
 <g transform="translate(108,94)">
 <path d="M-9 0 Q0 -5 9 0 L13 32 Q18 52 24 58 L-24 58 Q-18 52 -13 32 Z" fill="url(#bfGlassBlue)" stroke="#141316" stroke-width="2.2" />
 <line x1="-14" y1="42" x2="14" y2="42" stroke="#141316" stroke-width="1.8" />
 <line x1="-5" y1="6" x2="-9" y2="52" stroke="rgba(220,240,255,0.42)" stroke-width="1.5" stroke-linecap="round" />
 <circle cx="0" cy="61" r="4" fill="#d8b462" stroke="#1b140b" stroke-width="1.2" />
 </g>
 <!-- Right Ruby Chime Bell -->
 <g transform="translate(192,94)">
 <path d="M-9 0 Q0 -5 9 0 L13 32 Q18 52 24 58 L-24 58 Q-18 52 -13 32 Z" fill="url(#bfGlassRuby)" stroke="#141316" stroke-width="2.2" />
 <line x1="-14" y1="42" x2="14" y2="42" stroke="#141316" stroke-width="1.8" />
 <line x1="-5" y1="6" x2="-9" y2="52" stroke="rgba(255,220,210,0.42)" stroke-width="1.5" stroke-linecap="round" />
 <circle cx="0" cy="61" r="4" fill="#d8b462" stroke="#1b140b" stroke-width="1.2" />
 </g>
 <!-- Center Amber Cathedral Glass Bell -->
 <g transform="translate(150,82)">
 <path d="M-12 0 Q0 -7 12 0 L18 42 Q25 68 33 76 L-33 76 Q-25 68 -18 42 Z" fill="url(#bfGlassAmber)" stroke="#141316" stroke-width="2.6" />
 <line x1="-22" y1="56" x2="22" y2="56" stroke="#141316" stroke-width="2.2" />
 <line x1="0" y1="0" x2="0" y2="75" stroke="#141316" stroke-width="1.8" />
 <line x1="-8" y1="8" x2="-14" y2="68" stroke="rgba(255,248,210,0.48)" stroke-width="2" stroke-linecap="round" />
 <circle cx="0" cy="80" r="5" fill="#e6c675" stroke="#1b140b" stroke-width="1.3" />
 </g>
 </g>`;
 }

 // Hanging cast-metal bells with distinct silhouettes & patinas
 const specs = {
 bronze: {
 yokeW: 76, yokeH: 18, topW: 19, waistW: 28, lipW: 54, botY: 168, topY: 76,
 verdigris: 'rgba(72, 128, 108, 0.22)', inscribed: 'rgba(247,214,130,0.52)', clapperR: 7.2
 },
 sanctus: {
 yokeW: 58, yokeH: 15, topW: 14, waistW: 22, lipW: 44, botY: 156, topY: 82,
 verdigris: 'rgba(255, 232, 148, 0.14)', inscribed: 'rgba(255,242,190,0.68)', clapperR: 5.4
 },
 iona: {
 yokeW: 80, yokeH: 19, topW: 21, waistW: 31, lipW: 57, botY: 168, topY: 76,
 verdigris: 'rgba(84, 166, 152, 0.30)', inscribed: 'rgba(182,232,222,0.56)', clapperR: 7.4
 },
 bourdon: {
 yokeW: 94, yokeH: 22, topW: 25, waistW: 36, lipW: 66, botY: 174, topY: 74,
 verdigris: 'rgba(130, 124, 152, 0.16)', inscribed: 'rgba(210,204,226,0.44)', clapperR: 9.0
 }
 };
 const sp = specs[id] || specs.bronze;
 const yk = sp.yokeW / 2;
 const bodyPath = `M${150 - sp.topW} ${sp.topY} Q150 ${sp.topY - 12} ${150 + sp.topW} ${sp.topY} L${150 + sp.waistW} ${sp.botY - 46} Q${150 + sp.waistW + 10} ${sp.botY - 12} ${150 + sp.lipW} ${sp.botY} L${150 - sp.lipW} ${sp.botY} Q${150 - sp.waistW - 10} ${sp.botY - 12} ${150 - sp.waistW} ${sp.botY - 46} Z`;
 const soundBowY = sp.botY - 16;
 const waistBandY = sp.botY - 38;
 return `
 <g class="bell-body-wrap">
 <!-- Heavy oak yoke with forged-iron straps & bolt heads -->
 <path d="M${150 - yk} 56 L${150 + yk} 56 L${150 + yk - 8} ${sp.topY + 2} L${150 - yk + 8} ${sp.topY + 2} Z" fill="url(#bfOakPat)" stroke="#140d08" stroke-width="1.8" />
 <rect x="${150 - sp.topW - 4}" y="58" width="6" height="${sp.topY - 54}" rx="1" fill="url(#bfMetalPat)" stroke="#0f0d0c" stroke-width="0.8" />
 <rect x="${150 + sp.topW - 2}" y="58" width="6" height="${sp.topY - 54}" rx="1" fill="url(#bfMetalPat)" stroke="#0f0d0c" stroke-width="0.8" />
 <circle cx="150" cy="57" r="5.5" fill="url(#bfBrassYoke)" stroke="#140d08" stroke-width="1.4" />
 <circle cx="${150 - yk + 12}" cy="64" r="2" fill="#8b7450" stroke="#140d08" stroke-width="0.7" />
 <circle cx="${150 + yk - 12}" cy="64" r="2" fill="#8b7450" stroke="#140d08" stroke-width="0.7" />
 <!-- Shadow cast under bell lip onto interior clapper -->
 <ellipse cx="150" cy="${sp.botY}" rx="${sp.lipW - 4}" ry="6" fill="rgba(0,0,0,0.62)" />
 <!-- Forged clapper with subtle lag class -->
 <g class="bell-clapper">
 <line x1="150" y1="${sp.botY - 12}" x2="150" y2="${sp.botY + 10}" stroke="#2a2420" stroke-width="3.6" />
 <circle cx="150" cy="${sp.botY + 12}" r="${sp.clapperR}" fill="url(#bfMetalPat)" stroke="#120d0a" stroke-width="1.6" />
 <circle cx="${148}" cy="${sp.botY + 10}" r="${(sp.clapperR * 0.34).toFixed(1)}" fill="rgba(255,232,190,0.34)" />
 </g>
 <!-- Cast bell body with cylindrical metallic shading -->
 <path d="${bodyPath}" fill="url(#bfBellCyl)" stroke="#1b140d" stroke-width="2.2" />
 <!-- Subtle patina / verdigris wash along lower shoulder crevices -->
 <path d="${bodyPath}" fill="${sp.verdigris}" opacity="0.55" style="mix-blend-mode:multiply;" />
 <!-- Anisotropic curved specular highlight band -->
 <path d="M${150 - sp.topW * 0.35} ${sp.topY + 4} Q${150 - sp.waistW * 0.32} ${sp.botY - 46} ${150 - sp.lipW * 0.42} ${sp.botY - 4}" fill="none" stroke="rgba(255,244,212,0.28)" stroke-width="4.2" stroke-linecap="round" />
 <!-- Raised sound-bow molding & inscribed waist bands -->
 <line x1="${150 - sp.lipW + 8}" y1="${soundBowY}" x2="${150 + sp.lipW - 8}" y2="${soundBowY}" stroke="rgba(22,14,8,0.58)" stroke-width="3.2" />
 <line x1="${150 - sp.lipW + 10}" y1="${soundBowY - 2}" x2="${150 + sp.lipW - 10}" y2="${soundBowY - 2}" stroke="${sp.inscribed}" stroke-width="1.0" />
 <line x1="${150 - sp.waistW - 2}" y1="${waistBandY}" x2="${150 + sp.waistW + 2}" y2="${waistBandY}" stroke="${sp.inscribed}" stroke-width="1.1" stroke-dasharray="4 2.5" />
 <line x1="${150 - sp.waistW - 2}" y1="${waistBandY - 4}" x2="${150 + sp.waistW + 2}" y2="${waistBandY - 4}" stroke="rgba(22,14,8,0.45)" stroke-width="1.2" />
 <!-- Lower bevel rim lip -->
 <path d="M${150 - sp.lipW} ${sp.botY} Q150 ${sp.botY + 5} ${150 + sp.lipW} ${sp.botY}" fill="none" stroke="${g[2]}" stroke-width="1.3" opacity="0.58" />
 </g>`;
 }

 function applyBellVisual() {
 const prof = getActiveBellProfile();
 const stops = document.querySelectorAll('#bronzeGrad stop');
 if (stops.length === 5 && Array.isArray(prof.grad)) {
 prof.grad.forEach((col, i) => stops[i].setAttribute('stop-color', col));
 }
 const desc = document.getElementById('belfryBellDesc');
 if (desc) desc.textContent = `${prof.name} — ${prof.desc} (synced to Chapel, Labyrinth & Stations)`;
 const ringBtn = document.getElementById('ringBellBtn');
 if (ringBtn) ringBtn.textContent = `🔔 Ring ${prof.name}`;

 const svg = document.getElementById('belfryBellSvg');
 if (!svg) return;
 const existingBg = document.getElementById('belfryIllumBg');
 const existingBell = document.getElementById('belfryIllumBell');
 if (!isIlluminated()) {
 if (existingBg) existingBg.remove();
 if (existingBell) existingBell.remove();
 return;
 }

 const g = Array.isArray(prof.grad) && prof.grad.length === 5
 ? prof.grad
 : ['#5a4326', '#b88c4a', '#e3be76', '#876332', '#47331c'];

 const bgMarkup = `
 <defs>
 <pattern id="bfStonePat" patternUnits="userSpaceOnUse" width="120" height="120">
 <image href="./assets/illuminated/stone-wall.webp" x="0" y="0" width="120" height="120" preserveAspectRatio="xMidYMid slice" />
 </pattern>
 <pattern id="bfOakPat" patternUnits="userSpaceOnUse" width="120" height="60">
 <image href="./assets/illuminated/aged-oak.webp" x="0" y="0" width="120" height="60" preserveAspectRatio="xMidYMid slice" />
 </pattern>
 <pattern id="bfMetalPat" patternUnits="userSpaceOnUse" width="90" height="90">
 <image href="./assets/illuminated/forged-metal.webp" x="0" y="0" width="90" height="90" preserveAspectRatio="xMidYMid slice" />
 </pattern>
 <linearGradient id="bfBellCyl" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0%" stop-color="${g[0]}" />
 <stop offset="28%" stop-color="${g[1]}" />
 <stop offset="48%" stop-color="${g[2]}" />
 <stop offset="76%" stop-color="${g[3]}" />
 <stop offset="100%" stop-color="${g[4]}" />
 </linearGradient>
 <linearGradient id="bfBrassYoke" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="#e8c878" />
 <stop offset="55%" stop-color="#9e7430" />
 <stop offset="100%" stop-color="#4e3614" />
 </linearGradient>
 <radialGradient id="bfBowlInside" cx="50%" cy="40%" r="60%">
 <stop offset="0%" stop-color="#2b1b0e" />
 <stop offset="75%" stop-color="#6b441f" />
 <stop offset="100%" stop-color="#c99546" />
 </radialGradient>
 <linearGradient id="bfGlassBlue" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0%" stop-color="#8ec5ff" />
 <stop offset="52%" stop-color="#2456a4" />
 <stop offset="100%" stop-color="#102246" />
 </linearGradient>
 <linearGradient id="bfGlassAmber" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0%" stop-color="#fff0a6" />
 <stop offset="50%" stop-color="#e09a26" />
 <stop offset="100%" stop-color="#6e3e0c" />
 </linearGradient>
 <linearGradient id="bfGlassRuby" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0%" stop-color="#ff9a8a" />
 <stop offset="52%" stop-color="#b8242e" />
 <stop offset="100%" stop-color="#4c0c14" />
 </linearGradient>
 <radialGradient id="bfChamberVig" cx="50%" cy="44%" r="64%">
 <stop offset="28%" stop-color="rgba(224,168,72,0.10)" />
 <stop offset="72%" stop-color="rgba(12,10,14,0.44)" />
 <stop offset="100%" stop-color="rgba(6,5,8,0.86)" />
 </radialGradient>
 <mask id="bfArchCut">
 <rect x="14" y="14" width="272" height="192" rx="14" fill="#fff" />
 <path d="M44 202 L44 106 Q44 30 150 26 Q256 30 256 106 L256 202 Z" fill="#000" />
 </mask>
 </defs>
 <!-- Deep recessed stone belfry chamber background -->
 <rect x="14" y="14" width="272" height="192" rx="14" fill="#110e12" />
 <path d="M44 202 L44 106 Q44 30 150 26 Q256 30 256 106 L256 202 Z" fill="url(#bfStonePat)" />
 <path d="M44 202 L44 106 Q44 30 150 26 Q256 30 256 106 L256 202 Z" fill="rgba(8,7,10,0.62)" />
 <path d="M44 202 L44 106 Q44 30 150 26 Q256 30 256 106 L256 202 Z" fill="url(#bfChamberVig)" />
 <!-- Outer masonry wall spandrels & carved bevel arch reveal -->
 <rect x="14" y="14" width="272" height="192" rx="14" fill="url(#bfStonePat)" mask="url(#bfArchCut)" />
 <rect x="14" y="14" width="272" height="192" rx="14" fill="rgba(12,10,12,0.52)" mask="url(#bfArchCut)" />
 <path d="M44 202 L44 106 Q44 30 150 26 Q256 30 256 106 L256 202" fill="none" stroke="rgba(16,13,12,0.92)" stroke-width="10" />
 <path d="M44 202 L44 106 Q44 30 150 26 Q256 30 256 106 L256 202" fill="none" stroke="rgba(220,178,96,0.28)" stroke-width="1.3" />
 <rect x="14" y="14" width="272" height="192" rx="14" fill="none" stroke="#2c2522" stroke-width="3" />
 <!-- Heavy chamfered aged-oak mounting beam with iron brackets & bolt heads (hidden for Scriptorium Bowl) -->
 ${prof.id !== 'scriptorium' ? `
 <g>
 <rect x="44" y="52" width="212" height="16" rx="2" fill="rgba(0,0,0,0.45)" />
 <rect x="44" y="48" width="212" height="15" rx="2" fill="url(#bfOakPat)" stroke="#140d08" stroke-width="1.6" />
 <line x1="46" y1="49" x2="254" y2="49" stroke="rgba(232,198,136,0.26)" stroke-width="0.9" />
 <!-- Forged-iron mounting bracket plates & bolts -->
 <rect x="44" y="46" width="16" height="19" rx="1" fill="url(#bfMetalPat)" stroke="#0d0a09" stroke-width="1" />
 <rect x="240" y="46" width="16" height="19" rx="1" fill="url(#bfMetalPat)" stroke="#0d0a09" stroke-width="1" />
 <circle cx="52" cy="51.5" r="1.5" fill="#9a8258" /><circle cx="52" cy="59.5" r="1.5" fill="#9a8258" />
 <circle cx="248" cy="51.5" r="1.5" fill="#9a8258" /><circle cx="248" cy="59.5" r="1.5" fill="#9a8258" />
 </g>` : ''}`;

 let bgG = existingBg;
 if (!bgG) {
 bgG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
 bgG.setAttribute('id', 'belfryIllumBg');
 bgG.setAttribute('pointer-events', 'none');
 const wave1 = document.getElementById('bellWave1');
 if (wave1) svg.insertBefore(bgG, wave1);
 else svg.insertBefore(bgG, svg.firstChild);
 }
 bgG.innerHTML = bgMarkup;

 const pivot = document.getElementById('bellPivotGroup');
 if (pivot) {
 let bellG = existingBell;
 if (!bellG) {
 bellG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
 bellG.setAttribute('id', 'belfryIllumBell');
 pivot.appendChild(bellG);
 }
 bellG.innerHTML = buildIlluminatedBellSvg(prof);
 }
 }
 function renderBellSelector() {
 const sel = document.getElementById('belfryBellSelector');
 if (!sel) return;
 sel.innerHTML = '';
 const activeId = getActiveBellProfile().id;
 const unlockedIds = BELL_ORDER.filter(id => BELL_PROFILES[id].check().ok);
 sel.classList.toggle('hidden', unlockedIds.length <= 1);
 unlockedIds.forEach(id => {
 const prof = BELL_PROFILES[id];
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `pill-btn${id === activeId ? ' active' : ''}`;
 b.style.fontSize = '0.68rem';
 b.textContent = prof.name;
 b.title = prof.desc;
 b.addEventListener('click', () => {
 appState.selectedBell = id;
 saveState();
 renderBellSelector();
 applyBellVisual();
 triggerBell(0.95);
 showToast(`${prof.name} selected for Belfry, Chapel, Labyrinth & Stations.`);
 });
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
 chTarget = -1;
 } else {
 softMiss();
 flashEl(b, 'miss', 500);
 setStatus(`Not Beat ${i + 1}. Tap Hear Again to compare the two phrases.`);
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
 onEnter.belfry = () => { renderHours(); updateVigilUI(); renderVigilLog(); renderBellSelector(); };
 onVisualModeChange(() => applyBellVisual());
 renderVigilLog();
 updateVigilUI();
 }

