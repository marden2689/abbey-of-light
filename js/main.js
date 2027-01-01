import { initNav, onEnter, switchTab } from './core/nav.js';
import { appState, saveState, updateStats } from './core/state.js';
import { audioCtx, chimesEnabled, ensureAudio, playChime, BELL_PROFILES, getActiveBellProfile, synthesizeBell, initSoundToggle, resumeAudioIfNeeded, AbbeyShared } from './core/audio.js';
import { showToast, checkAllUnlocks } from './core/unlocks.js';
import { initLabyrinth } from './tabs/labyrinth.js';
import { initChapel } from './tabs/chapel.js';
import { initWindows } from './tabs/windows.js';
import { initScriptorium } from './tabs/scriptorium.js';
import { initLoom } from './tabs/loom.js';
import { initStations } from './tabs/stations.js';
import { initCloister } from './tabs/cloister.js';
import { initBelfry } from './tabs/belfry.js';
import { initHearth } from './tabs/hearth.js';
import { initGamesTable } from './tabs/games-table.js';
import { initComputus } from './tabs/computus.js';
import { initCell, initCellDesk } from './tabs/cell.js';
import { initLibrary } from './tabs/library.js';
import { initRosary } from './tabs/rosary.js';
import { initLectioDivina } from './tabs/lectio-divina.js';
import { initCourtyard } from './tabs/courtyard.js';
import { initApiary } from './tabs/apiary.js';
import { initGarden } from './tabs/garden.js';
import { initCoastalScenes } from './core/coastal-scenes.js';
import { initVisualMode } from './core/visual-mode.js';
import { renderDevVersionBadge } from './core/version.js';

function bootAbbey() {
  initVisualMode();
  initNav();
  initSoundToggle();
  renderDevVersionBadge();

 /* ============================================================
 * 2B. OPENING SEQUENCE — DOUBLE-DOOR KNOCK LANDING OVERLAY
 * ============================================================ */
 function initEntryDoor() {
 const overlay = document.getElementById('abbeyEntryOverlay');
 const stage = document.getElementById('entryDoorStage');
 const hint = document.getElementById('entryHint');
 const skipBtn = document.getElementById('entrySkipBtn');
 const pips = [
 document.getElementById('entryPip1'),
 document.getElementById('entryPip2'),
 document.getElementById('entryPip3')
 ];
 if (!overlay || !stage) return;
 const htmlEl = document.documentElement;
 const bodyEl = document.body;

 function unlockDoorScroll() {
 htmlEl.classList.remove('entry-door-locked');
 bodyEl.classList.remove('entry-door-locked');
 }

 function syncDoorViewportHeight() {
 const vh = Math.round(window.visualViewport ? window.visualViewport.height : window.innerHeight);
 if (vh > 0) {
 overlay.style.setProperty('--door-viewport-h', `${vh}px`);
 overlay.style.maxHeight = `${vh}px`;
 }
 }

 function removeViewportListeners() {
 window.removeEventListener('load', syncDoorViewportHeight);
 window.removeEventListener('pageshow', syncDoorViewportHeight);
 window.removeEventListener('resize', syncDoorViewportHeight);
 if (window.visualViewport) {
 window.visualViewport.removeEventListener('resize', syncDoorViewportHeight);
 }
 }

 if (appState.skipEntryDoors) {
 unlockDoorScroll();
 overlay.classList.add('entered');
 overlay.style.display = 'none';
 return;
 }

 htmlEl.classList.add('entry-door-locked');
 bodyEl.classList.add('entry-door-locked');
 syncDoorViewportHeight();
 window.requestAnimationFrame(syncDoorViewportHeight);
 window.addEventListener('load', syncDoorViewportHeight);
 window.addEventListener('pageshow', syncDoorViewportHeight);
 window.addEventListener('resize', syncDoorViewportHeight);
 if (window.visualViewport) {
 window.visualViewport.addEventListener('resize', syncDoorViewportHeight);
 }

 let knocks = 0;
 let opening = false;

 function playOakKnock(step) {
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const baseF = 58 + (step - 1) * 7; // deep 58–72 Hz medieval oak body

 // 1. Weighted sub/wood resonant body (sine + filtered triangle)
 const sub = ctx.createOscillator();
 const subG = ctx.createGain();
 sub.type = 'sine';
 sub.frequency.setValueAtTime(baseF * 1.42, now);
 sub.frequency.exponentialRampToValueAtTime(Math.max(48, baseF * 0.84), now + 0.14);
 subG.gain.setValueAtTime(0.0001, now);
 subG.gain.linearRampToValueAtTime(0.42, now + 0.009);
 subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
 sub.connect(subG);
 subG.connect(ctx.destination);
 sub.start(now);
 sub.stop(now + 0.26);

 const body = ctx.createOscillator();
 const bodyLp = ctx.createBiquadFilter();
 const bodyG = ctx.createGain();
 body.type = 'triangle';
 body.frequency.setValueAtTime(baseF * 2.05, now);
 body.frequency.exponentialRampToValueAtTime(baseF * 1.08, now + 0.095);
 bodyLp.type = 'lowpass';
 bodyLp.frequency.setValueAtTime(240, now);
 bodyG.gain.setValueAtTime(0.0001, now);
 bodyG.gain.linearRampToValueAtTime(0.24, now + 0.008);
 bodyG.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
 body.connect(bodyLp);
 bodyLp.connect(bodyG);
 bodyG.connect(ctx.destination);
 body.start(now);
 body.stop(now + 0.18);

 // 2. Tight muted low-mid timber transient (no sharp/tinny click)
 const tLen = Math.floor(ctx.sampleRate * 0.055);
 const tBuf = ctx.createBuffer(1, tLen, ctx.sampleRate);
 const td = tBuf.getChannelData(0);
 for (let i = 0; i < tLen; i++) {
 td[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tLen, 2.8);
 }
 const tSrc = ctx.createBufferSource();
 tSrc.buffer = tBuf;
 const tBp = ctx.createBiquadFilter();
 tBp.type = 'bandpass';
 tBp.frequency.setValueAtTime(195 + (step - 1) * 18, now);
 tBp.Q.value = 1.15;
 const tLp = ctx.createBiquadFilter();
 tLp.type = 'lowpass';
 tLp.frequency.setValueAtTime(480, now);
 const tG = ctx.createGain();
 tG.gain.setValueAtTime(0.20, now);
 tG.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
 tSrc.connect(tBp);
 tBp.connect(tLp);
 tLp.connect(tG);
 tG.connect(ctx.destination);
 tSrc.start(now);

 // 3. Short subdued stone-porch acoustic decay tail
 const rLen = Math.floor(ctx.sampleRate * 0.34);
 const rBuf = ctx.createBuffer(1, rLen, ctx.sampleRate);
 const rd = rBuf.getChannelData(0);
 let last = 0;
 for (let i = 0; i < rLen; i++) {
 const w = (Math.random() * 2 - 1);
 last = (last + 0.09 * w) / 1.09;
 const env = Math.pow(1 - i / rLen, 2.6);
 rd[i] = last * 2.2 * env;
 }
 const rSrc = ctx.createBufferSource();
 rSrc.buffer = rBuf;
 const rLp = ctx.createBiquadFilter();
 rLp.type = 'lowpass';
 rLp.frequency.setValueAtTime(220, now);
 const rG = ctx.createGain();
 rG.gain.setValueAtTime(0.0001, now);
 rG.gain.linearRampToValueAtTime(0.11, now + 0.025);
 rG.gain.exponentialRampToValueAtTime(0.0001, now + 0.33);
 rSrc.connect(rLp);
 rLp.connect(rG);
 rG.connect(ctx.destination);
 rSrc.start(now + 0.018);
 } catch (e) {}
 }

 function openDoors() {
 if (opening) return;
 opening = true;
 if (hint) hint.textContent = 'Peace be with you';
 overlay.classList.add('opening');
 if (window.AbbeyNav && typeof window.AbbeyNav.switchTab === 'function') {
 window.AbbeyNav.switchTab('labyrinth');
 }
 try { window.scrollTo(0, 0); } catch (e) {}
 if (chimesEnabled) synthesizeBell(BELL_PROFILES.bronze, 0.92);
 setTimeout(() => {
 overlay.classList.add('entered');
 unlockDoorScroll();
 removeViewportListeners();
 }, 1950);
 setTimeout(() => {
 overlay.style.display = 'none';
 }, 2950);
 }

 let lastRingSide = 'right';
 function handleKnock(e) {
 if (opening) return;
 knocks += 1;
 const doorsEl = stage.querySelector('.entry-doors-wrap') || stage;
 let side = lastRingSide === 'left' ? 'right' : 'left';
 if (e && typeof e.clientX === 'number' && doorsEl.getBoundingClientRect) {
 const rect = doorsEl.getBoundingClientRect();
 if (rect.width > 0) {
 const relX = (e.clientX - rect.left) / rect.width;
 if (relX < 0.44) side = 'left';
 else if (relX > 0.56) side = 'right';
 }
 }
 lastRingSide = side;
 const sideClass = side === 'left' ? 'knock-left' : 'knock-right';
 playOakKnock(knocks);
 if (navigator.vibrate) {
 try { navigator.vibrate(25); } catch (err) {}
 }
 stage.classList.remove('knock-thud', 'knock-left', 'knock-right');
 void stage.offsetWidth;
 stage.classList.add('knock-thud', sideClass);
 if (pips[knocks - 1]) pips[knocks - 1].classList.add('lit');

 if (knocks === 1) {
 if (hint) hint.textContent = 'Two more knocks...';
 } else if (knocks === 2) {
 if (hint) hint.textContent = 'Once more...';
 } else if (knocks >= 3) {
 setTimeout(openDoors, 160);
 }
 }

 function enterQuietly() {
 if (opening) return;
 opening = true;
 if (window.AbbeyNav && typeof window.AbbeyNav.switchTab === 'function') {
 window.AbbeyNav.switchTab('labyrinth');
 }
 unlockDoorScroll();
 removeViewportListeners();
 try { window.scrollTo(0, 0); } catch (e) {}
 overlay.classList.add('entered');
 overlay.style.display = 'none';
 }

 stage.addEventListener('click', handleKnock);
 stage.addEventListener('keydown', (e) => {
 if (e.key === 'Enter' || e.key === ' ') {
 e.preventDefault();
 handleKnock();
 }
 });
 if (skipBtn) {
 skipBtn.addEventListener('click', () => {
 enterQuietly();
 });
 }
 }

  try { initCellDesk(); } catch (err) { console.error('CellDesk init error:', err); }
  try { initEntryDoor(); } catch (err) { console.error('EntryDoor init error:', err); }

/* ============================================================
 * 11. ISOLATED MODULE INITIALIZATION (EACH IN ITS OWN TRY/CATCH)
 * ============================================================ */
 try { initLabyrinth(); } catch (err) { console.error('Labyrinth init error:', err); }
 try { initChapel(); } catch (err) { console.error('Chapel init error:', err); }
 try { initWindows(); } catch (err) { console.error('Windows init error:', err); }
 try { initScriptorium(); } catch (err) { console.error('Scriptorium init error:', err); }
 try { initLoom(); } catch (err) { console.error('Loom init error:', err); }
 try { initStations(); } catch (err) { console.error('Stations init error:', err); }
 try { initCloister(); } catch (err) { console.error('Cloister init error:', err); }
 try { initBelfry(); } catch (err) { console.error('Belfry init error:', err); }
 try { initHearth(); } catch (err) { console.error('Hearth init error:', err); }
 try { initGamesTable(); } catch (err) { console.error('Games Table init error:', err); }
 try { initComputus(); } catch (err) { console.error('Computus init error:', err); }
 try { initCourtyard(); } catch (err) { console.error('Courtyard init error:', err); }
 try { initApiary(); } catch (err) { console.error('Apiary init error:', err); }
 try { initGarden(); } catch (err) { console.error('Garden init error:', err); }
 try { initCell(); } catch (err) { console.error('Cell init error:', err); }
 try { initLibrary(); } catch (err) { console.error('Library init error:', err); }
 try { initRosary(); } catch (err) { console.error('Rosary init error:', err); }
 try { initLectioDivina(); } catch (err) { console.error('Lectio Divina init error:', err); }
 try { initCoastalScenes(); } catch (err) { console.error('Coastal Scenes init error:', err); }
 try { checkAllUnlocks(false); } catch (err) { console.error('Unlocks init error:', err); }

 const SEASON_META = {
 'Advent': { accent: '#7c4dff', note: 'Watchful waiting in the lengthening dark.' },
 'Christmastide': { accent: '#e0a826', note: 'Light born into the winter stillness.' },
 'Epiphany': { accent: '#f4ead5', note: 'Starlight guiding every distant shore.' },
 'Lent': { accent: '#8e44ad', note: 'Simplicity, humility, and unhurried return.' },
 'Eastertide': { accent: '#f7d682', note: 'Paschal joy waking across the cloister.' },
 'Pentecost': { accent: '#d94e32', note: 'Warmth of the Spirit across the nave.' },
 'Ordinary Time': { accent: '#2e8b67', note: 'Faithful rhythm through the turning days.' }
 };

 const BG_THEMES = {
 twilight: { grad: 'radial-gradient(circle at 50% 0%, #2a2138 0%, #151222 52%, #0c0a12 100%)', meta: '#110e18', s1: 'linear-gradient(180deg, #f5b95d 0%, rgba(245,185,93,0) 75%)', s2: 'linear-gradient(180deg, #5d7be0 0%, rgba(93,123,224,0) 75%)' },
 slate: { grad: 'radial-gradient(circle at 50% 0%, #1b2c42 0%, #101926 52%, #090e16 100%)', meta: '#0f1824', s1: 'linear-gradient(180deg, #8ec5ff 0%, rgba(142,197,255,0) 75%)', s2: 'linear-gradient(180deg, #4b6ea8 0%, rgba(75,110,168,0) 75%)' },
 cloister: { grad: 'radial-gradient(circle at 50% 0%, #173329 0%, #0e1e18 52%, #07100c 100%)', meta: '#0d1b16', s1: 'linear-gradient(180deg, #a7e0b8 0%, rgba(167,224,184,0) 75%)', s2: 'linear-gradient(180deg, #3b8a6b 0%, rgba(59,138,107,0) 75%)' },
 hearth: { grad: 'radial-gradient(circle at 50% 0%, #3a2318 0%, #1f1410 52%, #100907 100%)', meta: '#1c120d', s1: 'linear-gradient(180deg, #ffab5e 0%, rgba(255,171,94,0) 75%)', s2: 'linear-gradient(180deg, #c45628 0%, rgba(196,86,40,0) 75%)' },
 obsidian: { grad: 'radial-gradient(circle at 50% 0%, #1c191d 0%, #0e0c0f 52%, #060506 100%)', meta: '#0a090b', s1: 'linear-gradient(180deg, #f0c975 0%, rgba(240,201,117,0) 75%)', s2: 'linear-gradient(180deg, #706560 0%, rgba(112,101,96,0) 75%)' },
 parchment: { grad: 'radial-gradient(circle at 50% 0%, #382c20 0%, #201812 52%, #110d09 100%)', meta: '#1a140e', s1: 'linear-gradient(180deg, #e8c78a 0%, rgba(232,199,138,0) 75%)', s2: 'linear-gradient(180deg, #9c7a4c 0%, rgba(156,122,76,0) 75%)' }
 };
 const LITURGICAL_BG = {
 'Advent': { grad: 'radial-gradient(circle at 50% 0%, #291d4a 0%, #151028 52%, #0b0816 100%)', meta: '#120d22', s1: 'linear-gradient(180deg, #9d7bff 0%, rgba(157,123,255,0) 75%)', s2: 'linear-gradient(180deg, #5c46b5 0%, rgba(92,70,181,0) 75%)' },
 'Christmastide': { grad: 'radial-gradient(circle at 50% 0%, #3d2e14 0%, #1f170c 52%, #0f0b06 100%)', meta: '#19130a', s1: 'linear-gradient(180deg, #ffe291 0%, rgba(255,226,145,0) 75%)', s2: 'linear-gradient(180deg, #d4a133 0%, rgba(212,161,51,0) 75%)' },
 'Epiphany': { grad: 'radial-gradient(circle at 50% 0%, #233047 0%, #141b28 52%, #0a0e16 100%)', meta: '#111722', s1: 'linear-gradient(180deg, #fff3d6 0%, rgba(255,243,214,0) 75%)', s2: 'linear-gradient(180deg, #a8c4e8 0%, rgba(168,196,232,0) 75%)' },
 'Lent': { grad: 'radial-gradient(circle at 50% 0%, #33193b 0%, #1a0f20 52%, #0d0710 100%)', meta: '#150c1a', s1: 'linear-gradient(180deg, #b873cc 0%, rgba(184,115,204,0) 75%)', s2: 'linear-gradient(180deg, #6e357d 0%, rgba(110,53,125,0) 75%)' },
 'Eastertide': { grad: 'radial-gradient(circle at 50% 0%, #403218 0%, #21190e 52%, #100c07 100%)', meta: '#1b150b', s1: 'linear-gradient(180deg, #fff0b8 0%, rgba(255,240,184,0) 75%)', s2: 'linear-gradient(180deg, #e0a826 0%, rgba(224,168,38,0) 75%)' },
 'Pentecost': { grad: 'radial-gradient(circle at 50% 0%, #421c15 0%, #22100d 52%, #120806 100%)', meta: '#1c0d0a', s1: 'linear-gradient(180deg, #ff7e5c 0%, rgba(255,126,92,0) 75%)', s2: 'linear-gradient(180deg, #c43e22 0%, rgba(196,62,34,0) 75%)' },
 'Ordinary Time': { grad: 'radial-gradient(circle at 50% 0%, #163327 0%, #0d1d17 52%, #07100c 100%)', meta: '#0c1914', s1: 'linear-gradient(180deg, #7ed1a8 0%, rgba(126,209,168,0) 75%)', s2: 'linear-gradient(180deg, #2e8b67 0%, rgba(46,139,103,0) 75%)' }
 };
 function applyBgTheme(themeKey) {
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date())
 : { seasonName: 'Ordinary Time' };
 const season = astro.seasonName || 'Ordinary Time';
 const t = themeKey === 'liturgical'
 ? (LITURGICAL_BG[season] || LITURGICAL_BG['Ordinary Time'])
 : (BG_THEMES[themeKey] || BG_THEMES.twilight);
 document.documentElement.style.background = t.grad;
 document.body.style.background = t.grad;
 const sA = document.querySelector('.shaft-amber');
 const sI = document.querySelector('.shaft-indigo');
 if (sA) sA.style.background = t.s1;
 if (sI) sI.style.background = t.s2;
 const metaTheme = document.querySelector('meta[name="theme-color"]');
 if (metaTheme) metaTheme.setAttribute('content', t.meta);
 document.querySelectorAll('[data-bg-theme]').forEach(b => {
 b.classList.toggle('active', b.getAttribute('data-bg-theme') === themeKey);
 });
 const litTag = document.getElementById('bgLiturgicalTag');
 if (litTag) litTag.textContent = themeKey === 'liturgical' ? season : '';
 }
 function syncLiturgicalBanners() {
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date())
 : { seasonName: 'Ordinary Time', seasonHex: '#2e8b67' };
 const season = astro.seasonName || 'Ordinary Time';
 const meta = SEASON_META[season] || { accent: astro.seasonHex || '#e0a826', note: 'Guided by the Computus calendar.' };
 document.querySelectorAll('[data-liturgical-banner]').forEach(el => {
 el.style.setProperty('--lit-accent', meta.accent);
 const nameEl = el.querySelector('.lit-season-name');
 const noteEl = el.querySelector('.lit-season-note');
 if (nameEl) nameEl.textContent = season;
 if (noteEl) noteEl.textContent = meta.note;
 });
 if (appState.bgTheme === 'liturgical') applyBgTheme('liturgical');
 }

 applyBgTheme(appState.bgTheme || 'twilight');
 syncLiturgicalBanners();
 setInterval(syncLiturgicalBanners, 60000);
 ['labyrinth', 'chapel', 'belfry', 'hearth'].forEach(tab => {
 const prev = onEnter[tab];
 onEnter[tab] = () => { syncLiturgicalBanners(); if (typeof prev === 'function') prev(); };
 });


 /* ============================================================
 * 12. SHARED TAB INFO MODAL (ORIGIN & FEATURES)
 * ============================================================ */
 const TAB_INFO = {
 courtyard: {
 title: 'The Courtyard',
 subtitle: 'Grounds Wing · Sundial, Wishing Well, Dovecote & Garden Gate',
 origin: 'At the heart of an Irish or Benedictine monastery lay an open-air garth connecting church, kitchen, and garden. Here solar time met the Canonical Hours, pilgrims paused at the well, and white doves rose from the corner dovecote across the sea sky.',
 features: [
 'Live Canonical Hour sundial synced to the shared coastal sky and Computus lunar phase.',
 'Weathered Wishing Well with gentle water-ripple chime and offline Desert & Insular reflections.',
 'Corner Stone Dovecote releasing animated white doves with daily Scripture & liturgical reflections.',
 'Carved Celtic Garden Archway ready to link directly into The Marian Garden in Wave 11.'
 ]
 },
 apiary: {
 title: 'The Apiary',
 subtitle: 'Grounds Wing · Coastal Bee Boles, Skeps & Craft Games',
 origin: 'Medieval abbeys kept woven straw skeps inside sheltered stone bee boles to gather honey for the infirmary and pure beeswax for altar tapers praised in the Easter Vigil Exsultet.',
 features: [
 'Shared 16:9 Canonical Hour sky, ambient foraging honeybees (resting at Night/Compline), and smoker wisps.',
 'Four touch-first Canvas minigames: Beeswax Taper Dipping, 19-Cell Honeycomb Capping, The Waggle Dance, and Tending the Skeps.',
 'Offline lore cards on St. Gobnait, St. Modomnoc, Bechbretha, and Beeswax & the Paschal Flame.',
 'Read-only Chapel beeswax taper sync and local persistence under abbey_apiary_state.'
 ]
 },
 garden: {
 title: 'The Marian Garden',
 subtitle: 'Grounds Wing · Coastal Grotto, Statues & Herbal',
 origin: 'Medieval monastic gardens honored Mary through living symbols—Madonna Lily, Mystical Rose, Marigold, Rosemary, and Snowdrops—paired with carved stone grottos sheltered beside the abbey wall.',
 features: [
 '11 swappable Insular Celtic stone statues sized cleanly to the grotto alcove.',
 '9 interactive non-withering planter beds and 13 Marian plants driven by marian_garden.json.',
 'Grace refresh clears 4-hour rest timers after a Rosary decade, Labyrinth walk, Chapel candle, or new Canonical Hour.',
 'Organic Abbey-wide unlocks, live petals/bees/fireflies, and forage links to The Apiary.'
 ]
 },
 loom: {
 title: 'The Abbey Loom',
 subtitle: 'Craft Wing · Celtic Knotwork & Insular Tapestry Weaving',
 origin: 'Insular monasteries wove wool cloth dyed with woad, madder, weld, heather, lichen, and oak gall alongside the geometric knotwork braided across Gospel carpet pages.',
 features: [
 'Celtic Knotwork: dot-grid break-line engine with alternating over/under braids, 8 traditional puzzles, Ghost Guide toggle, and Freeform grids (4×4, 6×6, 8×6).',
 'Tapestry Weaving: 8 Insular geometric weave patterns plus Bookmark (6×14) and Altar Cloth (16×10) freeform looms with subtle shuttle click audio.',
 'Full-Screen safe-area workspace, Shell Gold highlight in Illuminated Mode, PNG export, and local persistence under abbey_loom_state.'
 ]
 },
 library: {
 title: 'The Library',
 subtitle: 'Monastic Codex · Insular Foundations & Traditional Prayers',
 origin: 'Medieval abbeys preserved prayer, history, and craft knowledge in quiet reading rooms alongside the scriptorium. Here you can read foundational folios on Iona and Lindisfarne, reference guides to the Canonical Hours, pigments, and Computus, and traditional Catholic prayers.',
 features: [
 'Search across titles, tags, and full prayer texts with instant filtering.',
 'Browse by Monasteries, Craft & Hours, or Prayers (with five sub-categories).',
 'Toggle English / Latin on traditional prayers, and Full / Short Excerpt on St. Patrick’s Breastplate.',
 'Send any folio or prayer directly to The Cell journal as a Passage entry.'
 ]
 },
 rosary: {
 title: 'The Rosary',
 subtitle: 'Contemplative Bead Crown · Five-Decade & An Paidrín Beag',
 origin: 'Rooted in the monastic custom of praying 150 Psalms, the Rosary weaves Scripture meditation into steady vocal prayer. Historically in Ireland, An Paidrín Beag (“the little rosary”) was carried discreetly with a thumb ring and Celtic cross as a quiet pocket prayer companion. Here, the An Paidrín Beag mode is offered as a single decade for those who wish to pray a short-form Rosary.',
 features: [
 'Full Rosary (5 Decades) pendant layout with all four Mystery sets: Joyful, Sorrowful, Glorious, and Luminous.',
 'Automatically selects today’s traditional weekday Mystery on load, with manual override pills.',
 'An Paidrín Beag mode (single decade) with any mystery or a quiet open decade.',
 'Soft Belfry bell chimes on start, decade transitions, and close; completely un-gamified.'
 ]
 },
 labyrinth: {
 title: 'Chartres Prayer Labyrinth',
 subtitle: '12th–13th c. Gothic Cathedral · Unicursal Walking Prayer',
 origin: 'Modeled on the 11-circuit stone labyrinth laid into the nave of Chartres Cathedral around 1200 CE, medieval labyrinths served as a symbolic pilgrimage to Jerusalem for those who could not travel. Unlike a maze, the unicursal path has no dead ends—only a steady rhythm of turning inward, resting at the center, and returning to the world.',
 features: [
 'Trace the 11 concentric circuits by mouse, touch, Arrow/WASD keys, or Auto-Walk.',
 'Three contemplative paces: Still (~4 min), Contemplative (~3 min), and Unrushed (~90 sec).',
 'Guided stages across the walk: Purgation, Illumination, and Union.',
 'Return Walk reverses the path outward from the center rosette back to the threshold.'
 ]
 },
 chapel: {
 title: 'The Central Chapel Altar',
 subtitle: 'Votive Beeswax Tapers · Sanctuary Lamp Tradition',
 origin: 'From the earliest Christian basilicas, lighting a beeswax candle has stood as a visible prayer that continues to burn quietly after the pilgrim departs. The red sanctuary lamp hanging overhead marks the constant presence of devotion within the chapel.',
 features: [
 'Kindle up to 12 beeswax tapers with optional written intentions and color-coded ribbons.',
 'Guided Litany steps gently through lit intentions with 15s or 30s silent pauses.',
 'Nave Stillness adds an optional subtle stone-nave room tone synced to global mute.',
 'Burn-Down shortens lit candles over real elapsed hours; Fresh Beeswax restores them.',
 'Mount restored stained-glass windows into the chapel arch and archive intentions to The Cell.'
 ]
 },
 windows: {
 title: 'Stained-Glass Window Workshop',
 subtitle: 'Medieval Glazing · Gothic & Insular Geometry',
 origin: 'Abbey glaziers set colored pot-metal glass in lead cames so daylight itself became a luminous teacher. Rose and lancet windows turned the nave into a changing dial of color as the sun moved from Lauds to Vespers.',
 features: [
 '12 geometric and rose windows to restore across a 4×4 leaded grid.',
 'Two modes: Swap + Rotate for a fuller puzzle, or Rotate Only for unhurried alignment.',
 'Show Guide overlays a translucent reference; Reset Moves clears your move count.',
 'Restoring a window unlocks it for mounting above the altar in The Chapel, and completing Chapter I unlocks Chapter II.'
 ]
 },
 scriptorium: {
 title: 'The Abbey Scriptorium',
 subtitle: 'Insular Illumination · Lindisfarne, Kells & Iona',
 origin: 'In coastal scriptoria such as Lindisfarne and Iona, monks copied sacred texts on calfskin vellum and illuminated carpet pages with ground mineral pigments—orpiment gold, woad blue, malachite green, vermilion, and Tyrian purple. The slow discipline of the brush was itself a form of contemplation.',
 features: [
 '12 Insular plates to illuminate by tapping or sweeping across vellum regions.',
 'Undo/Redo history, Fill Matching for unpainted regions, and a translucent guide.',
 'Gesso embossing and Shell Gold shimmer toggles for manuscript texture.',
 'Latin, Gloss, and Antiphon text modes, plus one-tap Send Motto to Cell.'
 ]
 },
 stations: {
 title: 'Stations of the Cross',
 subtitle: 'Via Crucis · 14 Devotional Meditations',
 origin: 'Rooted in the early pilgrimages along the Via Dolorosa in Jerusalem and popularized across Western Europe in the late Middle Ages, the 14 Stations invite a slow, sequential meditation on suffering, compassion, and steadfast hope.',
 features: [
 '14 illustrated Insular medallions with scripture, reflection, and prayer.',
 'Navigate via the Roman-numeral strip, buttons, or left/right touch swipe.',
 'Guided Walk auto-advances after breath-paced silent pauses (15s, 30s, or 60s).',
 'Toggle between Short Prayer and Versicle & Response, silence the bell, or save to The Cell.'
 ]
 },
 cloister: {
 title: 'The Cloister Soundscape',
 subtitle: 'Monastic Garth · Coastal Acoustic Ecology',
 origin: 'The cloister—an enclosed courtyard bordered by covered arcades—was the quiet heart of a monastery, connecting church, scriptorium, and refectory. For island houses like Iona, the steady soundscape of sea surf, rain on stone, courtyard wells, and distant bells shaped the rhythm of every day.',
 features: [
 '6 independent sound layers: Rain on Stone, North Sea Surf, Courtyard Well, Coastal Wind, Choral Organum, and Distant Abbey Accents.',
 'Living Weather introduces gentle 25–60 second organic swells and gusts.',
 'One-tap presets (Vespers Rain, Iona Storm, Coastal Dawn, Abbey Chant) plus My Mix save/load.',
 'Live archway sky synced to the Computus moon and canonical hour, with a fade-out sleep timer.'
 ]
 },
 belfry: {
 title: 'The Abbey Belfry',
 subtitle: 'Canonical Hours · Liturgical Horology',
 origin: 'Before pocket watches, monastery bells divided the day into the eight Canonical Hours—from the night watch of Matins through Lauds, Prime, Terce, Sext, None, Vespers, and Compline. The bell gathered the community from field and scriptorium into shared silence.',
 features: [
 'Live clock highlighting the current Canonical Hour with its seasonal reflection.',
 'Interactive bronze abbey bell and traditional 3×3 Angelus ringing.',
 'Silent Meditation Vigil countdown ring with presets, custom minutes, and optional halfway chime.',
 'Daily vigil log strip and one-tap Log to Cell archiving.'
 ]
 },
 hearth: {
 title: 'The Abbey Hearth',
 subtitle: 'Guesthouse Fire & Celtic Clàrsach Tradition',
 origin: 'In cold northern abbeys, the guesthouse and warming-room hearth offered hospitality to travelers and respite after long watches. The wire-strung Celtic clàrsach harp was prized across Ireland and Scotland for quiet evening airs and meditative accompaniment.',
 features: [
 'Reactive stone fireplace with draft, ember sizzle, timber pops, Stoke Fire, and Chimney Wind.',
 '4 generative modal airs (A–B–A′) and 4 traditional 3/4 harp arrangements with pace controls.',
 'Live chord/note readout pill (♪) updating during playback and manual plucks.',
 'Clickable/hoverable canvas props: tap the kettle for a steam hiss, the harp to strum, the fire to stoke, or the mug for a quiet chime.',
 'Playable 12-string clàrsach bed with per-mode tuning badges, presets, My Mix, and fade-out sleep timer.'
 ]
 },
 computus: {
 title: 'The Computus',
 subtitle: 'Bede · De temporum ratione (725 CE)',
 origin: 'Computus is the medieval monastic art of reckoning time by both sun and moon—above all to calculate the date of Easter and the turning of the liturgical year. Scholars like the Venerable Bede united Roman calendars, lunar epacts, and Celtic solar quarter-days.',
 features: [
 'Draggable golden sun wheel showing lunar phase, illumination, age, and medieval numbers (Golden, Epact, Dominical Letter).',
 'Ring emphasis toggles: Both Rings, Liturgical, or Celtic Solar.',
 'Eightfold turning-point snap buttons (Imbolc, Equinoxes, Beltane, Solstices, Lughnasadh, Samhain) and date picker.',
 'Gaelic Gloss toggle, astrolabe click sound, and Send Blessing to Cell.'
 ]
 },
 cell: {
 title: 'The Cell — Writing Desk',
 subtitle: 'Private Scriptorium Leaf & Rule of Life',
 origin: 'A monk’s cell was a place of quiet reading, self-examination, and keeping a Writing Desk—gathering proverbs, prayers, gratitude, and notes from the day’s study. Writing briefly and honestly helped anchor attention.',
 features: [
 'Lined vellum composer with auto-saved drafts, word count, categories, tags, and reflection prompts.',
 'Pin any entry as a persistent Rule of Life card above your archive.',
 'Search, sort, filter by category/time/starred, adjust text size and spacing, and light intentions directly in The Chapel.',
 'One-tap Copy All, Export .txt, and Backup .json for safe keeping.'
 ]
 }
 };

 const infoModal = document.getElementById('tabInfoModal');
 function closeTabInfo() {
 if (infoModal) infoModal.classList.add('hidden');
 }
 function openTabInfo(tabId) {
 const data = TAB_INFO[tabId];
 if (!data || !infoModal) return;
 document.getElementById('tabInfoTitle').textContent = data.title;
 document.getElementById('tabInfoSubtitle').textContent = data.subtitle;
 document.getElementById('tabInfoOrigin').textContent = data.origin;
 const ul = document.getElementById('tabInfoFeatures');
 ul.innerHTML = '';
 data.features.forEach(item => {
 const li = document.createElement('li');
 li.textContent = item;
 ul.appendChild(li);
 });
 infoModal.classList.remove('hidden');
 playChime(523.25, 0.35, 0.016);
 }

 document.addEventListener('click', e => {
 const btn = e.target.closest ? e.target.closest('.tab-info-btn[data-info-tab]') : null;
 if (btn) {
 e.stopPropagation();
 openTabInfo(btn.getAttribute('data-info-tab'));
 }
 });
 const closeInfoBtn = document.getElementById('closeTabInfoModal');
 const doneInfoBtn = document.getElementById('tabInfoDoneBtn');
 if (closeInfoBtn) closeInfoBtn.addEventListener('click', closeTabInfo);
 if (doneInfoBtn) doneInfoBtn.addEventListener('click', closeTabInfo);
 if (infoModal) {
 infoModal.addEventListener('click', e => { if (e.target === infoModal) closeTabInfo(); });
 }
 window.addEventListener('keydown', e => {
 if (e.key === 'Escape' && infoModal && !infoModal.classList.contains('hidden')) closeTabInfo();
 });


 const brandBtn = document.getElementById('brandMenuBtn');
 const brandMenu = document.getElementById('brandMenu');
 const brandMuteLbl = document.getElementById('brandMenuMuteLabel');
 const brandDoorsLbl = document.getElementById('brandMenuDoorsLabel');
 function syncBrandMuteLabel() {
 if (brandMuteLbl) brandMuteLbl.textContent = chimesEnabled ? '🔕 Mute Audio' : '🔔 Unmute Audio';
 if (brandDoorsLbl) brandDoorsLbl.textContent = appState.skipEntryDoors ? '🚪 Entry Doors: Skip' : '🚪 Entry Doors: On';
 }
 function closeBrandMenu() {
 if (!brandMenu || !brandBtn) return;
 brandMenu.classList.add('hidden');
 brandBtn.setAttribute('aria-expanded', 'false');
 }
 if (brandBtn && brandMenu) {
 brandBtn.addEventListener('click', e => {
 e.stopPropagation();
 const isOpen = !brandMenu.classList.contains('hidden');
 if (isOpen) { closeBrandMenu(); }
 else {
 syncBrandMuteLabel();
 brandMenu.classList.remove('hidden');
 brandBtn.setAttribute('aria-expanded', 'true');
 }
 });
 document.addEventListener('click', e => {
 if (!brandMenu.classList.contains('hidden') && !e.target.closest('.brand-menu-wrap')) {
 closeBrandMenu();
 }
 });
 window.addEventListener('keydown', e => {
 if (e.key === 'Escape' && !brandMenu.classList.contains('hidden')) closeBrandMenu();
 });
 brandMenu.addEventListener('click', e => {
 const themeBtn = e.target.closest ? e.target.closest('[data-bg-theme]') : null;
 if (themeBtn) {
 const key = themeBtn.getAttribute('data-bg-theme');
 appState.bgTheme = key;
 saveState();
 applyBgTheme(key);
 closeBrandMenu();
 showToast(key === 'liturgical' ? 'Theme synced to Computus season.' : 'Theme updated.');
 return;
 }
 const item = e.target.closest ? e.target.closest('[data-brand-action]') : null;
 if (!item) return;
 const act = item.getAttribute('data-brand-action');
 closeBrandMenu();
 if (['labyrinth', 'chapel', 'hearth', 'cell'].includes(act)) {
 switchTab(act);
 } else if (act === 'tab-info') {
 const activePanel = document.querySelector('.tab-panel.active');
 const tabId = activePanel ? activePanel.id.replace('tab-', '') : 'labyrinth';
 openTabInfo(tabId);
 } else if (act === 'mute') {
 const stBtn = document.getElementById('soundToggle');
 if (stBtn) stBtn.click();
 } else if (act === 'silence-all') {
 const clBtn = document.getElementById('cloisterSilenceBtn');
 const hBtn = document.getElementById('hearthSilenceBtn');
 if (clBtn) clBtn.click();
 if (hBtn) hBtn.click();
 if (appState.chapelSettings && appState.chapelSettings.roomTone) {
 const rtBtn = document.getElementById('chapelRoomToneBtn');
 if (rtBtn) rtBtn.click();
 }
 showToast('Silenced active soundscapes.');
 } else if (act === 'toggle-doors') {
 appState.skipEntryDoors = !appState.skipEntryDoors;
 saveState();
 syncBrandMuteLabel();
 showToast(appState.skipEntryDoors ? 'Entry doors will be skipped on next launch.' : 'Entry doors restored on launch.');
 } else if (act === 'export-backup') {
 try {
 const data = {};
 for (let i = 0; i < localStorage.length; i++) {
 const k = localStorage.key(i);
 if (k && k.startsWith('abbey_')) data[k] = localStorage.getItem(k);
 }
 const payload = { app: 'Abbey of Light', version: 1, exportedAt: new Date().toISOString(), data };
 const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a');
 const stamp = new Date().toISOString().slice(0, 10);
 a.href = url;
 a.download = `Abbey_of_Light_Backup_${stamp}.json`;
 document.body.appendChild(a);
 a.click();
 a.remove();
 setTimeout(() => URL.revokeObjectURL(url), 1200);
 showToast('Full sanctuary backup exported.');
 } catch (err) {
 showToast('Could not export backup.');
 }
 } else if (act === 'import-backup') {
 const fi = document.getElementById('abbeyBackupFileInput');
 if (fi) { fi.value = ''; fi.click(); }
 }
 });

 const backupInput = document.getElementById('abbeyBackupFileInput');
 if (backupInput) {
 backupInput.addEventListener('change', e => {
 const file = e.target.files && e.target.files[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onload = () => {
 try {
 const parsed = JSON.parse(String(reader.result || '{}'));
 const entries = (parsed && parsed.data && typeof parsed.data === 'object') ? parsed.data : null;
 if (!entries || Object.keys(entries).filter(k => k.startsWith('abbey_')).length === 0) {
 showToast('Invalid Abbey of Light backup file.');
 return;
 }
 if (!confirm('Restore this sanctuary backup? Current local progress will be replaced.')) return;
 Object.keys(entries).forEach(k => {
 if (k.startsWith('abbey_') && typeof entries[k] === 'string') {
 localStorage.setItem(k, entries[k]);
 }
 });
 showToast('Sanctuary restored — reloading...');
 setTimeout(() => location.reload(), 650);
 } catch (err) {
 showToast('Could not read backup file.');
 }
 };
 reader.readAsText(file);
 });
 }
 }

 // Mobile / browser audio resume & Capacitor Android back-button support
 function resumeAudioIfNeeded() {
 if (audioCtx && audioCtx.state === 'suspended' && chimesEnabled) {
 audioCtx.resume().catch(() => {});
 }
 }
 document.addEventListener('visibilitychange', () => {
 if (!document.hidden) resumeAudioIfNeeded();
 });
 window.addEventListener('pageshow', resumeAudioIfNeeded);

 if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
 window.Capacitor.Plugins.App.addListener('backButton', () => {
 const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
 if (openModal) { openModal.classList.add('hidden'); return; }
 if (brandMenu && !brandMenu.classList.contains('hidden')) { closeBrandMenu(); return; }
 const entry = document.getElementById('abbeyEntryOverlay');
 if (entry && entry.style.display !== 'none' && !entry.classList.contains('entered')) {
 const sk = document.getElementById('entrySkipBtn');
 if (sk) sk.click();
 return;
 }
 window.Capacitor.Plugins.App.exitApp();
 });
 }
 updateStats();

}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootAbbey);
} else {
  bootAbbey();
}

// Service Worker Registration (HTTPS / localhost)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  let refreshing = false;
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        registration.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  });
}
