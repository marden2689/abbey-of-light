import { appState, saveState } from './state.js';
import { BELL_PROFILES, BELL_ORDER } from './audio.js';

 let toastTimer = null;
 const toastQueue = [];
 let toastShowing = false;
 function pumpToastQueue() {
 const el = document.getElementById('abbeyToast');
 if (!el) { toastQueue.length = 0; toastShowing = false; return; }
 if (toastQueue.length === 0) { toastShowing = false; return; }
 toastShowing = true;
 const item = toastQueue.shift();
 el.textContent = item.msg;
 el.classList.add('visible');
 toastTimer = setTimeout(() => {
 el.classList.remove('visible');
 toastTimer = setTimeout(() => {
 toastShowing = false;
 pumpToastQueue();
 }, 260);
 }, item.dur);
 }
 export function showToast(msg, queued = false, dur = 2400) {
 const el = document.getElementById('abbeyToast');
 if (!el) return;
 if (queued) {
 toastQueue.push({ msg, dur: Math.max(dur, 2900) });
 if (!toastShowing) pumpToastQueue();
 return;
 }
 if (toastShowing && toastQueue.length > 0) {
 toastQueue.unshift({ msg, dur });
 return;
 }
 if (toastTimer) clearTimeout(toastTimer);
 toastShowing = true;
 el.textContent = msg;
 el.classList.add('visible');
 toastTimer = setTimeout(() => {
 el.classList.remove('visible');
 toastTimer = setTimeout(() => {
 toastShowing = false;
 pumpToastQueue();
 }, 240);
 }, dur);
 }

 /* ============================================================
 * 2A. CENTRALIZED UNLOCK SYSTEM, METRICS & CELL LEDGER
 * ============================================================ */
 export const CLOISTER_SIGHTINGS_KEY = 'abbey_cloister_sightings_v1';
 export const SEEN_UNLOCKS_KEY = 'abbey_seen_unlocks_v2';
 export const unlockRefreshCallbacks = [];

 export function getCloisterSightings() {
 try {
 const p = JSON.parse(localStorage.getItem(CLOISTER_SIGHTINGS_KEY) || '{}');
 return { count: Number(p.count) || 0, last: typeof p.last === 'string' ? p.last : '' };
 } catch (e) { return { count: 0, last: '' }; }
 }

 export function getUnlockMetrics() {
 const totalCandles = (appState.chapelSettings && Number(appState.chapelSettings.totalKindled)) || 0;
 let cellEntries = 0;
 try {
 const raw = localStorage.getItem('abbey_cell_entries_v1');
 const arr = raw ? JSON.parse(raw) : [];
 if (Array.isArray(arr)) cellEntries = arr.length;
 } catch (e) {}
 const winRestored = Array.isArray(appState.windowsRestored) ? appState.windowsRestored : [];
 const plateDone = Array.isArray(appState.platesIlluminated) ? appState.platesIlluminated : [];
 const winChCount = (ch) => {
  const start = (ch - 1) * 12 + 1;
  let c = 0;
  for (let n = start; n < start + 12; n++) {
   if (winRestored.includes('w' + n)) c++;
  }
  return c;
 };
 const winCh1 = winChCount(1);
 const winCh2 = winChCount(2);
 const winCh3 = winChCount(3);
 const winCh4 = winChCount(4);
 const winCh5 = winChCount(5);
 const winCh6 = winChCount(6);
 const winCh7 = winChCount(7);
 const plateCh1 = ['p1','p2','p3','p4','p5','p6','p7','p8','p9','p10','p11','p12'].filter(id => plateDone.includes(id)).length;
 const plateCh2 = ['p13','p14','p15','p16','p17','p18','p19','p20','p21','p22','p23','p24'].filter(id => plateDone.includes(id)).length;
 return {
 candles: totalCandles,
 entries: cellEntries,
 plates: plateDone.length,
 windows: winRestored.length,
 winCh1, winCh2, winCh3, winCh4, winCh5, winCh6, winCh7, plateCh1, plateCh2,
 vigils: Number(appState.vigilsCompleted) || 0,
 walks: Number(appState.walks) || 0,
 stations: Number(appState.stationsCompleted) || 0,
 silenceMin: Number(appState.silenceMinutes) || 0,
 sightings: getCloisterSightings().count
 };
 }

 export const CELL_DECOR_CATALOG = [
 { id: 'cross', slot: 'left', icon: '✠', name: 'Carved Cross', starter: true, req: 'Starter', check: () => ({ ok: true, prog: '' }) },
 { id: 'hourglass', slot: 'right', icon: '⏳', name: 'Hourglass', req: 'Complete 1 Belfry vigil', check: (m) => ({ ok: m.vigils >= 1, prog: `${Math.min(m.vigils, 1)}/1 vigil` }) },
 { id: 'sill_ivy', slot: 'trim', icon: '🍃', name: 'Stone Sill & Ivy', req: 'Restore 1 Stained-Glass window', check: (m) => ({ ok: m.windows >= 1, prog: `${Math.min(m.windows, 1)}/1 window` }) },
 { id: 'miniature', slot: 'left', icon: '🖼', name: 'Illuminated Leaf', req: 'Illuminate 1 Scriptorium plate', check: (m) => ({ ok: m.plates >= 1, prog: `${Math.min(m.plates, 1)}/1 plate` }) },
 { id: 'lunar', slot: 'right', icon: '☾', name: 'Lunar Chart', req: 'Complete 2 Labyrinth walks', check: (m) => ({ ok: m.walks >= 2, prog: `${Math.min(m.walks, 2)}/2 walks` }) },
 { id: 'rosary', slot: 'left', icon: '📿', name: 'Hanging Rosary', req: 'Kindle 4 total Chapel candles', check: (m) => ({ ok: m.candles >= 4, prog: `${Math.min(m.candles, 4)}/4 candles` }) },
 { id: 'bookshelf', slot: 'left', icon: '📚', name: 'Floating Shelf', req: 'Save 5 Cell journal entries', check: (m) => ({ ok: m.entries >= 5, prog: `${Math.min(m.entries, 5)}/5 entries` }) },
 { id: 'herbs', slot: 'right', icon: '🌿', name: 'Dried Herbs', req: 'Kindle 8 total Chapel candles', check: (m) => ({ ok: m.candles >= 8, prog: `${Math.min(m.candles, 8)}/8 candles` }) },
 { id: 'curtains', slot: 'trim', icon: '🪟', name: 'Linen Curtains', req: 'Accumulate 20m of silent vigil', check: (m) => ({ ok: m.silenceMin >= 20, prog: `${Math.min(m.silenceMin, 20)}/20 min` }) }
 ];

 export const HEARTH_AIR_CATALOG = [
 { id: 'dorian', group: 'gen', label: 'Evening Air · D Dorian', shortLabel: 'Evening Air', starter: true, req: 'Starter', check: () => ({ ok: true, prog: '' }) },
 { id: 'pentatonic', group: 'gen', label: 'Highland Mist · D Pent', shortLabel: 'Highland Mist', starter: true, req: 'Starter', check: () => ({ ok: true, prog: '' }) },
 { id: 'mixolydian', group: 'gen', label: 'Iona Lullaby · G Mixo', shortLabel: 'Iona Lullaby', req: 'Complete 1 Labyrinth walk', check: (m) => ({ ok: m.walks >= 1, prog: `${Math.min(m.walks, 1)}/1 walk` }) },
 { id: 'aeolian', group: 'gen', label: 'Still Strings · A Minor', shortLabel: 'Still Strings', req: 'Save 2 Cell journal entries', check: (m) => ({ ok: m.entries >= 2, prog: `${Math.min(m.entries, 2)}/2 entries` }) },
 { id: 'sibheag', group: 'trad', label: 'Sí Bheag, Sí Mhór', shortLabel: 'Sí Bheag, Sí Mhór', req: 'Kindle 3 total Chapel candles', check: (m) => ({ ok: m.candles >= 3, prog: `${Math.min(m.candles, 3)}/3 candles` }) },
 { id: 'ashgrove', group: 'trad', label: 'Ash Grove Air', shortLabel: 'Ash Grove Air', req: 'Complete 1 Stations of the Cross walk', check: (m) => ({ ok: m.stations >= 1, prog: `${Math.min(m.stations, 1)}/1 walk` }) },
 { id: 'planxty', group: 'trad', label: 'Oh, Banquet Not', shortLabel: 'Oh, Banquet Not', req: 'Restore 2 Stained-Glass windows', check: (m) => ({ ok: m.windows >= 2, prog: `${Math.min(m.windows, 2)}/2 windows` }) },
 { id: 'southwind', group: 'trad', label: 'The South Wind', shortLabel: 'The South Wind', req: 'Log 3 Cloister bird or firefly sightings', check: (m) => ({ ok: m.sightings >= 3, prog: `${Math.min(m.sightings, 3)}/3 sightings` }) },
 { id: 'eleanor', group: 'trad', label: 'Neillí Pluincéad', shortLabel: 'Neillí Pluincéad', req: 'Illuminate 4 Scriptorium plates', check: (m) => ({ ok: m.plates >= 4, prog: `${Math.min(m.plates, 4)}/4 plates` }) },
 { id: 'carolan', group: 'trad', label: 'Carolan’s Concerto', shortLabel: 'Carolan’s Concerto', req: 'Accumulate 15m of silent vigil', check: (m) => ({ ok: m.silenceMin >= 15, prog: `${Math.min(m.silenceMin, 15)}/15 min` }) },
 { id: 'fannypower', group: 'trad', label: 'Fainní Ní Poer', shortLabel: 'Fainní Ní Poer', req: 'Restore 6 Stained-Glass windows', check: (m) => ({ ok: m.windows >= 6, prog: `${Math.min(m.windows, 6)}/6 windows` }) },
 { id: 'scarborough', group: 'trad', label: 'Scarborough Fair', shortLabel: 'Scarborough Fair', req: 'Kindle 15 total Chapel candles', check: (m) => ({ ok: m.candles >= 15, prog: `${Math.min(m.candles, 15)}/15 candles` }) },
 { id: 'foggydew', group: 'trad', label: 'The Foggy Dew', shortLabel: 'The Foggy Dew', req: 'Accumulate 35m of silent vigil', check: (m) => ({ ok: m.silenceMin >= 35, prog: `${Math.min(m.silenceMin, 35)}/35 min` }) },
 { id: 'hewlett', group: 'trad', label: 'Hewlett', shortLabel: 'Hewlett', req: 'Complete Chapter I (12/12) of Windows or Plates', check: (m) => ({ ok: m.winCh1 >= 12 || m.plateCh1 >= 12, prog: `${Math.max(m.winCh1, m.plateCh1)}/12` }) }
 ];
 const HEARTH_AIR_MAP = Object.fromEntries(HEARTH_AIR_CATALOG.map(a => [a.id, a]));

 export function isHearthAirUnlocked(modeKey, m) {
 const item = HEARTH_AIR_MAP[modeKey];
 if (!item) return true;
 if (item.starter) return true;
 return item.check(m || getUnlockMetrics()).ok;
 }

 export const CHAPTER_UNLOCKS = {
 windows: [
 { id: 'win_ch1', name: 'Chapter I — Geometric Roses', starter: true, req: 'Starter', check: () => ({ ok: true, prog: '' }) },
 { id: 'win_ch2', name: 'Chapter II — Ornate Traceries', req: 'Restore all 12 Chapter I windows', check: (m) => ({ ok: m.winCh1 >= 12, prog: `${m.winCh1}/12` }) },
 { id: 'win_ch3', name: 'Chapter III — Grand Cathedral', req: 'Restore all 12 Chapter II windows', check: (m) => ({ ok: m.winCh2 >= 12, prog: `${m.winCh2}/12` }) },
 { id: 'win_ch4', name: 'Chapter IV — The Saints', starter: true, req: 'Themed Collection', check: (m) => ({ ok: true, prog: `${m.winCh4}/12` }) },
 { id: 'win_ch5', name: 'Chapter V — Witnesses & Mystics', starter: true, req: 'Themed Collection', check: (m) => ({ ok: true, prog: `${m.winCh5}/12` }) },
 { id: 'win_ch6', name: 'Chapter VI — The Old Testament', starter: true, req: 'Themed Collection', check: (m) => ({ ok: true, prog: `${m.winCh6}/12` }) },
 { id: 'win_ch7', name: 'Chapter VII — The New Testament', starter: true, req: 'Themed Collection', check: (m) => ({ ok: true, prog: `${m.winCh7}/12` }) }
 ],
 plates: [
 { id: 'ms_ch1', name: 'Chapter I', starter: true, req: 'Starter', check: () => ({ ok: true, prog: '' }) },
 { id: 'ms_ch2', name: 'Chapter II', req: 'Illuminate all 12 Chapter I plates', check: (m) => ({ ok: m.plateCh1 >= 12, prog: `${m.plateCh1}/12` }) },
 { id: 'ms_ch3', name: 'Chapter III', req: 'Illuminate all 12 Chapter II plates', check: (m) => ({ ok: m.plateCh2 >= 12, prog: `${m.plateCh2}/12` }) }
 ]
 };

 function getUnlockCategories() {
 const m = getUnlockMetrics();
 const bellOrderLedger = ['bronze', 'scriptorium', 'carillon', 'sanctus', 'iona', 'bourdon'];
 return [
 {
 key: 'bells',
 icon: '🔔',
 title: 'Belfry Bells',
 toastPrefix: 'Bell Unlocked',
 items: bellOrderLedger.map(id => {
 const p = BELL_PROFILES[id];
 const st = p.check();
 return { key: 'bell:' + id, name: p.name, starter: id === 'bronze', req: p.unlockText, ok: st.ok, prog: st.prog };
 })
 },
 {
 key: 'winChapters',
 icon: '❖',
 title: 'Window Chapters',
 toastPrefix: 'Stained-Glass Unlocked',
 items: CHAPTER_UNLOCKS.windows.map(c => {
 const st = c.check(m);
 return { key: 'wch:' + c.id, name: c.name, starter: Boolean(c.starter), req: c.req, ok: st.ok, prog: st.prog };
 })
 },
 {
 key: 'plateChapters',
 icon: '✒',
 title: 'Scriptorium Chapters',
 toastPrefix: 'Scriptorium Unlocked',
 items: CHAPTER_UNLOCKS.plates.map(c => {
 const st = c.check(m);
 return { key: 'pch:' + c.id, name: c.name, starter: Boolean(c.starter), req: c.req, ok: st.ok, prog: st.prog };
 })
 },
 {
 key: 'decor',
 icon: '🖼',
 title: 'Cell Decorations',
 toastPrefix: 'Cell Décor Unlocked',
 items: CELL_DECOR_CATALOG.map(d => {
 const st = d.check(m);
 return { key: 'decor:' + d.id, name: d.name, starter: Boolean(d.starter), req: d.req, ok: st.ok, prog: st.prog };
 })
 },
 {
 key: 'songs',
 icon: '🎶',
 title: 'Hearth Songs',
 toastPrefix: 'Hearth Song Unlocked',
 items: HEARTH_AIR_CATALOG.map(a => {
 const st = a.check(m);
 return { key: 'song:' + a.id, name: a.shortLabel, starter: Boolean(a.starter), req: a.req, ok: st.ok, prog: st.prog };
 })
 }
 ];
 }

 export function renderUnlockLedger() {
 const grid = document.getElementById('cellUnlockLedgerGrid');
 const badge = document.getElementById('cellLedgerTotalBadge');
 if (!grid) return;
 const cats = getUnlockCategories();
 let totalUnlocked = 0, totalAll = 0;
 grid.innerHTML = '';
 cats.forEach(cat => {
 const unlocked = cat.items.filter(x => x.ok);
 const locked = cat.items.filter(x => !x.ok);
 totalUnlocked += unlocked.length;
 totalAll += cat.items.length;
 const pct = Math.round((unlocked.length / Math.max(1, cat.items.length)) * 100);
 const nextItem = locked[0] || null;

 const card = document.createElement('div');
 card.className = 'ledger-cat-card';
 const chipsHtml = unlocked.map(u => `<span class="ledger-chip">${u.name}</span>`).join('');
 const nextHtml = nextItem
 ? `<div class="ledger-next-hint">Next: ${nextItem.req} <strong>(${nextItem.prog})</strong></div>`
 : `<div class="ledger-next-hint" style="color:#8fd9b6;">✦ All unlocked</div>`;

 card.innerHTML = `
 <div class="ledger-cat-head">
 <span>${cat.icon} ${cat.title}</span>
 <span class="ledger-cat-count">${unlocked.length} / ${cat.items.length}</span>
 </div>
 <div class="ledger-prog-track"><div class="ledger-prog-fill" style="width:${pct}%;"></div></div>
 ${nextHtml}
 <div class="ledger-chips">${chipsHtml}</div>
 `;
 grid.appendChild(card);
 });
 if (badge) badge.textContent = `${totalUnlocked} / ${totalAll} Unlocked`;
 }

 let unlockBootstrapped = false;
 export function checkAllUnlocks(announce = true) {
 let seen = null;
 let firstRun = false;
 try {
 const raw = localStorage.getItem(SEEN_UNLOCKS_KEY);
 if (raw === null) { firstRun = true; seen = []; }
 else {
 const parsed = JSON.parse(raw);
 seen = Array.isArray(parsed) ? parsed : [];
 }
 } catch (e) { seen = []; }

 const cats = getUnlockCategories();
 const newly = [];
 let changed = false;

 cats.forEach(cat => {
 cat.items.forEach(item => {
 if (item.ok && !seen.includes(item.key)) {
 seen.push(item.key);
 changed = true;
 if (!item.starter && !firstRun && unlockBootstrapped && announce) {
 newly.push(`✦ ${cat.toastPrefix}: ${item.name}`);
 }
 }
 });
 });

 if (firstRun || changed) {
 try { localStorage.setItem(SEEN_UNLOCKS_KEY, JSON.stringify(seen)); } catch (e) {}
 }
 unlockBootstrapped = true;

 if (newly.length > 0) {
 newly.forEach(msg => showToast(msg, true, 3200));
 }
 renderUnlockLedger();
 unlockRefreshCallbacks.forEach(fn => { try { fn(); } catch (e) {} });
 }

