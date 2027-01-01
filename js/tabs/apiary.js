import { onEnter } from '../core/nav.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { buildSkyMarkup, getSkyPhase, syncAllCoastalScenes } from '../core/coastal-scenes.js';
import { isChimesEnabled, playChime, ensureAudio } from '../core/audio.js';
import { appState } from '../core/state.js';
import { showToast } from '../core/unlocks.js';
import { getBloomingGardenSpeciesIds } from '../core/garden-events.js';
import {
  getCanonicalHour,
  WAGGLE_BLOOMS,
  HEX_CELLS,
  HONEYCOMB_PATTERNS,
  APIARY_LORE,
  BEE_FACTS_DECK
} from '../data/grounds-data.js';
import {
  getTaperCount,
  addTapers,
  onTaperChange,
  consumePendingApiaryGame,
  MAX_TAPERS
} from '../core/taper-economy.js';

const APIARY_STATE_KEY = 'abbey_apiary_state';

function loadApiaryState() {
  try {
    const raw = JSON.parse(localStorage.getItem(APIARY_STATE_KEY) || '{}');
    return {
      tapersDipped: Number(raw.tapersDipped) || 0,
      combCompletions: Number(raw.combCompletions) || 0,
      combFreeform: Boolean(raw.combFreeform),
      combPatternIdx: Number.isInteger(raw.combPatternIdx) ? Math.abs(raw.combPatternIdx) % HONEYCOMB_PATTERNS.length : 0,
      combCells: Array.isArray(raw.combCells) ? raw.combCells.filter(n => Number.isInteger(n) && n >= 0 && n < 19) : [],
      waggleBestRound: Number(raw.waggleBestRound) || 0,
      smokerSessions: Number(raw.smokerSessions) || 0,
      loreRead: Array.isArray(raw.loreRead) ? raw.loreRead.filter(s => typeof s === 'string') : [],
      factsRead: Array.isArray(raw.factsRead) ? raw.factsRead.filter(s => typeof s === 'string') : []
    };
  } catch (e) {
    return {
      tapersDipped: 0,
      combCompletions: 0,
      combFreeform: false,
      combPatternIdx: 0,
      combCells: [],
      waggleBestRound: 0,
      smokerSessions: 0,
      loreRead: [],
      factsRead: []
    };
  }
}

function saveApiaryState(st) {
  try { localStorage.setItem(APIARY_STATE_KEY, JSON.stringify(st)); } catch (e) {}
}

// Viscous warm molten beeswax dipping sound (soft low plunge + bubble shimmer)
function playWaxDipSound() {
  if (!isChimesEnabled()) return;
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.19);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.26);

    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.22;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.03, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(lp); lp.connect(ng); ng.connect(ctx.destination);
    src.start(now);
  } catch (e) {}
}

// Crisp tactile beeswax capping crunch sound
function playWaxCapCrunch(capping = true) {
  if (!isChimesEnabled()) return;
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.085);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8);
      d[i] = (Math.random() * 2 - 1) * env * 0.42;
    }
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(capping ? 1480 : 720, now);
    bp.frequency.exponentialRampToValueAtTime(capping ? 620 : 380, now + 0.08);
    bp.Q.value = 1.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(bp); bp.connect(g); g.connect(ctx.destination);
    src.start(now);
  } catch (e) {}
}

function playSoftBellows() {
  if (!isChimesEnabled()) return;
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.24;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.55);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  } catch (e) {}
}

function buildClassicApiarySvg(phase) {
  const skyGrad = {
    dawn: ['#363050', '#9f6a5c', '#e6b888'],
    day: ['#466c8c', '#7da0b8', '#c8d6dc'],
    dusk: ['#262344', '#6b475d', '#d98f5c'],
    night: ['#0c1222', '#17233b', '#22334d']
  }[phase] || ['#17233b', '#22334d', '#3a4a62'];

  const boleXs = [335, 538, 740, 937];
  const boles = boleXs.map(bx => `
    <g>
      <path d="M${bx - 70} 546 L${bx - 70} 458 A70 68 0 0 1 ${bx + 70} 458 L${bx + 70} 546 Z" fill="#181414" stroke="#6f695d" stroke-width="16" />
      <rect x="${bx - 74}" y="534" width="148" height="16" fill="#6f695e" stroke="#24201c" stroke-width="2" />
      <!-- Woven straw skep -->
      <path d="M${bx - 42} 534 Q${bx - 42} 458 ${bx} 448 Q${bx + 42} 458 ${bx + 42} 534 Z" fill="#c79e54" stroke="#4a3418" stroke-width="2.5" />
      <g stroke="#785626" stroke-width="2" opacity="0.65">
        <line x1="${bx - 39}" y1="518" x2="${bx + 39}" y2="518" />
        <line x1="${bx - 37}" y1="502" x2="${bx + 37}" y2="502" />
        <line x1="${bx - 33}" y1="486" x2="${bx + 33}" y2="486" />
        <line x1="${bx - 25}" y1="470" x2="${bx + 25}" y2="470" />
      </g>
      <path d="M${bx - 10} 534 A10 10 0 0 1 ${bx + 10} 534 Z" fill="#18100a" />
    </g>
  `).join('');

  return `
    <svg id="apiaryClassicSvg" class="grounds-classic-svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="apSkyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${skyGrad[0]}" />
          <stop offset="56%" stop-color="${skyGrad[1]}" />
          <stop offset="100%" stop-color="${skyGrad[2]}" />
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#apSkyGrad)" />
      <!-- Flagstone terrace -->
      <rect x="0" y="592" width="1280" height="128" fill="#3a3634" />
      <g stroke="rgba(16,14,12,0.45)" stroke-width="2">
        <line x1="0" y1="635" x2="1280" y2="635" />
        <line x1="0" y1="680" x2="1280" y2="680" />
        <line x1="210" y1="592" x2="170" y2="720" />
        <line x1="510" y1="592" x2="490" y2="720" />
        <line x1="820" y1="592" x2="860" y2="720" />
        <line x1="1090" y1="592" x2="1150" y2="720" />
      </g>
      <!-- Coastal stone wall -->
      <rect x="0" y="366" width="1280" height="232" fill="#524d46" stroke="#24201c" stroke-width="3" />
      <rect x="0" y="356" width="1280" height="18" fill="#6b655c" stroke="#24201c" stroke-width="2" />
      ${boles}
      <!-- Stone water trough (left) -->
      <rect x="44" y="556" width="176" height="58" rx="8" fill="#5a564e" stroke="#231f1b" stroke-width="3" />
      <ellipse cx="132" cy="566" rx="68" ry="11" fill="#3d6175" stroke="#231f1b" stroke-width="2" />
      <!-- Beekeeping bench with clay smoker & honey pot (right) -->
      <rect x="1044" y="536" width="194" height="14" rx="3" fill="#6b4b2e" stroke="#1e130b" stroke-width="2.5" />
      <rect x="1062" y="550" width="16" height="68" fill="#4f3621" />
      <rect x="1202" y="550" width="16" height="68" fill="#4f3621" />
      <!-- Smoker -->
      <rect x="1086" y="486" width="28" height="50" rx="4" fill="#6e5b46" stroke="#1e1610" stroke-width="2" />
      <polygon points="1088,486 1112,486 1106,464 1094,464" fill="#826c52" stroke="#1e1610" stroke-width="2" />
      <!-- Honey pot -->
      <ellipse cx="1142" cy="518" rx="18" ry="18" fill="#b47b34" stroke="#24160a" stroke-width="2" />
      <rect x="1132" y="497" width="20" height="8" rx="2" fill="#c99344" stroke="#24160a" stroke-width="1.5" />
      <!-- Coastal wildflowers border (heather, white clover, wild thyme) -->
      <g>
        <circle cx="90" cy="656" r="14" fill="#985d9c" opacity="0.82" />
        <circle cx="150" cy="668" r="10" fill="#efeae0" opacity="0.86" />
        <circle cx="240" cy="672" r="12" fill="#8a62a8" opacity="0.8" />
        <circle cx="420" cy="602" r="10" fill="#a86ab0" opacity="0.82" />
        <circle cx="468" cy="606" r="8" fill="#f2ede2" opacity="0.85" />
        <circle cx="615" cy="600" r="9" fill="#9c74ba" opacity="0.78" />
        <circle cx="828" cy="602" r="10" fill="#b06ca8" opacity="0.82" />
        <circle cx="888" cy="604" r="8" fill="#f4efe4" opacity="0.88" />
        <circle cx="1028" cy="672" r="14" fill="#9e62a0" opacity="0.84" />
        <circle cx="1125" cy="664" r="12" fill="#efe9dc" opacity="0.85" />
        <circle cx="1196" cy="676" r="14" fill="#8f68b2" opacity="0.8" />
      </g>
    </svg>
  `;
}

export function initApiary() {
  const panel = document.getElementById('tab-apiary');
  if (!panel) return;

  const skyHost = document.getElementById('apiaryIllumSky');
  const classicHost = document.getElementById('apiaryClassicHost');
  const sceneCanvas = document.getElementById('apiarySceneCanvas');
  const chapelSyncEl = document.getElementById('apiaryChapelSyncText');
  const statsBadgeEl = document.getElementById('apiaryStatsBadge');

  const workspace = document.getElementById('apiaryWorkspace');
  const fsBtn = document.getElementById('apiaryFullscreenBtn');
  const fsExitBtn = document.getElementById('apiaryFsExitBtn');

  const state = loadApiaryState();
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (skyHost && !skyHost.querySelector('.illum-sky-layer')) {
    skyHost.innerHTML = buildSkyMarkup('apiary');
  }

  let currentPhase = getSkyPhase();
  function renderClassicSvg() {
    if (!classicHost) return;
    currentPhase = getSkyPhase();
    classicHost.innerHTML = buildClassicApiarySvg(currentPhase);
  }
  renderClassicSvg();

  let gardenPlantMap = null;
  fetch('./assets/data/library/marian_garden.json')
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (d && Array.isArray(d.plants)) {
        gardenPlantMap = {};
        d.plants.forEach(p => { gardenPlantMap[p.id] = p; });
        syncAmbientCopy();
      }
    })
    .catch(() => {});

  function syncAmbientCopy() {
    const litCount = Array.isArray(appState.candles) ? appState.candles.filter(c => c.lit).length : 0;
    const ch = getCanonicalHour(new Date());
    const phase = getSkyPhase();
    let foragePhrase = 'heather, white clover & thyme';
    let bonusHint = '';
    const bloomIds = getBloomingGardenSpeciesIds();
    if (bloomIds.length > 0 && gardenPlantMap) {
      const names = bloomIds
        .map(id => gardenPlantMap[id] && gardenPlantMap[id].name)
        .filter(Boolean);
      if (names.length > 0) {
        const shown = names.slice(0, 3).join(', ');
        const firstBonus = gardenPlantMap[bloomIds[0]] && gardenPlantMap[bloomIds[0]].apiaryForageBonus;
        foragePhrase = `${shown}${names.length > 3 ? ` +${names.length - 3} more` : ''} & coastal wildflowers`;
        if (firstBonus) bonusHint = ` · ${firstBonus}`;
      }
    }
    if (chapelSyncEl) {
      chapelSyncEl.textContent = phase === 'night'
        ? `Chapel sanctuary: ${litCount}/12 beeswax tapers lit · Bees rest quietly inside the four skeps (${ch.name}).`
        : `Chapel sanctuary: ${litCount}/12 beeswax tapers lit · Bees forage ${foragePhrase} (${ch.name})${bonusHint}`;
    }
    if (statsBadgeEl) {
      statsBadgeEl.textContent = `${state.tapersDipped} tapers · ${state.combCompletions} combs`;
    }
    const invEl = document.getElementById('apiaryTaperInventory');
    if (invEl) {
      const tc = getTaperCount();
      invEl.textContent = `🕯️ ${tc}/${MAX_TAPERS}`;
      invEl.classList.toggle('is-empty', tc === 0);
    }
  }
  window.addEventListener('abbey:garden-update', syncAmbientCopy);
  onTaperChange(syncAmbientCopy);

  // ---------------- AMBIENT SCENE BEES & SMOKE ----------------
  const boles = [
    { x: 0.262, y: 0.725 },
    { x: 0.420, y: 0.725 },
    { x: 0.578, y: 0.725 },
    { x: 0.732, y: 0.725 }
  ];
  const sceneFlowers = [
    { x: 0.09, y: 0.90 }, { x: 0.18, y: 0.92 }, { x: 0.34, y: 0.80 },
    { x: 0.49, y: 0.81 }, { x: 0.65, y: 0.80 }, { x: 0.79, y: 0.81 },
    { x: 0.86, y: 0.91 }, { x: 0.93, y: 0.89 }
  ];
  const bees = Array.from({ length: 16 }, (_, i) => {
    const home = boles[i % 4];
    const target = sceneFlowers[i % sceneFlowers.length];
    return {
      homeX: home.x, homeY: home.y,
      targetX: target.x, targetY: target.y,
      t: Math.random(),
      dir: i % 2 === 0 ? 1 : -1,
      speed: 0.16 + Math.random() * 0.14,
      bob: Math.random() * Math.PI * 2,
      wing: Math.random() * Math.PI * 2
    };
  });
  const sceneSmoke = [];

  function spawnSceneSmokeBurst(count = 14) {
    for (let i = 0; i < count; i++) {
      sceneSmoke.push({
        x: 0.862 + (Math.random() - 0.5) * 0.014,
        y: 0.665,
        vx: -0.015 - Math.random() * 0.02,
        vy: -0.055 - Math.random() * 0.035,
        r: 4 + Math.random() * 6,
        alpha: 0.48,
        delay: i * 0.2
      });
    }
    ensureSceneLoop();
  }

  let sceneRaf = null;
  let sceneLastT = performance.now();

  function drawScene(nowMs) {
    if (!sceneCanvas) return;
    const rect = sceneCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (sceneCanvas.width !== Math.round(w * dpr) || sceneCanvas.height !== Math.round(h * dpr)) {
      sceneCanvas.width = Math.round(w * dpr);
      sceneCanvas.height = Math.round(h * dpr);
    }
    const ctx = sceneCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const dt = Math.min(0.06, Math.max(0.001, (nowMs - sceneLastT) / 1000));
    sceneLastT = nowMs;
    const phase = getSkyPhase();

    // Twinkling stars at dusk/night in transparent sky band
    if (phase === 'night' || phase === 'dusk') {
      const aBase = phase === 'night' ? 0.72 : 0.24;
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 83 + 17) % 94 + 3) / 100 * w;
        const sy = ((i * 41 + 9) % 40 + 4) / 100 * h;
        const tw = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(nowMs * 0.002 + i);
        ctx.fillStyle = `rgba(255,248,225,${(aBase * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 0.9 + (i % 3) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Drifting honeybees during Dawn / Day / Dusk (quietly resting at Night/Compline)
    const activeFlying = phase !== 'night';
    if (activeFlying) {
      bees.forEach(b => {
        if (!reducedMotion) {
          b.t += b.dir * b.speed * dt;
          b.wing += dt * 42;
          if (b.t >= 1) { b.t = 1; b.dir = -1; }
          if (b.t <= 0) { b.t = 0; b.dir = 1; }
        }
        const bx = (b.homeX + (b.targetX - b.homeX) * b.t) * w + Math.sin(nowMs * 0.004 + b.bob) * 6;
        const by = (b.homeY + (b.targetY - b.homeY) * b.t) * h - Math.sin(b.t * Math.PI) * h * 0.14 + Math.cos(nowMs * 0.005 + b.bob) * 4;
        ctx.fillStyle = 'rgba(255,248,224,0.65)';
        ctx.beginPath();
        ctx.ellipse(bx - 1.5, by - 2.6 - Math.sin(b.wing) * 1.1, 2.2, 1.3, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8b642';
        ctx.beginPath();
        ctx.ellipse(bx, by, 2.5, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e150c';
        ctx.fillRect(bx - 0.6, by - 1.5, 1.2, 3);
      });
    }

    // Gentle rising smoke wisps from bench clay smoker (86.2%, 68%)
    for (let i = sceneSmoke.length - 1; i >= 0; i--) {
      const p = sceneSmoke[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.x += p.vx * dt + Math.sin(nowMs * 0.003 + i) * 0.006 * dt;
      p.y += p.vy * dt;
      p.r += 9 * dt;
      p.alpha -= 0.11 * dt;
      if (p.alpha <= 0.01 || p.y < 0.08) {
        sceneSmoke.splice(i, 1);
        continue;
      }
      const g = ctx.createRadialGradient(p.x * w, p.y * h, 1, p.x * w, p.y * h, p.r);
      g.addColorStop(0, `rgba(232,226,214,${p.alpha.toFixed(3)})`);
      g.addColorStop(1, 'rgba(232,226,214,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function sceneLoop(nowMs) {
    sceneRaf = null;
    if (!panel.classList.contains('active') || document.hidden) return;
    drawScene(nowMs);
    if (!reducedMotion || sceneSmoke.length > 0) {
      sceneRaf = window.requestAnimationFrame(sceneLoop);
    }
  }

  function ensureSceneLoop() {
    if (sceneRaf !== null) return;
    if (!panel.classList.contains('active') || document.hidden) return;
    sceneLastT = performance.now();
    sceneRaf = window.requestAnimationFrame(sceneLoop);
  }

  // ---------------- FULL-SCREEN WORKSPACE TOGGLE ----------------
  function setFullscreen(on) {
    if (!workspace) return;
    workspace.classList.toggle('is-fullscreen', on);
    document.body.classList.toggle('abbey-fs-locked', on);
    if (fsBtn) fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    redrawActiveGame();
  }
  if (fsBtn) fsBtn.addEventListener('click', () => setFullscreen(!workspace.classList.contains('is-fullscreen')));
  if (fsExitBtn) fsExitBtn.addEventListener('click', () => setFullscreen(false));

  // ---------------- GAME SWITCHING ----------------
  let activeGame = 'dip';
  const gameBtns = panel.querySelectorAll('[data-apiary-game]');
  const gamePanels = panel.querySelectorAll('.apiary-game-panel');

  function selectGame(gameId) {
    activeGame = gameId;
    gameBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-apiary-game') === gameId));
    gamePanels.forEach(p => p.classList.toggle('active', p.id === `apiaryGame-${gameId}`));
    redrawActiveGame();
  }

  gameBtns.forEach(btn => {
    btn.addEventListener('click', () => selectGame(btn.getAttribute('data-apiary-game')));
  });

  panel.querySelectorAll('[data-apiary-hotspot]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-apiary-hotspot');
      if (target === 'smoker') {
        selectGame('smoke');
        spawnSceneSmokeBurst(16);
      } else {
        selectGame(target);
      }
      if (workspace && typeof workspace.scrollIntoView === 'function') {
        workspace.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
      }
    });
  });

  function setupCanvas(cvs) {
    const rect = cvs.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 400));
    const h = Math.max(180, Math.round(rect.height || 300));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(h * dpr);
    }
    const ctx = cvs.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // ---------------- WAVE 15 ILLUMINATED MODE SPRITE PACK ----------------
  const APIARY_SPRITE_URLS = {
    vat: './assets/illuminated/apiary/apiary_dipping_vat_open.webp',
    taper: './assets/illuminated/apiary/apiary_taper_dipped.webp',
    comb: './assets/illuminated/apiary/apiary_comb_hex_frame.webp',
    bee: './assets/illuminated/apiary/apiary_scout_bee.webp',
    medallions: './assets/illuminated/apiary/apiary_forage_medallions_5.webp',
    smoker: './assets/illuminated/apiary/apiary_clay_smoker_front.webp'
  };
  const MEDALLION_CROPS = {
    heather:  [6, 164, 276, 278],
    hawthorn: [262, 6, 278, 276],
    clover:   [518, 164, 278, 278],
    thyme:    [52, 462, 278, 278],
    thrift:   [472, 462, 278, 278]
  };
  const apiarySprites = {};
  let spritesStarted = false;
  function ensureApiarySprites() {
    if (spritesStarted || !isIlluminated()) return;
    spritesStarted = true;
    Object.entries(APIARY_SPRITE_URLS).forEach(([key, url]) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        apiarySprites[key] = img;
        if (panel.classList.contains('active')) redrawActiveGame();
      };
      img.src = url;
    });
  }
  function spriteReady(key) {
    if (!isIlluminated()) return null;
    ensureApiarySprites();
    const img = apiarySprites[key];
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }
  ensureApiarySprites();

  /* ======== MINIGAME 1: BEESWAX TAPER DIPPING (8 LAYERS) ======== */
  const dipCanvas = document.getElementById('apiaryDipCanvas');
  const dipStatus = document.getElementById('apiaryDipStatus');
  const dipResetBtn = document.getElementById('apiaryDipResetBtn');
  const COOL_TARGET_MS = 1600;
  const dip = {
    coats: 0,
    maxCoats: 8,
    dipping: false,
    dragging: false,
    y: 0,
    holdMs: 0,
    coolRemainMs: 0,
    waxSoundPlayed: false,
    drips: []
  };
  let dipLastT = performance.now();
  let dipRaf = null;
  let lastCoolLabelSec = -1;

  function drawDip() {
    if (!dipCanvas) return;
    const { ctx, w, h } = setupCanvas(dipCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const vatImg = spriteReady('vat');
    const taperImg = spriteReady('taper');
    const vatTop = vatImg ? h * 0.44 : h * 0.61;
    const vatW = vatImg ? Math.min(w * 0.68, h * 0.63 * (vatImg.naturalWidth / vatImg.naturalHeight)) : w * 0.48;
    const vatH = vatImg ? vatW * (vatImg.naturalHeight / vatImg.naturalWidth) : h * 0.28;
    const vatX = (w - vatW) / 2;
    const vatY = vatImg ? (h - vatH - 12) : vatTop;
    const poolY = vatImg ? (vatY + vatH * 0.34) : (vatTop + 7);
    const poolRx = vatImg ? (vatW * 0.37) : (vatW * 0.46);
    const poolRy = vatImg ? (vatH * 0.09) : 13;

    // Subtle glowing hearth embers beneath the open dipping vat
    const emberPulse = reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(performance.now() * 0.005);
    const emberGrad = ctx.createRadialGradient(w / 2, h * 0.90, 6, w / 2, h * 0.88, w * 0.28);
    emberGrad.addColorStop(0, `rgba(255, 132, 42, ${(0.58 * emberPulse).toFixed(2)})`);
    emberGrad.addColorStop(0.5, `rgba(196, 62, 18, ${(0.28 * emberPulse).toFixed(2)})`);
    emberGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = emberGrad;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.89, w * 0.28, h * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (vatImg) {
      ctx.drawImage(vatImg, vatX, vatY, vatW, vatH);
      // Warm shimmer overlay over the molten wax surface
      const shimmer = ctx.createRadialGradient(w / 2, poolY, 4, w / 2, poolY, poolRx);
      shimmer.addColorStop(0, `rgba(255, 240, 170, ${(0.18 * emberPulse).toFixed(3)})`);
      shimmer.addColorStop(1, 'rgba(255, 210, 96, 0)');
      ctx.fillStyle = shimmer;
      ctx.beginPath();
      ctx.ellipse(w / 2, poolY, poolRx, poolRy, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Classic Mode embers + open-top cast-iron & copper dipping vat
      for (let i = 0; i < 9; i++) {
        const ex = w / 2 - w * 0.14 + i * (w * 0.035);
        const ey = h * 0.89 + ((i % 2) * 3);
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 178, 72, ${(0.82 * emberPulse).toFixed(2)})` : 'rgba(210, 74, 24, 0.72)';
        ctx.beginPath();
        ctx.arc(ex, ey, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      const vatGrad = ctx.createLinearGradient(vatX, vatTop, vatX + vatW, vatTop);
      vatGrad.addColorStop(0, '#221c18');
      vatGrad.addColorStop(0.32, '#4a3d33');
      vatGrad.addColorStop(0.7, '#342a23');
      vatGrad.addColorStop(1, '#1a1412');
      ctx.fillStyle = vatGrad;
      ctx.strokeStyle = '#8b6f4e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(vatX, vatTop, vatW, h * 0.28, [8, 8, 28, 28]);
      ctx.fill();
      ctx.stroke();

      const waxGrad = ctx.createRadialGradient(w / 2, vatTop + 8, 8, w / 2, vatTop + 10, vatW * 0.48);
      waxGrad.addColorStop(0, '#fff0a8');
      waxGrad.addColorStop(0.55, '#eab246');
      waxGrad.addColorStop(1, '#a96c18');
      ctx.fillStyle = waxGrad;
      ctx.beginPath();
      ctx.ellipse(w / 2, vatTop + 7, poolRx, poolRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 244, 198, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Subtle ripples when wick/taper is submerged in the molten pool
    if (dip.y >= 0.62) {
      ctx.strokeStyle = 'rgba(255, 246, 206, 0.58)';
      ctx.lineWidth = 1.3;
      const rr = 12 + (dip.holdMs % 520) / 13;
      ctx.beginPath();
      ctx.ellipse(w / 2, poolY, Math.min(poolRx * 0.9, rr), Math.min(poolRy * 0.85, rr * 0.24), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Taper & horizontal dipping bar
    const liftY = vatImg ? h * 0.08 : h * 0.14;
    const dipY = vatImg ? (poolY - h * 0.16) : h * 0.49;
    const ty = liftY + (dipY - liftY) * dip.y;
    const taperLen = vatImg ? h * 0.42 : h * 0.34;
    const halfW = 2.6 + dip.coats * 1.55;

    // Guide rails hint
    ctx.strokeStyle = 'rgba(247, 214, 130, 0.16)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 58, liftY - 6);
    ctx.lineTo(w / 2 - 58, dipY - 6);
    ctx.moveTo(w / 2 + 58, liftY - 6);
    ctx.lineTo(w / 2 + 58, dipY - 6);
    ctx.stroke();
    ctx.setLineDash([]);

    // Wooden horizontal dipping bar with brass hook
    ctx.strokeStyle = '#6f4c2c';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 54, ty - 10);
    ctx.lineTo(w / 2 + 54, ty - 10);
    ctx.stroke();
    ctx.strokeStyle = '#d4af66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, ty - 10);
    ctx.lineTo(w / 2, ty + 4);
    ctx.stroke();

    // Clip submerged lower portion cleanly behind molten wax surface line
    ctx.save();
    if (vatImg) {
      ctx.beginPath();
      ctx.rect(0, 0, w, poolY + 4);
      ctx.clip();
    }

    if (taperImg && dip.coats > 0) {
      // Scale hand-dipped taper sprite width progressively from thin coat 1 to full coat 8
      const coatScale = 0.42 + (dip.coats / dip.maxCoats) * 0.72;
      const tH = taperLen + 14;
      const tW = Math.max(8, tH * (taperImg.naturalWidth / taperImg.naturalHeight) * coatScale);
      ctx.drawImage(taperImg, w / 2 - tW / 2, ty + 2, tW, tH);
    } else {
      // Braided linen wick (0 coats or Classic Mode)
      ctx.strokeStyle = '#eee3c9';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w / 2, ty + 2);
      ctx.lineTo(w / 2, ty + taperLen + 10);
      ctx.stroke();

      // Layered hand-dipped amber beeswax taper body (Classic Mode)
      if (dip.coats > 0) {
        const tGrad = ctx.createLinearGradient(w / 2 - halfW, 0, w / 2 + halfW, 0);
        tGrad.addColorStop(0, '#9a6318');
        tGrad.addColorStop(0.32, '#fce292');
        tGrad.addColorStop(0.68, '#d4942b');
        tGrad.addColorStop(1, '#784810');
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.moveTo(w / 2 - halfW * 0.64, ty + 14);
        ctx.lineTo(w / 2 + halfW * 0.64, ty + 14);
        ctx.lineTo(w / 2 + halfW, ty + taperLen);
        ctx.quadraticCurveTo(w / 2, ty + taperLen + 11, w / 2 - halfW, ty + taperLen);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 240, 190, 0.28)';
        ctx.lineWidth = 1;
        for (let c = 1; c < dip.coats; c++) {
          const yBand = ty + 22 + (taperLen - 28) * (c / dip.coats);
          ctx.beginPath();
          ctx.moveTo(w / 2 - halfW * 0.58, yBand);
          ctx.lineTo(w / 2 + halfW * 0.58, yBand);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Drips
    dip.drips.forEach(dr => {
      ctx.fillStyle = `rgba(248, 212, 114, ${dr.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y, 2.8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Layer badge & progress dots
    ctx.fillStyle = 'rgba(248, 232, 192, 0.9)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Layer ${dip.coats}/${dip.maxCoats}`, 14, 22);
    if (dip.coolRemainMs > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f7d682';
      ctx.fillText(`Cooling ${(dip.coolRemainMs / 1000).toFixed(1)}s`, w - 14, 22);
    }

    for (let i = 0; i < dip.maxCoats; i++) {
      ctx.fillStyle = i < dip.coats ? '#f7d682' : 'rgba(247,214,130,0.22)';
      ctx.beginPath();
      ctx.arc(w / 2 - ((dip.maxCoats - 1) * 14) / 2 + i * 14, h * 0.96 - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function stepDip(nowMs) {
    dipRaf = null;
    if (!panel.classList.contains('active') || activeGame !== 'dip') return;
    const dt = Math.min(0.06, Math.max(0.001, (nowMs - dipLastT) / 1000));
    dipLastT = nowMs;

    if (dip.dipping && !dip.dragging) {
      dip.y = Math.min(1, dip.y + dt * 2.8);
    } else if (!dip.dipping && !dip.dragging) {
      dip.y = Math.max(0, dip.y - dt * 2.6);
    }

    if (dip.y >= 0.78) {
      dip.holdMs += dt * 1000;
      if (!dip.waxSoundPlayed) {
        dip.waxSoundPlayed = true;
        playWaxDipSound();
      }
    } else if (dip.y < 0.55) {
      dip.waxSoundPlayed = false;
    }

    if (dip.y <= 0.15 && dip.coolRemainMs > 0) {
      dip.coolRemainMs = Math.max(0, dip.coolRemainMs - dt * 1000);
      const sec = Math.ceil(dip.coolRemainMs / 100) / 10;
      if (dip.coolRemainMs === 0 && dip.coats < dip.maxCoats) {
        if (dipStatus) dipStatus.textContent = `Layer ${dip.coats}/${dip.maxCoats} cooled — drag the bar down to dip again.`;
      } else if (Math.abs(sec - lastCoolLabelSec) >= 0.2) {
        lastCoolLabelSec = sec;
        if (dipStatus && dip.coats < dip.maxCoats) {
          dipStatus.textContent = `Layer ${dip.coats}/${dip.maxCoats} — rest a moment to cool (${sec.toFixed(1)}s), then dip again.`;
        }
      }
    }

    for (let i = dip.drips.length - 1; i >= 0; i--) {
      dip.drips[i].y += 120 * dt;
      dip.drips[i].alpha -= 0.9 * dt;
      if (dip.drips[i].alpha <= 0) dip.drips.splice(i, 1);
    }

    drawDip();
    if (dip.dipping || dip.dragging || dip.y > 0.01 || dip.drips.length > 0 || dip.coolRemainMs > 0 || !reducedMotion) {
      dipRaf = window.requestAnimationFrame(stepDip);
    }
  }

  function startDipAction(clientY) {
    if (dip.coats >= dip.maxCoats) {
      dip.coats = 0;
      dip.coolRemainMs = 0;
      if (dipStatus) dipStatus.textContent = 'New linen wick hung — drag down or hold to dip into warm beeswax.';
    }
    dip.dipping = true;
    dip.dragging = false;
    dip.holdMs = 0;
    dip.waxSoundPlayed = false;
    dipLastT = performance.now();
    if (dipCanvas && typeof clientY === 'number') {
      const rect = dipCanvas.getBoundingClientRect();
      const relY = (clientY - rect.top) / Math.max(1, rect.height);
      if (relY < 0.36) {
        dip.dragging = true;
        dip.y = Math.max(0, Math.min(1, (relY - 0.14) / 0.36));
      }
    }
    if (!dipRaf) dipRaf = window.requestAnimationFrame(stepDip);
  }

  function moveDipAction(clientY) {
    if (!dip.dragging || !dipCanvas) return;
    const rect = dipCanvas.getBoundingClientRect();
    const relY = (clientY - rect.top) / Math.max(1, rect.height);
    dip.y = Math.max(0, Math.min(1, (relY - 0.14) / 0.38));
  }

  function endDipAction() {
    if (!dip.dipping && !dip.dragging) return;
    dip.dipping = false;
    dip.dragging = false;
    if (dip.holdMs >= 260 && dip.coats < dip.maxCoats) {
      const patient = dip.coolRemainMs <= 120 || dip.coats === 0;
      dip.coats += 1;
      dip.coolRemainMs = COOL_TARGET_MS;
      lastCoolLabelSec = -1;
      if (!patient) {
        const rect = dipCanvas ? dipCanvas.getBoundingClientRect() : { width: 400, height: 300 };
        dip.drips.push({ x: (rect.width || 400) / 2 + (Math.random() - 0.5) * 14, y: (rect.height || 300) * 0.48, alpha: 0.96 });
        if (dipStatus) dipStatus.textContent = `Layer ${dip.coats}/${dip.maxCoats} — a warm drip fell; pause to cool (${(COOL_TARGET_MS/1000).toFixed(1)}s) before dipping again.`;
      } else if (dip.coats === dip.maxCoats) {
        dip.coolRemainMs = 0;
        state.tapersDipped += 1;
        saveApiaryState(state);
        const res = addTapers(2);
        syncAmbientCopy();
        if (isChimesEnabled()) {
          playChime(523.25, 0.7, 0.022);
          setTimeout(() => playChime(659.25, 0.9, 0.02), 140);
          setTimeout(() => playChime(783.99, 1.0, 0.018), 280);
        }
        const addedNote = res.added > 0 ? `+${res.added} Beeswax Tapers added to Chapel (${res.count}/${MAX_TAPERS}).` : `Chapel taper chest is full (${res.count}/${MAX_TAPERS}).`;
        if (dipStatus) dipStatus.textContent = `Altar taper complete (${state.tapersDipped} dipped)! ${addedNote}`;
        showToast(`✦ ${addedNote}`);
      } else {
        if (isChimesEnabled()) playChime(392 + dip.coats * 36, 0.4, 0.018);
        if (dipStatus) dipStatus.textContent = `Layer ${dip.coats}/${dip.maxCoats} — rest a moment to cool, then dip again.`;
      }
    } else if (dip.coats < dip.maxCoats && dip.holdMs < 260) {
      if (dipStatus) dipStatus.textContent = 'Hold or plunge into the molten beeswax pool briefly to coat the wick.';
    }
    if (!dipRaf) dipRaf = window.requestAnimationFrame(stepDip);
  }

  if (dipCanvas) {
    dipCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (dipCanvas.setPointerCapture) { try { dipCanvas.setPointerCapture(e.pointerId); } catch (err) {} }
      startDipAction(e.clientY);
    });
    dipCanvas.addEventListener('pointermove', (e) => moveDipAction(e.clientY));
    window.addEventListener('pointerup', endDipAction);
    window.addEventListener('pointercancel', endDipAction);
  }
  if (dipResetBtn) {
    dipResetBtn.addEventListener('click', () => {
      dip.coats = 0; dip.y = 0; dip.dipping = false; dip.dragging = false; dip.coolRemainMs = 0; dip.drips.length = 0;
      if (dipStatus) dipStatus.textContent = 'Drag the dipping bar down (or press & hold) to plunge the linen wick into warm molten beeswax.';
      drawDip();
    });
  }

  /* ======== MINIGAME 2: TACTILE HONEYCOMB CAPPING (19-CELL HEX) ======== */
  const combCanvas = document.getElementById('apiaryCombCanvas');
  const combFlash = document.getElementById('apiaryCombFlash');
  const combStatus = document.getElementById('apiaryCombStatus');
  const combModeBtn = document.getElementById('apiaryCombModeBtn');
  const combNextBtn = document.getElementById('apiaryCombNextBtn');
  const combClearBtn = document.getElementById('apiaryCombClearBtn');
  const combSet = new Set(state.combCells);
  let combDragging = false;
  let combPaintSeal = true;
  let lastPaintedIdx = -1;

  function hexCenter(q, r, w, h, radius) {
    const x = w / 2 + radius * Math.sqrt(3) * (q + r / 2);
    const y = h / 2 + radius * 1.5 * r;
    return { x, y };
  }

  function drawHex(ctx, cx, cy, rad) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 30);
      const px = cx + rad * Math.cos(a);
      const py = cy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function triggerCombFlash() {
    if (!combFlash) return;
    combFlash.classList.add('hidden');
    void combFlash.offsetWidth;
    combFlash.classList.remove('hidden');
    setTimeout(() => combFlash.classList.add('hidden'), 1450);
  }

  function getCombRadius(w, h) {
    const combImg = spriteReady('comb');
    if (combImg) {
      const aspect = combImg.naturalWidth / combImg.naturalHeight;
      const drawH = Math.min(h * 0.96, (w * 0.96) / aspect);
      return drawH * 0.0905;
    }
    return Math.min(w, h) * 0.106;
  }

  function drawComb() {
    if (!combCanvas) return;
    const { ctx, w, h } = setupCanvas(combCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const combImg = spriteReady('comb');
    const rad = getCombRadius(w, h);
    const pattern = HONEYCOMB_PATTERNS[state.combPatternIdx] || HONEYCOMB_PATTERNS[0];
    const targetSet = new Set(pattern.cells);

    if (combImg) {
      const aspect = combImg.naturalWidth / combImg.naturalHeight;
      const drawH = Math.min(h * 0.96, (w * 0.96) / aspect);
      const drawW = drawH * aspect;
      ctx.drawImage(combImg, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
    } else {
      // Carved oak hexagonal outer frame border (Classic Mode)
      drawHex(ctx, w / 2, h / 2, rad * 4.55);
      const frameGrad = ctx.createLinearGradient(w * 0.15, h * 0.1, w * 0.85, h * 0.9);
      frameGrad.addColorStop(0, '#5a3a20');
      frameGrad.addColorStop(0.5, '#3b2414');
      frameGrad.addColorStop(1, '#26170c');
      ctx.fillStyle = frameGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 174, 86, 0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    HEX_CELLS.forEach(cell => {
      const { x, y } = hexCenter(cell.q, cell.r, w, h, rad);
      const capped = combSet.has(cell.idx);
      const isTarget = !state.combFreeform && targetSet.has(cell.idx);

      if (!combImg) {
        // Outer wax cell wall recess (Classic Mode)
        drawHex(ctx, x, y, rad - 1.2);
        ctx.fillStyle = '#6c4814';
        ctx.fill();
      }

      const innerRad = combImg ? rad - 2.2 : rad - 2.8;
      drawHex(ctx, x, y, innerRad);
      if (capped) {
        // Hand-scraped opaque golden beeswax capping with raised ridges
        const g = ctx.createRadialGradient(x - rad * 0.22, y - rad * 0.24, 2, x, y, rad);
        g.addColorStop(0, '#fff0b2');
        g.addColorStop(0.52, '#e2ac3e');
        g.addColorStop(1, '#9c6818');
        ctx.fillStyle = g;
        ctx.fill();

        ctx.save();
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 246, 206, 0.34)';
        ctx.lineWidth = 1.2;
        for (let s = -2; s <= 2; s++) {
          ctx.beginPath();
          ctx.moveTo(x - rad, y + s * (rad * 0.32) - 4);
          ctx.lineTo(x + rad, y + s * (rad * 0.32) + 4);
          ctx.stroke();
        }
        ctx.restore();

        drawHex(ctx, x, y, innerRad);
        ctx.strokeStyle = 'rgba(255, 242, 186, 0.88)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        // Shimmering translucent amber nectar inside open deep hex facet
        const nGrad = ctx.createRadialGradient(x + rad * 0.14, y + rad * 0.18, 2, x, y, rad);
        if (combImg) {
          nGrad.addColorStop(0, isTarget ? 'rgba(248, 192, 58, 0.34)' : 'rgba(186, 114, 20, 0.16)');
          nGrad.addColorStop(0.7, isTarget ? 'rgba(138, 76, 12, 0.24)' : 'rgba(62, 32, 8, 0.14)');
          nGrad.addColorStop(1, 'rgba(34, 18, 6, 0.28)');
        } else {
          nGrad.addColorStop(0, isTarget ? 'rgba(246, 178, 42, 0.56)' : 'rgba(186, 114, 20, 0.34)');
          nGrad.addColorStop(0.65, isTarget ? 'rgba(138, 76, 12, 0.72)' : 'rgba(72, 38, 12, 0.78)');
          nGrad.addColorStop(1, 'rgba(34, 18, 6, 0.94)');
        }
        ctx.fillStyle = nGrad;
        ctx.fill();
        ctx.strokeStyle = isTarget ? 'rgba(250, 218, 126, 0.88)' : (combImg ? 'rgba(220, 174, 88, 0.28)' : 'rgba(196, 146, 62, 0.42)');
        ctx.lineWidth = isTarget ? 2.0 : 1.1;
        ctx.stroke();

        // Liquid amber reflection crescent
        ctx.fillStyle = 'rgba(255, 238, 172, 0.30)';
        ctx.beginPath();
        ctx.ellipse(x - rad * 0.22, y - rad * 0.26, rad * 0.24, rad * 0.10, -0.45, 0, Math.PI * 2);
        ctx.fill();

        if (isTarget) {
          ctx.fillStyle = 'rgba(255, 228, 146, 0.82)';
          ctx.beginPath();
          ctx.arc(x, y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    if (combModeBtn) {
      const shortName = pattern.name.split(' / ')[0];
      combModeBtn.textContent = state.combFreeform ? 'Mode: Freeform Zen' : `Pattern: ${shortName}`;
    }
  }

  function findCombCellAt(clientX, clientY) {
    if (!combCanvas) return null;
    const rect = combCanvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const rad = getCombRadius(rect.width, rect.height);
    let best = null;
    let bestD = rad * 0.96;
    HEX_CELLS.forEach(cell => {
      const { x, y } = hexCenter(cell.q, cell.r, rect.width, rect.height, rad);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestD = d; best = cell; }
    });
    return best;
  }

  function applyCombCell(cell, shouldSeal) {
    if (!cell || cell.idx === lastPaintedIdx) return;
    const had = combSet.has(cell.idx);
    if (shouldSeal && had) return;
    if (!shouldSeal && !had) return;
    lastPaintedIdx = cell.idx;
    if (shouldSeal) combSet.add(cell.idx);
    else combSet.delete(cell.idx);

    state.combCells = [...combSet];
    playWaxCapCrunch(shouldSeal);

    if (!state.combFreeform) {
      const pattern = HONEYCOMB_PATTERNS[state.combPatternIdx] || HONEYCOMB_PATTERNS[0];
      const match = pattern.cells.length === combSet.size && pattern.cells.every(idx => combSet.has(idx));
      if (match) {
        state.combCompletions += 1;
        triggerCombFlash();
        if (combStatus) combStatus.textContent = 'Honeycomb sealed cleanly! Yielded wax for Chapel tapers.';
        showToast(`✦ ${pattern.name} sealed cleanly!`);
        if (isChimesEnabled()) {
          playChime(523.25, 0.65, 0.02);
          setTimeout(() => playChime(659.25, 0.75, 0.02), 110);
          setTimeout(() => playChime(783.99, 0.95, 0.018), 220);
        }
      } else {
        if (combStatus) combStatus.textContent = `${pattern.name} — ${pattern.note} (${combSet.size}/${pattern.cells.length} sealed)`;
      }
    } else {
      if (combStatus) combStatus.textContent = `Freeform Zen — ${combSet.size} of 19 cells sealed in warm beeswax.`;
    }
    saveApiaryState(state);
    syncAmbientCopy();
    drawComb();
  }

  if (combCanvas) {
    combCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const cell = findCombCellAt(e.clientX, e.clientY);
      if (!cell) return;
      combDragging = true;
      lastPaintedIdx = -1;
      combPaintSeal = !combSet.has(cell.idx);
      if (combCanvas.setPointerCapture) { try { combCanvas.setPointerCapture(e.pointerId); } catch (err) {} }
      applyCombCell(cell, combPaintSeal);
    });
    combCanvas.addEventListener('pointermove', (e) => {
      if (!combDragging) return;
      applyCombCell(findCombCellAt(e.clientX, e.clientY), combPaintSeal);
    });
    window.addEventListener('pointerup', () => { combDragging = false; lastPaintedIdx = -1; });
    window.addEventListener('pointercancel', () => { combDragging = false; lastPaintedIdx = -1; });
  }
  if (combModeBtn) {
    combModeBtn.addEventListener('click', () => {
      state.combFreeform = !state.combFreeform;
      saveApiaryState(state);
      drawComb();
      if (combStatus) {
        const pat = HONEYCOMB_PATTERNS[state.combPatternIdx];
        combStatus.textContent = state.combFreeform ? 'Freeform Zen — tap or swipe any hex cell to cap or uncap.' : `${pat.name} — ${pat.note} (${combSet.size}/${pat.cells.length})`;
      }
    });
  }
  if (combNextBtn) {
    combNextBtn.addEventListener('click', () => {
      state.combFreeform = false;
      state.combPatternIdx = (state.combPatternIdx + 1) % HONEYCOMB_PATTERNS.length;
      combSet.clear();
      state.combCells = [];
      saveApiaryState(state);
      drawComb();
      const pat = HONEYCOMB_PATTERNS[state.combPatternIdx];
      if (combStatus) combStatus.textContent = `${pat.name} — ${pat.note} (0/${pat.cells.length})`;
    });
  }
  if (combClearBtn) {
    combClearBtn.addEventListener('click', () => {
      combSet.clear();
      state.combCells = [];
      saveApiaryState(state);
      drawComb();
      if (combStatus) combStatus.textContent = 'Honeycomb cleared — tap or swipe hex cells to seal.';
    });
  }

  /* ======== MINIGAME 3: THE WAGGLE DANCE (5-BLOOM ARC) ======== */
  const waggleCanvas = document.getElementById('apiaryWaggleCanvas');
  const waggleStatus = document.getElementById('apiaryWaggleStatus');
  const waggleStartBtn = document.getElementById('apiaryWaggleStartBtn');
  const waggleBloomBtnsWrap = document.getElementById('apiaryWaggleBloomBtns');

  const waggle = {
    seq: [],
    inputIdx: 0,
    round: 0,
    playing: false,
    showing: false,
    activeBloom: null,
    flashBloom: null,
    beeAngle: -Math.PI / 2,
    danceT: 0,
    danceLoopDir: 1,
    dust: [],
    trace: [],
    tracing: false,
    showTimer: null,
    flashTimer: null
  };
  let waggleRaf = null;
  let waggleLastT = performance.now();

  if (waggleBloomBtnsWrap) {
    waggleBloomBtnsWrap.innerHTML = WAGGLE_BLOOMS.map(bl => (
      `<button type="button" class="apiary-bloom-btn" data-bloom-id="${bl.id}"><span class="apiary-bloom-dot" style="background:${bl.color};"></span>${bl.name}</button>`
    )).join('');
    waggleBloomBtnsWrap.querySelectorAll('[data-bloom-id]').forEach(btn => {
      btn.addEventListener('click', () => handleBloomInput(btn.getAttribute('data-bloom-id')));
    });
  }

  function highlightWaggleBtn(bloomId) {
    if (!waggleBloomBtnsWrap) return;
    waggleBloomBtnsWrap.querySelectorAll('[data-bloom-id]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-bloom-id') === bloomId);
    });
  }

  function getWaggleBeeCenter(w, h) {
    return { cx: w * 0.5, cy: h * 0.69 };
  }

  function ensureWaggleLoop() {
    if (waggleRaf || !waggleCanvas || !panel.classList.contains('active') || activeGame !== 'waggle') return;
    waggleLastT = performance.now();
    waggleRaf = window.requestAnimationFrame(stepWaggle);
  }

  function drawWaggle() {
    if (!waggleCanvas) return;
    const { ctx, w, h } = setupCanvas(waggleCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark-meadow radial scrim (works in both Classic & Illuminated)
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    bgGrad.addColorStop(0, 'rgba(66, 54, 30, 0.24)');
    bgGrad.addColorStop(1, 'rgba(18, 22, 16, 0.14)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const { cx, cy } = getWaggleBeeCenter(w, h);
    const activeId = waggle.activeBloom || waggle.flashBloom;

    // Gentle arc curve linking the 5 coastal blooms overhead
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 190, 118, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    WAGGLE_BLOOMS.forEach((bl, idx) => {
      const bx = bl.x * w;
      const by = bl.y * h;
      if (idx === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    });
    ctx.stroke();
    ctx.restore();

    // Directional beam toward active bloom while scout bee dances
    if (activeId) {
      const bl = WAGGLE_BLOOMS.find(b => b.id === activeId);
      if (bl) {
        const tx = bl.x * w;
        const ty = bl.y * h;
        ctx.save();
        const beam = ctx.createLinearGradient(cx, cy, tx, ty);
        beam.addColorStop(0, 'rgba(247, 214, 130, 0.55)');
        beam.addColorStop(1, 'rgba(247, 214, 130, 0.16)');
        ctx.strokeStyle = beam;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Interactive player drag-trace line
    if (waggle.trace.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(247, 214, 130, 0.72)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      waggle.trace.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // 5 coastal blooms arced across the top
    const medSheet = spriteReady('medallions');
    const labelOffset = w < 340 ? 11 : 13;
    WAGGLE_BLOOMS.forEach(bl => {
      const bx = bl.x * w;
      const by = bl.y * h;
      const lit = activeId === bl.id;
      const crop = medSheet ? MEDALLION_CROPS[bl.id] : null;

      if (medSheet && crop) {
        const baseR = Math.min(w * 0.088, 34);
        const r = lit ? baseR + 4 : baseR;
        if (lit) {
          const glow = ctx.createRadialGradient(bx, by, r * 0.5, bx, by, r + 18);
          glow.addColorStop(0, 'rgba(255, 228, 140, 0.72)');
          glow.addColorStop(1, 'rgba(255, 228, 140, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(bx, by, r + 18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(medSheet, crop[0], crop[1], crop[2], crop[3], bx - r, by - r, r * 2, r * 2);
        ctx.restore();
        if (lit) {
          ctx.strokeStyle = 'rgba(255, 232, 142, 0.96)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(bx, by, r + 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        return;
      }

      // Classic Mode vector blossoms + label
      const r = lit ? 22 : (w < 340 ? 15 : 17);
      if (lit) {
        const glow = ctx.createRadialGradient(bx, by, 4, bx, by, 40);
        glow.addColorStop(0, 'rgba(255, 228, 140, 0.65)');
        glow.addColorStop(1, 'rgba(255, 228, 140, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bx, by, 40, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? 'rgba(42, 32, 18, 0.78)' : 'rgba(26, 22, 16, 0.56)';
      ctx.strokeStyle = lit ? 'rgba(247, 214, 130, 0.92)' : 'rgba(218, 188, 122, 0.38)';
      ctx.lineWidth = lit ? 2 : 1.1;
      ctx.beginPath();
      ctx.arc(bx, by, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const petalCount = bl.id === 'clover' ? 7 : 5;
      for (let p = 0; p < petalCount; p++) {
        const a = (p / petalCount) * Math.PI * 2 - Math.PI / 2;
        ctx.fillStyle = bl.color;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * r * 0.42, by + Math.sin(a) * r * 0.42, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = bl.center;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.27, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lit ? '#fff5d6' : 'rgba(244, 234, 213, 0.88)';
      ctx.font = w < 340 ? '600 9.5px system-ui, sans-serif' : '600 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bl.name, bx, by + r + labelOffset + 2);
    });

    // Center scout bee figure-eight dance floor
    const padR = Math.min(48, Math.max(36, h * 0.19));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(224, 168, 38, 0.12)';
    ctx.strokeStyle = 'rgba(224, 168, 38, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, padR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle figure-eight guide oriented along the current dance vector
    ctx.rotate(waggle.beeAngle + Math.PI / 2);
    ctx.strokeStyle = activeId ? 'rgba(247, 214, 130, 0.45)' : 'rgba(224, 190, 118, 0.2)';
    ctx.lineWidth = 1.25;
    const loopR = padR * 0.36;
    ctx.beginPath();
    ctx.ellipse(-loopR, 0, loopR, padR * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(loopR, 0, loopR, padR * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Bee motion along alternating L/R figure-eight with vibrating central waggle run
    const phase = waggle.danceT % 1;
    let ox = 0;
    let oy = 0;
    let heading = -Math.PI / 2;
    let isWaggling = false;
    if (waggle.activeBloom && !reducedMotion) {
      if (phase < 0.42) {
        // Central straight waggle run (upward in local space = toward bloom)
        const u = phase / 0.42;
        oy = padR * 0.52 - u * (padR * 1.04);
        ox = Math.sin(u * Math.PI * 10) * 3.4;
        heading = -Math.PI / 2 + Math.cos(u * Math.PI * 10) * 0.22;
        isWaggling = true;
      } else {
        // Alternating left/right semicircular return loop
        const u = (phase - 0.42) / 0.58;
        const side = waggle.danceLoopDir;
        const ang = -Math.PI / 2 + u * Math.PI * side;
        ox = side * loopR + Math.cos(ang) * loopR;
        oy = Math.sin(ang) * (padR * 0.52);
        heading = ang + (Math.PI / 2) * side;
      }
    } else if (reducedMotion && waggle.activeBloom) {
      oy = -padR * 0.2;
      heading = -Math.PI / 2;
    } else {
      // Gentle idle hover
      ox = Math.sin(waggle.danceT * Math.PI * 2) * 5;
      oy = Math.cos(waggle.danceT * Math.PI * 4) * 3;
      heading = -Math.PI / 2 + Math.sin(waggle.danceT * Math.PI * 2) * 0.2;
    }

    // Emit golden wax dust during active vibrating waggle run
    if (isWaggling && Math.random() < 0.55) {
      const cosR = Math.cos(waggle.beeAngle + Math.PI / 2);
      const sinR = Math.sin(waggle.beeAngle + Math.PI / 2);
      waggle.dust.push({
        x: cx + ox * cosR - oy * sinR,
        y: cy + ox * sinR + oy * cosR,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18 - 6,
        r: 1.4 + Math.random() * 1.8,
        alpha: 0.9
      });
    }

    // Draw top-down European scout bee
    ctx.translate(ox, oy);
    ctx.rotate(heading + Math.PI / 2);
    const beeImg = spriteReady('bee');
    if (beeImg) {
      const beeH = Math.min(54, Math.max(42, h * 0.19));
      const beeW = beeH * (beeImg.naturalWidth / beeImg.naturalHeight);
      const vib = (waggle.activeBloom && !reducedMotion) ? Math.sin(performance.now() * 0.09) * 0.05 : 0;
      ctx.rotate(vib);
      ctx.drawImage(beeImg, -beeW / 2, -beeH / 2, beeW, beeH);
    } else {
      const wingBeat = (waggle.activeBloom && !reducedMotion) ? Math.sin(performance.now() * 0.08) * 0.28 : 0.06;
      ctx.fillStyle = 'rgba(255, 248, 224, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-6.5, 1, 7, 3.2, -0.55 + wingBeat, 0, Math.PI * 2);
      ctx.ellipse(6.5, 1, 7, 3.2, 0.55 - wingBeat, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5a934';
      ctx.beginPath();
      ctx.ellipse(0, 5.5, 4.8, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#26180d';
      ctx.fillRect(-4.3, 3.2, 8.6, 1.9);
      ctx.fillRect(-4.1, 6.8, 8.2, 1.8);
      ctx.beginPath();
      ctx.arc(0, 10.6, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c48a28';
      ctx.beginPath();
      ctx.ellipse(0, -1.5, 4.3, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f140c';
      ctx.beginPath();
      ctx.arc(0, -6.2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f140c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-1.3, -8.2);
      ctx.lineTo(-3.4, -11.4);
      ctx.moveTo(1.3, -8.2);
      ctx.lineTo(3.4, -11.4);
      ctx.stroke();
    }
    ctx.restore();

    // Sparkling golden wax dust particles
    waggle.dust.forEach(p => {
      ctx.fillStyle = `rgba(255, 224, 130, ${p.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function stepWaggle(nowMs) {
    waggleRaf = null;
    if (!panel.classList.contains('active') || activeGame !== 'waggle') return;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - waggleLastT) / 1000));
    waggleLastT = nowMs;

    if (!reducedMotion) {
      const prevFloor = Math.floor(waggle.danceT);
      waggle.danceT += dt * (waggle.activeBloom ? 1.08 : 0.25);
      if (waggle.activeBloom && Math.floor(waggle.danceT) !== prevFloor) {
        waggle.danceLoopDir *= -1;
      }
    }

    for (let i = waggle.dust.length - 1; i >= 0; i--) {
      const p = waggle.dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= 1.35 * dt;
      if (p.alpha <= 0) waggle.dust.splice(i, 1);
    }

    drawWaggle();
    if (!reducedMotion || waggle.dust.length > 0 || waggle.tracing) {
      waggleRaf = window.requestAnimationFrame(stepWaggle);
    }
  }

  function showWaggleStep(idx) {
    if (idx >= waggle.seq.length) {
      waggle.showing = false;
      waggle.activeBloom = null;
      waggle.inputIdx = 0;
      highlightWaggleBtn(null);
      drawWaggle();
      if (waggleStatus) waggleStatus.textContent = `Round ${waggle.round}: trace from the bee or tap the ${waggle.seq.length} blooms in order.`;
      return;
    }
    const id = waggle.seq[idx];
    const bl = WAGGLE_BLOOMS.find(b => b.id === id);
    waggle.activeBloom = id;
    waggle.danceT = 0;
    waggle.danceLoopDir = idx % 2 === 0 ? 1 : -1;
    waggle.beeAngle = bl ? Math.atan2(bl.y - 0.69, bl.x - 0.5) : -Math.PI / 2;
    highlightWaggleBtn(id);
    if (isChimesEnabled() && bl) playChime(392 + WAGGLE_BLOOMS.indexOf(bl) * 65, 0.45, 0.018);
    drawWaggle();
    ensureWaggleLoop();
    waggle.showTimer = setTimeout(() => {
      waggle.activeBloom = null;
      highlightWaggleBtn(null);
      drawWaggle();
      waggle.showTimer = setTimeout(() => showWaggleStep(idx + 1), 240);
    }, 920);
  }

  function startWaggleRound() {
    clearTimeout(waggle.showTimer);
    waggle.playing = true;
    waggle.showing = true;
    waggle.round += 1;
    const pick = WAGGLE_BLOOMS[Math.floor(Math.random() * WAGGLE_BLOOMS.length)];
    waggle.seq.push(pick.id);
    if (waggleStatus) waggleStatus.textContent = `Round ${waggle.round}: watch the scout bee’s figure-eight waggle…`;
    if (waggleStartBtn) waggleStartBtn.textContent = 'Restart Dance';
    showWaggleStep(0);
  }

  function handleBloomInput(bloomId) {
    if (!waggle.playing || waggle.showing) return;
    waggle.flashBloom = bloomId;
    clearTimeout(waggle.flashTimer);
    const bl = WAGGLE_BLOOMS.find(b => b.id === bloomId);
    if (bl) waggle.beeAngle = Math.atan2(bl.y - 0.69, bl.x - 0.5);
    highlightWaggleBtn(bloomId);
    if (isChimesEnabled() && bl) playChime(392 + WAGGLE_BLOOMS.indexOf(bl) * 65, 0.35, 0.016);
    drawWaggle();
    waggle.flashTimer = setTimeout(() => {
      waggle.flashBloom = null;
      if (!waggle.showing) highlightWaggleBtn(null);
      drawWaggle();
    }, 260);

    if (bloomId === waggle.seq[waggle.inputIdx]) {
      waggle.inputIdx += 1;
      if (waggle.inputIdx >= waggle.seq.length) {
        if (waggle.round > state.waggleBestRound) {
          state.waggleBestRound = waggle.round;
          saveApiaryState(state);
        }
        waggle.showing = true;
        if (waggleStatus) waggleStatus.textContent = `Well followed! Round ${waggle.round} complete (best: ${state.waggleBestRound}).`;
        if (waggle.round % 3 === 0 || waggle.round === 1) {
          showToast(`✦ Waggle Dance Round ${waggle.round} complete!`);
        }
        waggle.showTimer = setTimeout(startWaggleRound, 900);
      }
    } else {
      waggle.playing = false;
      if (waggleStatus) waggleStatus.textContent = `The scout bee rests — reached round ${waggle.round} (best: ${state.waggleBestRound}). Tap Start Dance to fly again.`;
      showToast('Better luck next time!');
      waggle.seq = [];
      waggle.round = 0;
      if (waggleStartBtn) waggleStartBtn.textContent = 'Start Dance';
    }
  }

  function findBloomAt(mx, my, rect, radius = 36) {
    for (const bl of WAGGLE_BLOOMS) {
      if (Math.hypot(mx - bl.x * rect.width, my - bl.y * rect.height) <= radius) {
        return bl;
      }
    }
    return null;
  }

  if (waggleCanvas) {
    waggleCanvas.addEventListener('pointerdown', (e) => {
      if (!waggle.playing || waggle.showing) return;
      const rect = waggleCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = findBloomAt(mx, my, rect, 36);
      if (hit) {
        handleBloomInput(hit.id);
        return;
      }
      // Allow dragging/tracing a path from the scout bee pad outward toward a bloom
      const { cx, cy } = getWaggleBeeCenter(rect.width, rect.height);
      if (Math.hypot(mx - cx, my - cy) <= 58) {
        waggle.tracing = true;
        waggle.trace = [{ x: cx, y: cy }, { x: mx, y: my }];
        waggleCanvas.setPointerCapture?.(e.pointerId);
        ensureWaggleLoop();
      }
    });
    waggleCanvas.addEventListener('pointermove', (e) => {
      if (!waggle.tracing) return;
      const rect = waggleCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      waggle.trace.push({ x: mx, y: my });
      if (waggle.trace.length > 48) waggle.trace.shift();
      const { cx, cy } = getWaggleBeeCenter(rect.width, rect.height);
      waggle.beeAngle = Math.atan2(my - cy, mx - cx);
      const hit = findBloomAt(mx, my, rect, 34);
      if (hit) {
        waggle.tracing = false;
        waggle.trace = [];
        handleBloomInput(hit.id);
      }
    });
    const endWaggleTrace = (e) => {
      if (!waggle.tracing) return;
      waggle.tracing = false;
      const rect = waggleCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = findBloomAt(mx, my, rect, 42);
      waggle.trace = [];
      if (hit) handleBloomInput(hit.id);
      else drawWaggle();
    };
    waggleCanvas.addEventListener('pointerup', endWaggleTrace);
    waggleCanvas.addEventListener('pointercancel', endWaggleTrace);
  }
  if (waggleStartBtn) {
    waggleStartBtn.addEventListener('click', () => {
      waggle.seq = [];
      waggle.round = 0;
      waggle.trace = [];
      waggle.tracing = false;
      startWaggleRound();
    });
  }

  /* ======== MINIGAME 4: TENDING THE SKEPS (SMOKER BREATHING) ======== */
  const smokeCanvas = document.getElementById('apiarySmokeCanvas');
  const smokeStatus = document.getElementById('apiarySmokeStatus');
  const smokeStartBtn = document.getElementById('apiarySmokeStartBtn');
  const smokePuffBtn = document.getElementById('apiarySmokePuffBtn');
  const smoker = {
    running: false,
    puff: 0,
    totalPuffs: 4,
    phase: 'idle',
    elapsed: 0,
    autoPuffed: false,
    squeeze: 0,
    wisps: []
  };
  let smokeRaf = null;
  let smokeLastT = performance.now();

  function getSmokerMetrics(w, h) {
    const smImg = spriteReady('smoker');
    const cx = w * 0.5;
    if (smImg) {
      const smH = Math.min(168, Math.max(122, h * 0.50));
      const smW = smH * (smImg.naturalWidth / smImg.naturalHeight);
      const smX = cx - 0.447 * smW;
      const smY = h - smH - 8;
      const nozzleY = smY + 4;
      const maxR = Math.min(60, Math.max(40, (smY - 32) * 0.48));
      const ringCy = smY - maxR - 4;
      return { smImg, cx, smX, smY, smW, smH, nozzleY, ringCy, maxR };
    }
    return { smImg: null, cx, smX: 0, smY: 0, smW: 0, smH: 0, nozzleY: h * 0.52, ringCy: h * 0.42, maxR: Math.min(72, Math.max(48, h * 0.26)) };
  }

  function emitSmokeWisps(count = 6) {
    if (!smokeCanvas) return;
    const rect = smokeCanvas.getBoundingClientRect();
    const w = rect.width || 400;
    const h = rect.height || 300;
    const { cx, nozzleY } = getSmokerMetrics(w, h);
    for (let i = 0; i < count; i++) {
      smoker.wisps.push({
        x: cx + (Math.random() - 0.5) * 14,
        y: nozzleY - Math.random() * 8,
        vx: (Math.random() - 0.5) * 18,
        vy: -(38 + Math.random() * 28),
        r: 9 + Math.random() * 8,
        drift: Math.random() * Math.PI * 2,
        alpha: 0.44 + Math.random() * 0.22
      });
    }
    smoker.squeeze = 1;
    playSoftBellows();
  }

  function triggerBellowsPuff() {
    if (!smoker.running || smoker.phase !== 'exhale') {
      if (smoker.phase === 'idle') {
        emitSmokeWisps(5);
        smokeLastT = performance.now();
        if (!smokeRaf) smokeRaf = window.requestAnimationFrame(stepSmoke);
      }
      return;
    }
    smoker.autoPuffed = true;
    emitSmokeWisps(8);
    spawnSceneSmokeBurst(6);
    if (!smokeRaf) {
      smokeLastT = performance.now();
      smokeRaf = window.requestAnimationFrame(stepSmoke);
    }
  }

  function syncSmokePuffBtn() {
    if (!smokePuffBtn) return;
    const show = smoker.running && smoker.phase === 'exhale';
    smokePuffBtn.classList.toggle('hidden', !show);
  }

  function drawSmoke() {
    if (!smokeCanvas) return;
    const { ctx, w, h } = setupCanvas(smokeCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const { smImg, cx, smX, smY, smW, smH, nozzleY, ringCy, maxR } = getSmokerMetrics(w, h);
    const prog = smoker.phase === 'inhale'
      ? Math.min(1, smoker.elapsed / 3.5)
      : (smoker.phase === 'exhale' ? Math.max(0, 1 - smoker.elapsed / 4.5) : 0.25);

    // Expanding/contracting breathing ring centered directly above smoker nozzle
    const ringR = 20 + prog * Math.max(18, maxR - 20);
    ctx.save();
    const ringGlow = ctx.createRadialGradient(cx, ringCy, ringR * 0.65, cx, ringCy, ringR + 12);
    if (smoker.phase === 'exhale') {
      ringGlow.addColorStop(0, 'rgba(220, 232, 226, 0)');
      ringGlow.addColorStop(0.65, 'rgba(220, 232, 226, 0.22)');
      ringGlow.addColorStop(1, 'rgba(220, 232, 226, 0)');
    } else {
      ringGlow.addColorStop(0, 'rgba(247, 214, 130, 0)');
      ringGlow.addColorStop(0.65, 'rgba(247, 214, 130, 0.2)');
      ringGlow.addColorStop(1, 'rgba(247, 214, 130, 0)');
    }
    ctx.fillStyle = ringGlow;
    ctx.beginPath();
    ctx.arc(cx, ringCy, ringR + 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = smoker.phase === 'exhale' ? 'rgba(224, 234, 228, 0.72)' : 'rgba(247, 214, 130, 0.66)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, ringCy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Translucent rising smoke wisps curling toward top edge
    smoker.wisps.forEach(rn => {
      const grad = ctx.createRadialGradient(rn.x, rn.y, rn.r * 0.1, rn.x, rn.y, rn.r);
      grad.addColorStop(0, `rgba(236, 232, 224, ${(rn.alpha * 0.9).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(236, 232, 224, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(rn.x, rn.y, rn.r * 1.15, rn.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    if (smImg) {
      // Photorealistic clay bee smoker centered cleanly on nozzle axis
      const sxScale = 1 - smoker.squeeze * 0.045;
      const syScale = 1 + smoker.squeeze * 0.025;
      ctx.save();
      ctx.translate(cx, smY + smH);
      ctx.scale(sxScale, syScale);
      ctx.drawImage(smImg, smX - cx, -smH, smW, smH);
      ctx.restore();
    } else {
      // Classic Mode centered clay bee smoker with bellows
      const bodyTop = h * 0.64;
      const bodyH = Math.min(62, h * 0.26);
      const bodyW = 46;
      const bellowsOffset = smoker.squeeze * 9;

      ctx.save();
      ctx.fillStyle = '#3f2d20';
      ctx.strokeStyle = '#a88450';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + bodyW * 0.5, bodyTop + bodyH * 0.72);
      ctx.lineTo(cx + bodyW * 0.5 + 26 - bellowsOffset, bodyTop + bodyH * 0.85);
      ctx.lineTo(cx + bodyW * 0.5 + 22 - bellowsOffset * 0.7, bodyTop + bodyH * 0.16);
      ctx.lineTo(cx + bodyW * 0.5, bodyTop + bodyH * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const clayGrad = ctx.createLinearGradient(cx - bodyW * 0.5, 0, cx + bodyW * 0.5, 0);
      clayGrad.addColorStop(0, '#4f3a2c');
      clayGrad.addColorStop(0.45, '#7c5d46');
      clayGrad.addColorStop(1, '#3e2d22');
      ctx.fillStyle = clayGrad;
      ctx.strokeStyle = '#c9a66b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(cx - bodyW * 0.5, bodyTop, bodyW, bodyH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(218, 178, 102, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - bodyW * 0.5 + 2, bodyTop + bodyH * 0.32);
      ctx.lineTo(cx + bodyW * 0.5 - 2, bodyTop + bodyH * 0.32);
      ctx.moveTo(cx - bodyW * 0.5 + 2, bodyTop + bodyH * 0.74);
      ctx.lineTo(cx + bodyW * 0.5 - 2, bodyTop + bodyH * 0.74);
      ctx.stroke();

      ctx.fillStyle = clayGrad;
      ctx.strokeStyle = '#c9a66b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 21, bodyTop);
      ctx.lineTo(cx - 6, nozzleY);
      ctx.lineTo(cx + 6, nozzleY);
      ctx.lineTo(cx + 21, bodyTop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (smoker.running) {
        ctx.fillStyle = smoker.phase === 'exhale' ? 'rgba(255, 176, 84, 0.85)' : 'rgba(232, 134, 56, 0.55)';
        ctx.fillRect(cx - 10, bodyTop + bodyH - 7, 20, 2.5);
      }
    }

    ctx.fillStyle = '#f3e6c8';
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = smoker.phase === 'inhale'
      ? 'Inhale slowly — preparing the clay smoker'
      : (smoker.phase === 'exhale'
        ? `Exhale — puff cool smoke... Puff ${smoker.puff} of ${smoker.totalPuffs}`
        : 'Tap the clay smoker or Begin Tending');
    ctx.fillText(label, cx, 24);
  }

  function stepSmoke(nowMs) {
    smokeRaf = null;
    if (!panel.classList.contains('active') || activeGame !== 'smoke') return;
    const dt = Math.min(0.06, Math.max(0.001, (nowMs - smokeLastT) / 1000));
    smokeLastT = nowMs;

    smoker.squeeze = Math.max(0, smoker.squeeze - dt * 3.8);

    for (let i = smoker.wisps.length - 1; i >= 0; i--) {
      const rn = smoker.wisps[i];
      rn.y += rn.vy * dt;
      rn.x += (rn.vx + Math.sin(nowMs * 0.002 + rn.drift) * 14) * dt;
      rn.r += 16 * dt;
      rn.alpha -= 0.16 * dt;
      if (rn.alpha <= 0 || rn.y + rn.r < 0) smoker.wisps.splice(i, 1);
    }

    if (smoker.running) {
      smoker.elapsed += dt;
      if (smoker.phase === 'inhale' && smoker.elapsed >= 3.5) {
        smoker.phase = 'exhale';
        smoker.elapsed = 0;
        smoker.autoPuffed = false;
        smoker.puff += 1;
        syncSmokePuffBtn();
        if (smokeStatus) {
          smokeStatus.textContent = `Exhale — puff cool smoke... Puff ${smoker.puff} of ${smoker.totalPuffs}.`;
        }
      } else if (smoker.phase === 'exhale') {
        if (!smoker.autoPuffed && smoker.elapsed >= 0.35) {
          smoker.autoPuffed = true;
          emitSmokeWisps(7);
        }
        if (smoker.elapsed >= 4.5) {
          if (smoker.puff >= smoker.totalPuffs) {
            smoker.running = false;
            smoker.phase = 'idle';
            syncSmokePuffBtn();
            state.smokerSessions += 1;
            saveApiaryState(state);
            spawnSceneSmokeBurst(20);
            if (isChimesEnabled()) playChime(523.25, 0.9, 0.02);
            if (smokeStatus) smokeStatus.textContent = `The skeps are settled and peaceful (${state.smokerSessions} calm sessions).`;
            if (smokeStartBtn) smokeStartBtn.textContent = 'Tend Skeps Again';
            showToast('Cool smoke drifted over the bee boles');
          } else {
            smoker.phase = 'inhale';
            smoker.elapsed = 0;
            syncSmokePuffBtn();
            if (smokeStatus) smokeStatus.textContent = 'Inhale slowly — preparing the clay smoker.';
          }
        }
      }
    }

    drawSmoke();
    if (smoker.running || smoker.wisps.length > 0 || smoker.squeeze > 0.01) {
      smokeRaf = window.requestAnimationFrame(stepSmoke);
    }
  }

  if (smokeStartBtn) {
    smokeStartBtn.addEventListener('click', () => {
      smoker.running = true;
      smoker.puff = 0;
      smoker.phase = 'inhale';
      smoker.elapsed = 0;
      smoker.autoPuffed = false;
      smokeLastT = performance.now();
      smokeStartBtn.textContent = 'Tending…';
      if (smokeStatus) smokeStatus.textContent = 'Inhale slowly — preparing the clay smoker.';
      syncSmokePuffBtn();
      if (!smokeRaf) smokeRaf = window.requestAnimationFrame(stepSmoke);
    });
  }
  if (smokePuffBtn) {
    smokePuffBtn.addEventListener('click', triggerBellowsPuff);
  }
  if (smokeCanvas) {
    smokeCanvas.addEventListener('pointerdown', triggerBellowsPuff);
  }

  function redrawActiveGame() {
    if (activeGame === 'dip') drawDip();
    else if (activeGame === 'comb') drawComb();
    else if (activeGame === 'waggle') {
      drawWaggle();
      ensureWaggleLoop();
    } else if (activeGame === 'smoke') {
      drawSmoke();
      if (smoker.running && !smokeRaf) {
        smokeLastT = performance.now();
        smokeRaf = window.requestAnimationFrame(stepSmoke);
      }
    }
  }

  // ---------------- OFFLINE BEE LORE CARDS ----------------
  const loreGrid = document.getElementById('apiaryLoreGrid');
  if (loreGrid) {
    loreGrid.innerHTML = APIARY_LORE.map(item => `
      <button type="button" class="apiary-lore-card" data-lore-id="${item.id}" aria-expanded="false">
        <div class="apiary-lore-head">
          <span class="apiary-lore-title">${item.title}</span>
          <span class="badge">${item.feast}</span>
        </div>
        <div class="apiary-lore-sub">${item.subtitle}</div>
        <p class="apiary-lore-body">${item.text}</p>
      </button>
    `).join('');
    loreGrid.querySelectorAll('.apiary-lore-card').forEach(card => {
      card.addEventListener('click', () => {
        const open = card.classList.toggle('is-open');
        card.setAttribute('aria-expanded', open ? 'true' : 'false');
        const id = card.getAttribute('data-lore-id');
        if (open && id && !state.loreRead.includes(id)) {
          state.loreRead.push(id);
          saveApiaryState(state);
        }
      });
    });
  }

  // ---------------- 24-CARD OFFLINE "BEE FACTS!" MODAL DECK ----------------
  const factsModal = document.getElementById('beeFactsModal');
  const factsOpenBtn = document.getElementById('apiaryFactsBtn');
  const factsOpenBtn2 = document.getElementById('apiaryFactsBtn2');
  const factsCloseBtn = document.getElementById('beeFactsCloseBtn');
  const factsCounter = document.getElementById('beeFactsCounter');
  const factsStage = document.getElementById('beeFactsCardStage');
  const factsCat = document.getElementById('beeFactsCat');
  const factsTitle = document.getElementById('beeFactsTitle');
  const factsTeaser = document.getElementById('beeFactsTeaser');
  const factsCatBack = document.getElementById('beeFactsCatBack');
  const factsTitleBack = document.getElementById('beeFactsTitleBack');
  const factsText = document.getElementById('beeFactsText');
  const factsPrevBtn = document.getElementById('beeFactsPrevBtn');
  const factsFlipBtn = document.getElementById('beeFactsFlipBtn');
  const factsNextBtn = document.getElementById('beeFactsNextBtn');

  let factIdx = 0;
  let factFlipped = false;
  let factSwipeStart = null;

  function markFactRead(card) {
    if (!card || !card.id) return;
    if (!state.factsRead.includes(card.id)) {
      state.factsRead.push(card.id);
      saveApiaryState(state);
    }
  }

  function renderFactCard() {
    if (!BEE_FACTS_DECK.length) return;
    const card = BEE_FACTS_DECK[factIdx];
    if (factsCounter) factsCounter.textContent = `Card ${factIdx + 1} of ${BEE_FACTS_DECK.length}`;
    if (factsCat) factsCat.textContent = card.cat;
    if (factsTitle) factsTitle.textContent = card.title;
    if (factsTeaser) factsTeaser.textContent = card.teaser;
    if (factsCatBack) factsCatBack.textContent = card.cat;
    if (factsTitleBack) factsTitleBack.textContent = card.title;
    if (factsText) factsText.textContent = card.text;
    if (factsStage) {
      factsStage.classList.toggle('is-flipped', factFlipped);
      factsStage.setAttribute('aria-pressed', factFlipped ? 'true' : 'false');
    }
    if (factsFlipBtn) factsFlipBtn.textContent = factFlipped ? 'Show Front' : 'Flip Card';
    if (factFlipped) markFactRead(card);
  }

  function openBeeFactsModal() {
    if (!factsModal) return;
    factFlipped = false;
    renderFactCard();
    factsModal.classList.remove('hidden');
    factsStage?.focus?.();
  }

  function closeBeeFactsModal() {
    if (!factsModal) return;
    factsModal.classList.add('hidden');
  }

  function stepFactCard(delta) {
    if (!BEE_FACTS_DECK.length) return;
    factIdx = (factIdx + delta + BEE_FACTS_DECK.length) % BEE_FACTS_DECK.length;
    factFlipped = false;
    renderFactCard();
  }

  function toggleFactFlip() {
    factFlipped = !factFlipped;
    renderFactCard();
  }

  if (factsOpenBtn) factsOpenBtn.addEventListener('click', openBeeFactsModal);
  if (factsOpenBtn2) factsOpenBtn2.addEventListener('click', openBeeFactsModal);
  if (factsCloseBtn) factsCloseBtn.addEventListener('click', closeBeeFactsModal);
  if (factsPrevBtn) factsPrevBtn.addEventListener('click', () => stepFactCard(-1));
  if (factsNextBtn) factsNextBtn.addEventListener('click', () => stepFactCard(1));
  if (factsFlipBtn) factsFlipBtn.addEventListener('click', toggleFactFlip);

  if (factsModal) {
    factsModal.addEventListener('click', (e) => {
      if (e.target === factsModal) closeBeeFactsModal();
    });
  }

  if (factsStage) {
    factsStage.addEventListener('pointerdown', (e) => {
      factSwipeStart = { x: e.clientX, y: e.clientY };
    });
    factsStage.addEventListener('pointerup', (e) => {
      if (!factSwipeStart) return;
      const dx = e.clientX - factSwipeStart.x;
      const dy = e.clientY - factSwipeStart.y;
      factSwipeStart = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
        stepFactCard(dx < 0 ? 1 : -1);
      } else {
        toggleFactFlip();
      }
    });
    factsStage.addEventListener('pointercancel', () => { factSwipeStart = null; });
    factsStage.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggleFactFlip();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!factsModal || factsModal.classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      closeBeeFactsModal();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepFactCard(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepFactCard(1);
    } else if (e.key === ' ' && document.activeElement !== factsStage && document.activeElement !== factsFlipBtn) {
      e.preventDefault();
      toggleFactFlip();
    }
  });

  // ---------------- TAB & VISUAL MODE HOOKS ----------------
  onEnter.apiary = () => {
    syncAmbientCopy();
    renderClassicSvg();
    if (isIlluminated()) syncAllCoastalScenes();
    drawScene(performance.now());
    ensureSceneLoop();
    const pendingGame = consumePendingApiaryGame();
    if (pendingGame) {
      selectGame(pendingGame);
      if (workspace && typeof workspace.scrollIntoView === 'function') {
        workspace.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
      }
    } else {
      redrawActiveGame();
    }
  };

  onVisualModeChange(() => {
    renderClassicSvg();
    if (isIlluminated()) syncAllCoastalScenes();
    if (panel.classList.contains('active')) {
      drawScene(performance.now());
      ensureSceneLoop();
      redrawActiveGame();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && panel.classList.contains('active')) {
      ensureSceneLoop();
      if (activeGame === 'waggle') ensureWaggleLoop();
    }
  });

  syncAmbientCopy();
  redrawActiveGame();
}
