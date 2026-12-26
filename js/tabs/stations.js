import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { chimesEnabled, playChord, getActiveBellProfile, synthesizeBell } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';

/* ============================================================
 * 7. TAB 5 — 14 STATIONS OF THE CROSS
 * ============================================================ */
 export function initStations() {
 const STATIONS = [
 { r: 'I', t: 'Jesus is condemned to death', s: 'MARK 15:15', ref: 'Stand in stillness before unjust judgment. Release haste and harshness.', pray: 'Lord, grant us a gentle and steadfast heart.', vr: 'V. We adore You, O Christ, and we bless You. · R. Because by Your holy cross You have redeemed the world.', bg: '#22427c', motif: 'gavel' },
 { r: 'II', t: 'Jesus takes up His cross', s: 'JOHN 19:17', ref: 'Notice the weight you carry today, and place it silently beside His.', pray: 'Teach us to walk with humility and courage.', vr: 'V. We lift the burden in quietness. · R. And learn the gentleness of the yoke.', bg: '#1e6b4f', motif: 'beam' },
 { r: 'III', t: 'Jesus falls the first time', s: 'ISAIAH 53:4', ref: 'Grace meets us precisely where our own strength runs out.', pray: 'Lift us gently whenever we stumble.', vr: 'V. When our footing fails on the stone. · R. Your mercy holds us from beneath.', bg: '#6a2e63', motif: 'kneel' },
 { r: 'IV', t: 'Jesus meets His mother', s: 'LUKE 2:35', ref: 'Simply staying present in love is a sacred gift.', pray: 'Grant us quiet fidelity when the road grows dark.', vr: 'V. In sorrow that needs no speech. · R. Love remains faithfully beside us.', bg: '#22427c', motif: 'heart' },
 { r: 'V', t: 'Simon helps carry the cross', s: 'MARK 15:21', ref: 'We are made to bear one another’s burdens in humility.', pray: 'Open our eyes to neighbors who need a steady shoulder.', vr: 'V. Called from the roadside to share. · R. May we never pass by in haste.', bg: '#1e6b4f', motif: 'hands' },
 { r: 'VI', t: 'Veronica wipes the face of Jesus', s: 'PSALM 27:8', ref: 'Small acts of kindness leave a lasting imprint of grace.', pray: 'Help us recognize Your face in every soul.', vr: 'V. A linen cloth offered in stillness. · R. Keeps the true image of mercy.', bg: '#6a2e63', motif: 'veil' },
 { r: 'VII', t: 'Jesus falls the second time', s: 'PSALM 22:14', ref: 'Pause for a quiet breath and bring recurring struggles into mercy.', pray: 'Renew our perseverance when burdens return.', vr: 'V. Again the weight presses low. · R. Renew our breath for the next pace.', bg: '#22427c', motif: 'kneel' },
 { r: 'VIII', t: 'Jesus meets the women of Jerusalem', s: 'LUKE 23:28', ref: 'True compassion remembers the sorrow of others.', pray: 'Turn our sympathy into faithful prayer.', vr: 'V. Tears shed for the city’s grief. · R. Teach us to weep with those who weep.', bg: '#1e6b4f', motif: 'tears' },
 { r: 'IX', t: 'Jesus falls the third time', s: 'LAMENTATIONS 3:22', ref: 'Rest in the quiet truth that mercy never ceases.', pray: 'Be our strength when we feel spent.', vr: 'V. At the threshold of exhaustion. · R. Your compassions are new every morning.', bg: '#6a2e63', motif: 'stone' },
 { r: 'X', t: 'Jesus is stripped of His garments', s: 'JOHN 19:23', ref: 'Let go of what you cling to unnecessarily so you may rest lightly.', pray: 'Clothe our hearts in quiet humility.', vr: 'V. Stripped of all outward shelter. · R. We find our refuge in You alone.', bg: '#22427c', motif: 'robe' },
 { r: 'XI', t: 'Jesus is nailed to the cross', s: 'LUKE 23:34', ref: 'Hold in silence someone who needs forgiveness.', pray: 'Heal our sharpness with Your mercy.', vr: 'V. Father, forgive them. · R. Release every bitter debt we hold.', bg: '#1e6b4f', motif: 'nails' },
 { r: 'XII', t: 'Jesus dies on the cross', s: 'LUKE 23:46', ref: 'Keep a moment of deep stillness in gratitude for love given completely.',pray: 'Into Your hands we entrust this quiet day.', vr: 'V. Into Your hands I commend my spirit. · R. Peace beyond all measure.', bg: '#2b1b2e', motif: 'chalice' },
 { r: 'XIII', t: 'Jesus is taken down from the cross', s: 'JOHN 19:38', ref: 'Grief is held tenderly by faithful hands, unhurried by fear.', pray: 'Wrap every grieving heart in Your peace.', vr: 'V. Gently lifted from the timber. · R. Rest in the arms of faithful love.', bg: '#6a2e63', motif: 'cradle' },
 { r: 'XIV', t: 'Jesus is laid in the tomb', s: 'JOHN 19:41', ref: 'All is still—the quiet hush before the dawn of morning light.', pray: 'Help us wait in peaceful hope until morning comes.', vr: 'V. Sealed in the garden hush. · R. Keep watch for the morning star.', bg: '#22427c', motif: 'tomb' }
 ];

 const WALK_KEY = 'abbey_stations_walk_v1';
 function loadWalk() {
 try {
 const p = JSON.parse(localStorage.getItem(WALK_KEY) || '{}');
 return {
 idx: Number.isFinite(Number(p.idx)) ? Math.max(0, Math.min(13, Number(p.idx))) : 0,
 visited: Array.isArray(p.visited) ? p.visited.filter(n => n >= 0 && n < 14) : [0],
 guided: Boolean(p.guided),
 bellOn: typeof p.bellOn === 'boolean' ? p.bellOn : true,
 mode: p.mode === 'versicle' ? 'versicle' : 'short',
 lastPauseSec: [15, 30, 60].includes(Number(p.lastPauseSec)) ? Number(p.lastPauseSec) : 30
 };
 } catch (e) { return { idx: 0, visited: [0], guided: false, bellOn: true, mode: 'short', lastPauseSec: 30 }; }
 }
 function saveWalk() {
 try {
 localStorage.setItem(WALK_KEY, JSON.stringify({
 idx: stIdx, visited: Array.from(visited), guided: guidedWalk, bellOn: stationBellOn, mode: prayerMode, lastPauseSec
 }));
 } catch (e) {}
 }

 const saved = loadWalk();
 let stIdx = saved.idx, stRecorded = false, pauseTimer = null, guidedWalk = saved.guided, stationBellOn = saved.bellOn, prayerMode = saved.mode, lastPauseSec = saved.lastPauseSec;
 const visited = new Set(saved.visited);

 function motifSvg(motif) {
 if (motif === 'chalice') return '<path d="M106 106 L134 106 Q132 124 120 126 Q108 124 106 106 Z M120 126 L120 138 M108 138 L132 138" fill="none" stroke="#fff7d6" stroke-width="2.4" />';
 if (motif === 'veil') return '<path d="M104 106 Q120 100 136 106 L133 136 Q120 140 107 136 Z" fill="rgba(255,247,214,0.22)" stroke="#fff7d6" stroke-width="2" />';
 if (motif === 'stone') return '<ellipse cx="120" cy="124" rx="18" ry="12" fill="rgba(255,247,214,0.22)" stroke="#fff7d6" stroke-width="2.2" />';
 if (motif === 'tomb') return '<path d="M104 136 L104 116 A16 16 0 0 1 136 116 L136 136 Z" fill="rgba(255,247,214,0.20)" stroke="#fff7d6" stroke-width="2.2" />';
 return '<circle cx="120" cy="120" r="12" fill="#c43e22" stroke="#2f1e12" stroke-width="2" />';
 }

 function stationSvg(st, i) {
 let dots = '';
 for (let d = 0; d < 24; d++) {
 const a = (d / 24) * Math.PI * 2;
 dots += `<circle cx="${(120 + Math.cos(a) * 102).toFixed(1)}" cy="${(120 + Math.sin(a) * 102).toFixed(1)}" r="2.2" fill="#c43e22" />`;
 }
 return `<circle cx="120" cy="120" r="110" fill="#f3e6c8" stroke="#3c2616" stroke-width="3" />${dots}<circle cx="120" cy="120" r="88" fill="${st.bg}" stroke="#3c2616" stroke-width="3" /><circle cx="120" cy="120" r="52" fill="none" stroke="#e0a826" stroke-width="5" opacity="0.85" /><g transform="rotate(${(i * 15) % 90} 120 120)" opacity="0.22"><rect x="84" y="84" width="72" height="72" fill="none" stroke="#f5ecd7" stroke-width="2" /></g><path d="M111 66 L129 66 L127 111 L168 109 L168 131 L127 129 L129 174 L111 174 L113 129 L72 131 L72 109 L113 111 Z" fill="#e0a826" stroke="#2f1e12" stroke-width="2.5" />${motifSvg(st.motif)}`;
 }

 function chimeStationStep(freq = 196.0) {
 if (!stationBellOn || !chimesEnabled) return;
 const prof = getActiveBellProfile();
 const ratio = Math.max(0.82, Math.min(1.22, freq / 196.0));
 synthesizeBell(prof, 0.72, prof.base * ratio, 4.2);
 }

 function stopPause() {
 if (pauseTimer) { clearInterval(pauseTimer); pauseTimer = null; }
 document.getElementById('pauseProgressBar').style.width = '0%';
 document.getElementById('pauseStatusText').textContent = 'Ready';
 document.getElementById('pauseBreathCue').textContent = '';
 document.getElementById('pauseStopBtn').classList.add('hidden');
 }

 function startPause(sec, autoAdvanceAfter = false) {
 stopPause();
 lastPauseSec = sec;
 saveWalk();
 let el = 0;
 document.getElementById('pauseStopBtn').classList.remove('hidden');
 document.getElementById('pauseStatusText').textContent = `${autoAdvanceAfter ? 'Guided · ' : 'Silence · '}${sec}s`;
 chimeStationStep(174.61);
 pauseTimer = setInterval(() => {
 el += 0.25;
 const cycle = el % 12;
 document.getElementById('pauseBreathCue').textContent = cycle < 4 ? 'Inhale' : (cycle < 7 ? 'Hold' : 'Release');
 document.getElementById('pauseProgressBar').style.width = `${Math.min(100, (el / sec) * 100)}%`;
 document.getElementById('pauseStatusText').textContent = `${autoAdvanceAfter ? 'Guided · ' : 'Silence · '}${Math.max(0, Math.ceil(sec - el))}s`;
 if (el >= sec) {
 stopPause();
 chimeStationStep(523.25);
 if (autoAdvanceAfter && stIdx < STATIONS.length - 1) {
 stIdx++; visited.add(stIdx); saveWalk(); renderStation();
 startPause(lastPauseSec, true);
 } else if (autoAdvanceAfter && stIdx === STATIONS.length - 1) {
 if (!stRecorded) { stRecorded = true; appState.stationsCompleted += 1; saveState(); }
 showToast('Via Crucis complete.');
 renderStation();
 } else {
 document.getElementById('pauseStatusText').textContent = 'Amen — Pause complete';
 }
 }
 }, 250);
 }

 function renderStation() {
 const st = STATIONS[stIdx];
 document.getElementById('stationCounterBadge').textContent = `Station ${st.r} of XIV`;
 const visBadge = document.getElementById('stationVisitedBadge');
 if (visBadge) visBadge.textContent = `${visited.size} / 14 Visited`;
 document.getElementById('stationRoman').textContent = `STATION ${st.r}`;
 document.getElementById('stationTitle').textContent = st.t;
 document.getElementById('stationSvg').innerHTML = stationSvg(st, stIdx);
 document.getElementById('stationScripture').textContent = st.s;
 document.getElementById('stationReflection').textContent = st.ref;
 document.getElementById('stationPrayer').textContent = prayerMode === 'versicle' ? `${st.pray} ${st.vr}` : st.pray;

 const frameEl = document.getElementById('stationFramingStrip');
 if (stIdx === 0) {
 frameEl.textContent = 'Opening: We gather our steps in quiet reverence along the way of the cross.';
 frameEl.classList.remove('hidden');
 } else if (stIdx === STATIONS.length - 1) {
 frameEl.textContent = 'Closing: In the garden stillness, all labors rest in unhurried hope.';
 frameEl.classList.remove('hidden');
 } else {
 frameEl.classList.add('hidden');
 }

 document.getElementById('stationGuidedBtn').classList.toggle('active', guidedWalk);
 document.getElementById('stationGuidedBtn').textContent = `Guided Walk: ${guidedWalk ? 'On' : 'Off'}`;
 document.getElementById('stationBellToggleBtn').classList.toggle('active', stationBellOn);
 document.getElementById('stationBellToggleBtn').textContent = `Station Bell: ${stationBellOn ? 'On' : 'Off'}`;
 document.querySelectorAll('[data-st-mode]').forEach(b => b.classList.toggle('active', b.getAttribute('data-st-mode') === prayerMode));

 const last = stIdx === STATIONS.length - 1;
 document.getElementById('stationPrevBtn').disabled = stIdx === 0;
 document.getElementById('stationNextBtn').classList.toggle('hidden', last);
 const comp = document.getElementById('stationCompleteBtn');
 comp.classList.toggle('hidden', !last);
 comp.textContent = stRecorded ? 'Walk Again from I' : '✠ Mark Walk Complete';

 const strip = document.getElementById('stationStrip'); strip.innerHTML = '';
 STATIONS.forEach((item, i) => {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `pill-btn${i === stIdx ? ' active' : visited.has(i) ? ' done' : ''}`;
 b.textContent = item.r;
 b.addEventListener('click', () => { stopPause(); stIdx = i; visited.add(i); saveWalk(); renderStation(); chimeStationStep(174.61 + (i % 4) * 18); if (guidedWalk) startPause(lastPauseSec, true); });
 strip.appendChild(b);
 });
 }

 document.getElementById('stationPrevBtn').addEventListener('click', () => { if (stIdx > 0) { stopPause(); stIdx--; visited.add(stIdx); saveWalk(); renderStation(); chimeStationStep(196.0); } });
 document.getElementById('stationNextBtn').addEventListener('click', () => { if (stIdx < STATIONS.length - 1) { stopPause(); stIdx++; visited.add(stIdx); saveWalk(); renderStation(); chimeStationStep(523.25); if (guidedWalk) startPause(lastPauseSec, true); } });
 document.getElementById('pause15Btn').addEventListener('click', () => startPause(15, guidedWalk));
 document.getElementById('pause30Btn').addEventListener('click', () => startPause(30, guidedWalk));
 document.getElementById('pause60Btn').addEventListener('click', () => startPause(60, guidedWalk));
 document.getElementById('pauseStopBtn').addEventListener('click', () => { guidedWalk = false; saveWalk(); stopPause(); renderStation(); });

 document.getElementById('stationGuidedBtn').addEventListener('click', () => {
 guidedWalk = !guidedWalk; saveWalk(); renderStation();
 if (guidedWalk && !pauseTimer) startPause(lastPauseSec, true);
 });
 document.getElementById('stationBellToggleBtn').addEventListener('click', () => {
 stationBellOn = !stationBellOn; saveWalk(); renderStation();
 });
 document.getElementById('stationNextUnvisitedBtn').addEventListener('click', () => {
 const next = STATIONS.findIndex((_, i) => !visited.has(i));
 if (next === -1) { showToast('All XIV stations visited in this walk.'); return; }
 stopPause(); stIdx = next; visited.add(stIdx); saveWalk(); renderStation(); chimeStationStep(220.0);
 });
 document.querySelectorAll('[data-st-mode]').forEach(btn => {
 btn.addEventListener('click', () => { prayerMode = btn.getAttribute('data-st-mode'); saveWalk(); renderStation(); });
 });
 document.getElementById('stationSaveCellBtn').addEventListener('click', () => {
 const st = STATIONS[stIdx];
 const CELL_KEY = 'abbey_cell_entries_v1';
 try {
 const arr = JSON.parse(localStorage.getItem(CELL_KEY) || '[]');
 if (!Array.isArray(arr)) return;
 const now = new Date();
 arr.unshift({
 id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
 title: `Station ${st.r} — ${st.t}`,
 body: `${st.s}
${st.ref}
${st.pray}`,
 category: 'Vigil Note',
 tags: ['stations', 'via-crucis'],
 createdAt: now.getTime(),
 dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
 hour: now.getHours() < 6 ? 'Lauds' : (now.getHours() < 12 ? 'Terce' : (now.getHours() < 18 ? 'None' : 'Vespers')),
 starred: false
 });
 localStorage.setItem(CELL_KEY, JSON.stringify(arr));
 showToast(`Saved Station ${st.r} to The Cell.`);
 checkAllUnlocks(true);
 chimeStationStep(246.94);
 } catch (e) {}
 });

 document.getElementById('stationCompleteBtn').addEventListener('click', () => {
 if (!stRecorded) { stRecorded = true; appState.stationsCompleted += 1; saveState(); playChord(); renderStation(); }
 else { stRecorded = false; visited.clear(); visited.add(0); stIdx = 0; saveWalk(); renderStation(); }
 });

 // Touch swipe left/right on the station card for mobile/tablet
 const swipeCard = document.getElementById('stationSwipeCard');
 if (swipeCard) {
 let swipeStartX = null, swipeStartY = null;
 swipeCard.addEventListener('pointerdown', e => {
 swipeStartX = e.clientX;
 swipeStartY = e.clientY;
 });
 swipeCard.addEventListener('pointerup', e => {
 if (swipeStartX === null) return;
 const dx = e.clientX - swipeStartX;
 const dy = e.clientY - swipeStartY;
 swipeStartX = null; swipeStartY = null;
 if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
 if (dx < 0 && stIdx < STATIONS.length - 1) {
 stopPause(); stIdx++; visited.add(stIdx); saveWalk(); renderStation(); chimeStationStep(523.25); if (guidedWalk) startPause(lastPauseSec, true);
 } else if (dx > 0 && stIdx > 0) {
 stopPause(); stIdx--; visited.add(stIdx); saveWalk(); renderStation(); chimeStationStep(196.0);
 }
 }
 });
 swipeCard.addEventListener('pointercancel', () => { swipeStartX = null; swipeStartY = null; });
 }
 onEnter.stations = renderStation;
 renderStation();
 }

