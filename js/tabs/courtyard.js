import { onEnter, switchTab, AbbeyNav } from '../core/nav.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { buildSkyMarkup, getSkyPhase, syncAllCoastalScenes } from '../core/coastal-scenes.js';
import { getComputusAstronomy, getLiturgicalInfo } from '../core/computus-math.js';
import { isChimesEnabled, playChime, ensureAudio } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';
import { getCanonicalHour, WELL_REFLECTIONS, DOVECOTE_VERSES } from '../data/grounds-data.js';

const COURTYARD_STATE_KEY = 'abbey_courtyard_state';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daySeed(date = new Date()) {
  return date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
}

function loadCourtyardState() {
  const fallback = {
    wellDraws: 0,
    wellLastDate: '',
    wellLastIdx: daySeed() % WELL_REFLECTIONS.length,
    doveReleases: 0,
    doveLastDate: '',
    doveLastIdx: daySeed() % DOVECOTE_VERSES.length,
    archVisits: 0
  };
  try {
    const raw = JSON.parse(localStorage.getItem(COURTYARD_STATE_KEY) || '{}');
    return {
      wellDraws: Number(raw.wellDraws) || 0,
      wellLastDate: typeof raw.wellLastDate === 'string' ? raw.wellLastDate : '',
      wellLastIdx: Number.isInteger(raw.wellLastIdx) ? Math.abs(raw.wellLastIdx) % WELL_REFLECTIONS.length : fallback.wellLastIdx,
      doveReleases: Number(raw.doveReleases) || 0,
      doveLastDate: typeof raw.doveLastDate === 'string' ? raw.doveLastDate : '',
      doveLastIdx: Number.isInteger(raw.doveLastIdx) ? Math.abs(raw.doveLastIdx) % DOVECOTE_VERSES.length : fallback.doveLastIdx,
      archVisits: Number(raw.archVisits) || 0
    };
  } catch (e) {
    return fallback;
  }
}

function saveCourtyardState(st) {
  try { localStorage.setItem(COURTYARD_STATE_KEY, JSON.stringify(st)); } catch (e) {}
}

function playWaterRipple() {
  if (!isChimesEnabled()) return;
  try {
    playChime(659.25, 0.55, 0.022);
    setTimeout(() => playChime(880, 0.65, 0.016), 95);
    setTimeout(() => playChime(1174.66, 0.72, 0.012), 200);
  } catch (e) {}
}

function playDoveFlutter() {
  if (!isChimesEnabled()) return;
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.28;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    playChime(587.33, 0.85, 0.018);
  } catch (e) {}
}

function getSolarReadout(now = new Date()) {
  const hour = now.getHours() + now.getMinutes() / 60;
  const isDay = hour >= 6 && hour < 19.5;
  // Shadow angle swings from WNW (-68°) at dawn -> N (0°) at solar noon -> ENE (+68°) at dusk
  const t = Math.max(0, Math.min(1, (hour - 6) / 13.5));
  const shadowDeg = -68 + t * 136;
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const ch = getCanonicalHour(now);
  return { isDay, shadowDeg, timeStr, ch };
}

function getSeasonalVerse(seasonKey, preferredIdx) {
  const pool = DOVECOTE_VERSES.filter(v => v.seasons.includes(seasonKey));
  if (pool.length && (preferredIdx === undefined || preferredIdx === null)) {
    return pool[daySeed() % pool.length];
  }
  return DOVECOTE_VERSES[((preferredIdx || 0) % DOVECOTE_VERSES.length + DOVECOTE_VERSES.length) % DOVECOTE_VERSES.length];
}

function buildClassicCourtyardSvg(phase, now = new Date()) {
  const skyGrad = {
    dawn: ['#363050', '#9f6a5c', '#e6b888'],
    day: ['#466c8c', '#7da0b8', '#c8d6dc'],
    dusk: ['#262344', '#6b475d', '#d98f5c'],
    night: ['#0c1222', '#17233b', '#22334d']
  }[phase] || ['#17233b', '#22334d', '#3a4a62'];

  const h = now.getHours() + now.getMinutes() / 60;
  const dayT = Math.max(0, Math.min(1, (h - 5.5) / 13.5));
  const nightHours = h >= 18 ? (h - 18) : (h + 6);
  const nightT = Math.max(0, Math.min(1, nightHours / 12));
  const sunX = 1280 * (0.54 + dayT * 0.26);
  const sunY = 720 * (0.24 - Math.sin(dayT * Math.PI) * 0.11);
  const moonX = 1280 * (0.55 + nightT * 0.24);
  const moonY = 720 * (0.23 - Math.sin(nightT * Math.PI) * 0.10);

  let sunOp = 0;
  let moonOp = 0;
  let lunarPhase = 0.5;
  try {
    const astro = getComputusAstronomy(now);
    sunOp = phase === 'day' ? (astro.sunOp || 0.92) : ((phase === 'dawn' || phase === 'dusk') ? 0.58 : 0);
    moonOp = phase === 'night' ? (astro.moonOp || 0.92) : (phase === 'dusk' ? 0.42 : (phase === 'dawn' ? 0.22 : 0));
    lunarPhase = typeof astro.phase === 'number' ? astro.phase : 0.5;
  } catch (e) {
    sunOp = phase === 'day' ? 0.92 : ((phase === 'dawn' || phase === 'dusk') ? 0.55 : 0);
    moonOp = phase === 'night' ? 0.92 : (phase === 'dusk' ? 0.42 : 0);
  }
  const moonR = 26;
  const lp = ((lunarPhase % 1) + 1) % 1;
  const shadowShift = Math.abs(Math.cos(lp * Math.PI)) * moonR * 1.9;
  const maskOffsetX = lp < 0.02 || lp > 0.98 ? 0 : (lp < 0.5 ? -(moonR * 1.9 - shadowShift) : (moonR * 1.9 - shadowShift));
  const showShade = Math.abs(lp - 0.5) >= 0.03;

  return `
    <svg id="courtyardClassicSvg" class="grounds-classic-svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ctSkyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${skyGrad[0]}" />
          <stop offset="56%" stop-color="${skyGrad[1]}" />
          <stop offset="100%" stop-color="${skyGrad[2]}" />
        </linearGradient>
        <radialGradient id="ctSunHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff8d6" stop-opacity="1" />
          <stop offset="32%" stop-color="#ffd97a" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#ffbf4d" stop-opacity="0" />
        </radialGradient>
        <clipPath id="ctMoonClip"><circle cx="${moonX.toFixed(1)}" cy="${moonY.toFixed(1)}" r="${moonR}" /></clipPath>
        <linearGradient id="ctStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5d5852" />
          <stop offset="100%" stop-color="#3a3634" />
        </linearGradient>
        <linearGradient id="ctFlag" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4e4a44" />
          <stop offset="100%" stop-color="#2a2726" />
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#ctSkyGrad)" />
      <!-- Live sun & Computus phase-masked moon in open sky corridor -->
      ${sunOp > 0.02 ? `<g opacity="${sunOp.toFixed(2)}"><circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="74" fill="url(#ctSunHalo)" /><circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="26" fill="#fff4c4" /></g>` : ''}
      ${moonOp > 0.02 ? `<g opacity="${moonOp.toFixed(2)}"><circle cx="${moonX.toFixed(1)}" cy="${moonY.toFixed(1)}" r="46" fill="rgba(220,232,255,0.16)" /><g clip-path="url(#ctMoonClip)"><circle cx="${moonX.toFixed(1)}" cy="${moonY.toFixed(1)}" r="${moonR}" fill="#efe9d8" />${showShade ? `<circle cx="${(moonX + maskOffsetX).toFixed(1)}" cy="${moonY.toFixed(1)}" r="${moonR}" fill="rgba(14,20,38,0.88)" />` : ''}</g></g>` : ''}
      <!-- Flagstone garth floor -->
      <path d="M0 495 L1280 480 L1280 720 L0 720 Z" fill="url(#ctFlag)" />
      <g stroke="rgba(20,17,15,0.45)" stroke-width="2" fill="none">
        <path d="M0 540 H1280 M0 595 H1280 M0 658 H1280" />
        <path d="M160 495 L90 720 M380 495 L320 720 M620 490 L610 720 M860 488 L910 720 M1080 486 L1160 720" />
      </g>
      <!-- Low stone garden wall -->
      <rect x="595" y="395" width="685" height="115" fill="url(#ctStone)" stroke="#23201e" stroke-width="3" />
      <rect x="595" y="388" width="685" height="14" fill="#6b665d" stroke="#23201e" stroke-width="2" />
      <!-- Left Abbey wing & gable -->
      <polygon points="0,95 270,130 270,498 0,498" fill="#46423d" stroke="#23201e" stroke-width="3" />
      <polygon points="270,130 465,65 620,185 620,498 270,498" fill="#524d47" stroke="#23201e" stroke-width="3" />
      <polygon points="0,95 280,130 465,65 465,44 0,72" fill="#2c313b" stroke="#181a20" stroke-width="3" />
      <path d="M448 168 Q465 144 482 168 L482 204 L448 204 Z" fill="#18151b" stroke="#2c2824" stroke-width="3" />
      <path d="M318 498 L318 418 Q348 386 378 418 L378 498 Z" fill="#3b2818" stroke="#1c120b" stroke-width="3" />
      <!-- Corner stone dovecote -->
      <polygon points="445,325 538,278 625,325 625,498 445,498" fill="#58534b" stroke="#221e1a" stroke-width="3" />
      <polygon points="434,328 538,272 634,328 538,312" fill="#313640" stroke="#191b22" stroke-width="3" />
      <g fill="#16141a">
        <rect x="468" y="346" width="18" height="22" rx="9" />
        <rect x="502" y="346" width="18" height="22" rx="9" />
        <rect x="556" y="346" width="18" height="22" rx="9" />
        <rect x="590" y="346" width="18" height="22" rx="9" />
        <rect x="468" y="392" width="18" height="22" rx="9" />
        <rect x="502" y="392" width="18" height="22" rx="9" />
        <rect x="556" y="392" width="18" height="22" rx="9" />
        <rect x="590" y="392" width="18" height="22" rx="9" />
      </g>
      <circle cx="511" cy="364" r="5" fill="#f2ede2" />
      <circle cx="565" cy="364" r="5" fill="#f2ede2" />
      <circle cx="511" cy="410" r="5" fill="#f2ede2" />
      <!-- Weathered stone wishing well -->
      <ellipse cx="206" cy="542" rx="94" ry="30" fill="#1b2a34" stroke="#645e54" stroke-width="14" />
      <path d="M110 542 L110 612 Q206 648 302 612 L302 542 Q206 574 110 542 Z" fill="#4f4a43" stroke="#221e1a" stroke-width="3" />
      <rect x="104" y="345" width="18" height="198" fill="#523722" stroke="#1e130b" stroke-width="2" />
      <rect x="290" y="345" width="18" height="198" fill="#523722" stroke="#1e130b" stroke-width="2" />
      <path d="M88 358 Q206 322 324 358 L314 378 Q206 346 98 378 Z" fill="#5e4028" stroke="#1e130b" stroke-width="3" />
      <line x1="206" y1="364" x2="206" y2="532" stroke="#b99c6d" stroke-width="4" />
      <!-- Carved Celtic stone sundial -->
      <ellipse cx="796" cy="616" rx="142" ry="36" fill="#5a554c" stroke="#24201c" stroke-width="3" />
      <rect x="760" y="514" width="72" height="100" rx="6" fill="#635e54" stroke="#221f1c" stroke-width="3" />
      <rect x="774" y="530" width="44" height="68" rx="6" fill="none" stroke="#c99d42" stroke-width="2" opacity="0.55" />
      <ellipse cx="796" cy="508" rx="54" ry="18" fill="#777165" stroke="#221f1c" stroke-width="3" />
      <polygon points="792,504 808,438 806,506" fill="#b48a3c" stroke="#281d10" stroke-width="2" />
      <!-- Carved Celtic Garden Archway with open oak gate -->
      <path d="M895 540 L895 360 A96 105 0 0 1 1087 360 L1087 540 Z" fill="none" stroke="#6d685e" stroke-width="34" />
      <path d="M895 540 L895 360 A96 105 0 0 1 1087 360 L1087 540" fill="none" stroke="#c99d42" stroke-width="2.2" stroke-dasharray="10,6" opacity="0.58" />
      <path d="M915 538 L915 364 A76 86 0 0 1 1067 364 L1067 538 Z" fill="#2c4430" opacity="0.86" />
      <path d="M916 534 L916 376 Q952 356 978 394 L978 534 Z" fill="#593c26" stroke="#1e130b" stroke-width="3" />
      <!-- Coastal hawthorn tree -->
      <path d="M1196 540 Q1182 430 1205 340 Q1176 285 1138 242 M1205 340 Q1242 292 1264 252" fill="none" stroke="#4a3829" stroke-width="18" stroke-linecap="round" />
      <g fill="#2e4a31" opacity="0.92">
        <circle cx="1142" cy="240" r="64" />
        <circle cx="1210" cy="212" r="76" />
        <circle cx="1256" cy="274" r="56" />
        <circle cx="1158" cy="296" r="46" />
      </g>
      <g fill="#f2eadc" opacity="0.65">
        <circle cx="1126" cy="222" r="4" /><circle cx="1178" cy="192" r="4.5" /><circle cx="1234" cy="204" r="3.8" />
        <circle cx="1202" cy="252" r="3.5" /><circle cx="1248" cy="284" r="4" /><circle cx="1166" cy="300" r="3.2" />
      </g>
    </svg>
  `;
}

export function initCourtyard() {
  const panel = document.getElementById('tab-courtyard');
  if (!panel) return;

  const stage = document.getElementById('courtyardSceneStage');
  const skyHost = document.getElementById('courtyardIllumSky');
  const classicHost = document.getElementById('courtyardClassicHost');
  const canvas = document.getElementById('courtyardSceneCanvas');

  const sundialTimeEl = document.getElementById('courtyardSundialTime');
  const sundialHourEl = document.getElementById('courtyardSundialHour');
  const sundialNoteEl = document.getElementById('courtyardSundialNote');
  const wellTextEl = document.getElementById('courtyardWellText');
  const wellSourceEl = document.getElementById('courtyardWellSource');
  const doveTextEl = document.getElementById('courtyardDoveText');
  const doveRefEl = document.getElementById('courtyardDoveRef');
  const archNoticeEl = document.getElementById('courtyardArchNotice');
  const hourBadgeEl = document.getElementById('courtyardHourBadge');

  const state = loadCourtyardState();
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mount shared Illuminated sky layer once (reused with Cell/Cloister/Hearth)
  if (skyHost && !skyHost.querySelector('.illum-sky-layer')) {
    skyHost.innerHTML = buildSkyMarkup('courtyard');
  }

  let currentPhase = getSkyPhase();
  function renderClassicSvg() {
    if (!classicHost) return;
    currentPhase = getSkyPhase();
    classicHost.innerHTML = buildClassicCourtyardSvg(currentPhase);
  }
  renderClassicSvg();

  // Dynamic FX state
  const doves = [];
  const ripples = [];
  const blossoms = Array.from({ length: 14 }, (_, i) => ({
    x: 0.72 + (i * 0.047) % 0.28,
    y: 0.16 + (i * 0.091) % 0.65,
    vx: -0.008 - (i % 4) * 0.003,
    vy: 0.009 + (i % 3) * 0.004,
    r: 1.8 + (i % 3) * 0.9,
    phase: i * 1.1
  }));
  const clouds = [
    { x: 0.14, y: 0.15, w: 0.18, h: 0.06, speed: 0.004 },
    { x: 0.64, y: 0.11, w: 0.22, h: 0.07, speed: 0.003 },
    { x: 0.85, y: 0.24, w: 0.16, h: 0.05, speed: 0.005 }
  ];
  const stars = Array.from({ length: 28 }, (_, i) => ({
    x: 0.42 + ((i * 73) % 56) / 100,
    y: 0.03 + ((i * 29) % 34) / 100,
    r: 0.8 + (i % 3) * 0.45,
    phase: i * 0.85
  }));

  function spawnDoves() {
    const count = 6;
    for (let i = 0; i < count; i++) {
      doves.push({
        x: 0.42 + (Math.random() - 0.5) * 0.04,
        y: 0.48 + (Math.random() - 0.5) * 0.05,
        vx: 0.085 + i * 0.012 + Math.random() * 0.025,
        vy: -0.09 - Math.random() * 0.045,
        wing: Math.random() * Math.PI * 2,
        scale: 0.72 + Math.random() * 0.42,
        life: 0,
        maxLife: 4.8 + Math.random() * 1.4
      });
    }
    ensureLoop();
  }

  function spawnWellRipple() {
    ripples.push({ x: 0.162, y: 0.755, r: 0.005, maxR: 0.065, alpha: 0.9 });
    ensureLoop();
  }

  function syncTextUI() {
    const now = new Date();
    const { isDay, timeStr, ch } = getSolarReadout(now);
    const lit = getLiturgicalInfo(now);
    let moonLabel = '';
    try {
      const astro = getComputusAstronomy(now);
      if (astro && astro.name) moonLabel = ` · ${astro.name}`;
    } catch (e) {}
    if (hourBadgeEl) hourBadgeEl.textContent = ch.name;
    if (sundialTimeEl) sundialTimeEl.textContent = isDay ? timeStr : 'Night Vigil';
    if (sundialHourEl) sundialHourEl.textContent = `${ch.name} (${ch.latin})`;
    if (sundialNoteEl) {
      sundialNoteEl.textContent = isDay
        ? `${ch.note} Solar gnomon shadow tracks the daylight arc across the flagstones.`
        : `“In the shadow of thy wings will I rejoice.” (Psalm 63:7) — The sundial rests until sunrise (${lit.season}${moonLabel}).`;
    }

    const ref = WELL_REFLECTIONS[state.wellLastIdx] || WELL_REFLECTIONS[0];
    if (wellTextEl) wellTextEl.textContent = `“${ref.text}”`;
    if (wellSourceEl) wellSourceEl.textContent = ref.source;

    const verse = DOVECOTE_VERSES[state.doveLastIdx] || getSeasonalVerse(lit.key);
    if (doveTextEl) doveTextEl.textContent = verse.text;
    if (doveRefEl) doveRefEl.textContent = `${verse.ref} · ${lit.season}`;
  }

  function triggerWell(forceNew = true) {
    const today = todayIso();
    if (forceNew || state.wellLastDate !== today) {
      state.wellLastIdx = (state.wellLastIdx + 1) % WELL_REFLECTIONS.length;
      state.wellLastDate = today;
      state.wellDraws += 1;
      saveCourtyardState(state);
    }
    playWaterRipple();
    spawnWellRipple();
    syncTextUI();
    showToast('Water drawn from the wishing well');
  }

  function triggerDovecote(forceNew = true) {
    const today = todayIso();
    if (forceNew || state.doveLastDate !== today) {
      state.doveLastIdx = (state.doveLastIdx + 1) % DOVECOTE_VERSES.length;
      state.doveLastDate = today;
      state.doveReleases += 1;
      saveCourtyardState(state);
    }
    playDoveFlutter();
    spawnDoves();
    syncTextUI();
    showToast('White doves released over the garth');
  }

  function triggerGardenArch() {
    state.archVisits += 1;
    saveCourtyardState(state);
    if (archNoticeEl) archNoticeEl.classList.add('hidden');
    if (AbbeyNav.tabs.includes('garden') && document.getElementById('tab-garden')) {
      switchTab('garden');
    }
  }

  // Wire hotspots & quick-action pills
  panel.querySelectorAll('[data-courtyard-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-courtyard-action');
      if (action === 'sundial') {
        syncTextUI();
        if (isChimesEnabled()) playChime(523.25, 0.45, 0.016);
        const { ch, isDay, timeStr } = getSolarReadout(new Date());
        showToast(isDay ? `${timeStr} · ${ch.name}` : `Night Vigil · ${ch.name}`);
      } else if (action === 'well') {
        triggerWell(true);
      } else if (action === 'dovecote') {
        triggerDovecote(true);
      } else if (action === 'arch') {
        triggerGardenArch();
      }
    });
  });

  // Live atmospheric Canvas animation loop
  let rafId = null;
  let lastT = performance.now();

  function drawFrame(nowMs) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const dt = Math.min(0.06, Math.max(0.001, (nowMs - lastT) / 1000));
    lastT = nowMs;
    const tSec = nowMs / 1000;
    const phase = getSkyPhase();
    const illum = isIlluminated();

    // Stars at dusk/night
    if (phase === 'night' || phase === 'dusk') {
      const baseAlpha = phase === 'night' ? 0.78 : 0.28;
      stars.forEach(s => {
        const tw = reducedMotion ? 1 : (0.55 + 0.45 * Math.sin(tSec * 2.1 + s.phase));
        ctx.fillStyle = `rgba(255,248,228,${(baseAlpha * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Soft drifting clouds
    clouds.forEach(c => {
      if (!reducedMotion) {
        c.x += c.speed * dt;
        if (c.x > 1.2) c.x = -0.22;
      }
      const grad = ctx.createRadialGradient(c.x * w, c.y * h, 4, c.x * w, c.y * h, c.w * w * 0.55);
      const col = phase === 'night' ? 'rgba(180,196,220,0.08)' : (phase === 'dusk' || phase === 'dawn' ? 'rgba(255,216,184,0.16)' : 'rgba(255,255,250,0.18)');
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(c.x * w, c.y * h, c.w * w * 0.55, c.h * h * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Dynamic sundial shadow line on flagstones (center ~62.2%, 69.5%)
    const solar = getSolarReadout(new Date());
    if (solar.isDay) {
      const sx = w * 0.622;
      const sy = h * 0.695;
      const rad = ((solar.shadowDeg - 90) * Math.PI) / 180;
      const len = w * 0.048;
      ctx.save();
      ctx.strokeStyle = illum ? 'rgba(18,14,10,0.48)' : 'rgba(16,14,22,0.55)';
      ctx.lineWidth = Math.max(2, w * 0.005);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(rad) * len, sy + Math.sin(rad) * len * 0.36);
      ctx.stroke();
      ctx.restore();
    }

    // Gentle drifting hawthorn blossoms from far-right tree
    blossoms.forEach(b => {
      if (!reducedMotion) {
        b.x += (b.vx + Math.sin(tSec * 1.4 + b.phase) * 0.004) * dt;
        b.y += b.vy * dt;
        if (b.y > 0.88 || b.x < 0.52) {
          b.x = 0.8 + Math.random() * 0.2;
          b.y = 0.16 + Math.random() * 0.28;
        }
      }
      ctx.fillStyle = phase === 'night' ? 'rgba(220,224,232,0.45)' : 'rgba(255,248,236,0.72)';
      ctx.beginPath();
      ctx.ellipse(b.x * w, b.y * h, b.r, b.r * 0.62, b.phase + tSec * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Wishing well water ripple rings
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 0.045 * dt;
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.alpha <= 0.01) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(218,236,246,${(rp.alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rp.x * w, rp.y * h, rp.r * w, rp.r * h * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Animated white doves arcing across the live sky
    for (let i = doves.length - 1; i >= 0; i--) {
      const dv = doves[i];
      dv.life += dt;
      dv.x += dv.vx * dt;
      dv.y += dv.vy * dt + Math.sin(dv.life * 2.2) * 0.012 * dt;
      dv.vy += 0.008 * dt;
      dv.wing += dt * 13;
      if (dv.life > dv.maxLife || dv.x > 1.08 || dv.y < -0.08) {
        doves.splice(i, 1);
        continue;
      }
      const dx = dv.x * w;
      const dy = dv.y * h;
      const flap = Math.sin(dv.wing) * 5.5 * dv.scale;
      const fade = Math.min(1, (dv.maxLife - dv.life) * 1.4);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.strokeStyle = `rgba(255,252,244,${(0.92 * fade).toFixed(3)})`;
      ctx.fillStyle = `rgba(255,252,244,${(0.88 * fade).toFixed(3)})`;
      ctx.lineWidth = 2 * dv.scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10 * dv.scale, -flap);
      ctx.quadraticCurveTo(-4 * dv.scale, -4 * dv.scale, 0, 0);
      ctx.quadraticCurveTo(4 * dv.scale, -4 * dv.scale, 10 * dv.scale, -flap);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2 * dv.scale, 1.5 * dv.scale, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function loop(nowMs) {
    rafId = null;
    if (!panel.classList.contains('active') || document.hidden) return;
    drawFrame(nowMs);
    if (!reducedMotion || doves.length > 0 || ripples.length > 0) {
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function ensureLoop() {
    if (rafId !== null) return;
    if (!panel.classList.contains('active') || document.hidden) return;
    lastT = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  onEnter.courtyard = () => {
    syncTextUI();
    renderClassicSvg();
    if (isIlluminated()) syncAllCoastalScenes();
    drawFrame(performance.now());
    ensureLoop();
  };

  onVisualModeChange(() => {
    renderClassicSvg();
    if (isIlluminated()) syncAllCoastalScenes();
    if (panel.classList.contains('active')) {
      drawFrame(performance.now());
      ensureLoop();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && panel.classList.contains('active')) ensureLoop();
  });

  // Refresh solar time / Canonical Hour once per minute
  setInterval(() => {
    if (panel.classList.contains('active')) {
      syncTextUI();
      renderClassicSvg();
    }
  }, 60000);

  syncTextUI();
  if (isIlluminated()) syncAllCoastalScenes();
}
