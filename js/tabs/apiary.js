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
  APIARY_LORE
} from '../data/grounds-data.js';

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
      loreRead: Array.isArray(raw.loreRead) ? raw.loreRead.filter(s => typeof s === 'string') : []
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
      loreRead: []
    };
  }
}

function saveApiaryState(st) {
  try { localStorage.setItem(APIARY_STATE_KEY, JSON.stringify(st)); } catch (e) {}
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
  }
  window.addEventListener('abbey:garden-update', syncAmbientCopy);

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

  /* ======== MINIGAME 1: BEESWAX TAPER DIPPING ======== */
  const dipCanvas = document.getElementById('apiaryDipCanvas');
  const dipStatus = document.getElementById('apiaryDipStatus');
  const dipResetBtn = document.getElementById('apiaryDipResetBtn');
  const dip = { coats: 0, maxCoats: 8, dipping: false, y: 0, holdMs: 0, coolMs: 0, drips: [] };
  let dipLastT = performance.now();
  let dipRaf = null;

  function drawDip() {
    if (!dipCanvas) return;
    const { ctx, w, h } = setupCanvas(dipCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Warm dipping vat
    const vatTop = h * 0.62;
    const vatW = w * 0.44;
    const vatX = (w - vatW) / 2;
    ctx.fillStyle = '#362d26';
    ctx.strokeStyle = '#756248';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(vatX, vatTop, vatW, h * 0.30, [6, 6, 20, 20]);
    ctx.fill();
    ctx.stroke();

    // Molten golden beeswax surface
    const waxGrad = ctx.createLinearGradient(0, vatTop, 0, vatTop + 26);
    waxGrad.addColorStop(0, '#fae08a');
    waxGrad.addColorStop(1, '#c88724');
    ctx.fillStyle = waxGrad;
    ctx.beginPath();
    ctx.ellipse(w / 2, vatTop + 6, vatW * 0.46, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Taper position
    const liftY = h * 0.14;
    const dipY = h * 0.46;
    const ty = liftY + (dipY - liftY) * dip.y;
    const taperLen = h * 0.32;
    const halfW = 2.2 + dip.coats * 1.45;

    // Dipping hook bar
    ctx.strokeStyle = '#c9a66b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 48, ty - 12);
    ctx.lineTo(w / 2 + 48, ty - 12);
    ctx.moveTo(w / 2, ty - 12);
    ctx.lineTo(w / 2, ty);
    ctx.stroke();

    // Braided linen wick + beeswax layers
    ctx.strokeStyle = '#e7ddc4';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(w / 2, ty);
    ctx.lineTo(w / 2, ty + taperLen + 10);
    ctx.stroke();

    if (dip.coats > 0) {
      const tGrad = ctx.createLinearGradient(w / 2 - halfW, 0, w / 2 + halfW, 0);
      tGrad.addColorStop(0, '#b57b24');
      tGrad.addColorStop(0.35, '#fae196');
      tGrad.addColorStop(1, '#8c5a18');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.moveTo(w / 2 - halfW * 0.72, ty + 14);
      ctx.lineTo(w / 2 + halfW * 0.72, ty + 14);
      ctx.lineTo(w / 2 + halfW, ty + taperLen);
      ctx.quadraticCurveTo(w / 2, ty + taperLen + 10, w / 2 - halfW, ty + taperLen);
      ctx.closePath();
      ctx.fill();
    }

    // Occasional wax drips if lifted too hastily
    dip.drips.forEach(dr => {
      ctx.fillStyle = `rgba(247,212,118,${dr.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y, 2.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Progress dots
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

    if (dip.dipping) {
      dip.y = Math.min(1, dip.y + dt * 2.8);
      if (dip.y >= 0.95) dip.holdMs += dt * 1000;
    } else {
      dip.y = Math.max(0, dip.y - dt * 2.6);
      if (dip.y <= 0.1) dip.coolMs += dt * 1000;
    }

    for (let i = dip.drips.length - 1; i >= 0; i--) {
      dip.drips[i].y += 120 * dt;
      dip.drips[i].alpha -= 0.9 * dt;
      if (dip.drips[i].alpha <= 0) dip.drips.splice(i, 1);
    }

    drawDip();
    if (dip.dipping || dip.y > 0.01 || dip.drips.length > 0) {
      dipRaf = window.requestAnimationFrame(stepDip);
    }
  }

  function startDipHold() {
    if (dip.coats >= dip.maxCoats) {
      dip.coats = 0;
      if (dipStatus) dipStatus.textContent = 'New linen wick hung — hold to dip into warm beeswax.';
    }
    dip.dipping = true;
    dip.holdMs = 0;
    dipLastT = performance.now();
    if (!dipRaf) dipRaf = window.requestAnimationFrame(stepDip);
  }

  function endDipHold() {
    if (!dip.dipping) return;
    dip.dipping = false;
    if (dip.holdMs >= 320 && dip.coats < dip.maxCoats) {
      const patient = dip.coolMs >= 450 || dip.coats === 0;
      dip.coats += 1;
      dip.coolMs = 0;
      if (!patient) {
        const rect = dipCanvas ? dipCanvas.getBoundingClientRect() : { width: 400, height: 300 };
        dip.drips.push({ x: (rect.width || 400) / 2 + (Math.random() - 0.5) * 10, y: (rect.height || 300) * 0.44, alpha: 0.95 });
        if (dipStatus) dipStatus.textContent = `Layer ${dip.coats}/${dip.maxCoats} — a warm drip fell; pause briefly to cool between dips.`;
      } else if (dip.coats === dip.maxCoats) {
        state.tapersDipped += 1;
        saveApiaryState(state);
        syncAmbientCopy();
        if (isChimesEnabled()) {
          playChime(523.25, 0.7, 0.022);
          setTimeout(() => playChime(659.25, 0.9, 0.02), 140);
        }
        if (dipStatus) dipStatus.textContent = `Altar taper complete (${state.tapersDipped} dipped). Hold to begin another wick.`;
        showToast('Beeswax altar taper completed');
      } else {
        if (isChimesEnabled()) playChime(392 + dip.coats * 36, 0.4, 0.018);
        if (dipStatus) dipStatus.textContent = `Layer ${dip.coats}/${dip.maxCoats} — rest a moment to cool, then dip again.`;
      }
    } else if (dip.coats < dip.maxCoats) {
      if (dipStatus) dipStatus.textContent = 'Hold a little longer in the molten beeswax to coat the wick.';
    }
    if (!dipRaf) dipRaf = window.requestAnimationFrame(stepDip);
  }

  if (dipCanvas) {
    dipCanvas.addEventListener('pointerdown', (e) => { e.preventDefault(); startDipHold(); });
    window.addEventListener('pointerup', endDipHold);
    window.addEventListener('pointercancel', endDipHold);
  }
  if (dipResetBtn) {
    dipResetBtn.addEventListener('click', () => {
      dip.coats = 0; dip.y = 0; dip.dipping = false; dip.drips.length = 0;
      if (dipStatus) dipStatus.textContent = 'Hold the canvas to dip the linen wick; lift and pause to cool.';
      drawDip();
    });
  }

  /* ======== MINIGAME 2: HONEYCOMB CAPPING (19-CELL HEX) ======== */
  const combCanvas = document.getElementById('apiaryCombCanvas');
  const combStatus = document.getElementById('apiaryCombStatus');
  const combModeBtn = document.getElementById('apiaryCombModeBtn');
  const combNextBtn = document.getElementById('apiaryCombNextBtn');
  const combClearBtn = document.getElementById('apiaryCombClearBtn');
  const combSet = new Set(state.combCells);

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

  function drawComb() {
    if (!combCanvas) return;
    const { ctx, w, h } = setupCanvas(combCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const rad = Math.min(w, h) * 0.106;
    const pattern = HONEYCOMB_PATTERNS[state.combPatternIdx] || HONEYCOMB_PATTERNS[0];
    const targetSet = new Set(pattern.cells);

    HEX_CELLS.forEach(cell => {
      const { x, y } = hexCenter(cell.q, cell.r, w, h, rad);
      const capped = combSet.has(cell.idx);
      const isTarget = !state.combFreeform && targetSet.has(cell.idx);

      drawHex(ctx, x, y, rad - 2);
      if (capped) {
        const g = ctx.createRadialGradient(x - rad * 0.2, y - rad * 0.2, 2, x, y, rad);
        g.addColorStop(0, '#fae59e');
        g.addColorStop(0.65, '#d49a34');
        g.addColorStop(1, '#8c5a14');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#fff0b8';
        ctx.lineWidth = 1.6;
      } else {
        ctx.fillStyle = isTarget ? 'rgba(224, 168, 38, 0.18)' : 'rgba(34, 24, 18, 0.82)';
        ctx.strokeStyle = isTarget ? 'rgba(247, 214, 130, 0.72)' : 'rgba(182, 134, 58, 0.36)';
        ctx.lineWidth = isTarget ? 2.1 : 1.3;
      }
      ctx.fill();
      ctx.stroke();

      if (isTarget && !capped) {
        ctx.fillStyle = 'rgba(247,214,130,0.65)';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    if (combModeBtn) {
      combModeBtn.textContent = state.combFreeform ? 'Mode: Freeform Zen' : `Pattern: ${pattern.name}`;
    }
  }

  function handleCombTap(clientX, clientY) {
    if (!combCanvas) return;
    const rect = combCanvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const rad = Math.min(rect.width, rect.height) * 0.106;
    let best = null;
    let bestD = rad * 0.96;
    HEX_CELLS.forEach(cell => {
      const { x, y } = hexCenter(cell.q, cell.r, rect.width, rect.height, rad);
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestD = d; best = cell; }
    });
    if (!best) return;
    if (combSet.has(best.idx)) combSet.delete(best.idx);
    else combSet.add(best.idx);

    state.combCells = [...combSet];
    if (isChimesEnabled()) playChime(combSet.has(best.idx) ? 440 + best.idx * 18 : 310, 0.32, 0.014);

    if (!state.combFreeform) {
      const pattern = HONEYCOMB_PATTERNS[state.combPatternIdx] || HONEYCOMB_PATTERNS[0];
      const match = pattern.cells.length === combSet.size && pattern.cells.every(idx => combSet.has(idx));
      if (match) {
        state.combCompletions += 1;
        if (combStatus) combStatus.textContent = `${pattern.name} sealed cleanly! (${state.combCompletions} completed)`;
        showToast(`Honeycomb sealed: ${pattern.name}`);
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
      handleCombTap(e.clientX, e.clientY);
    });
  }
  if (combModeBtn) {
    combModeBtn.addEventListener('click', () => {
      state.combFreeform = !state.combFreeform;
      saveApiaryState(state);
      drawComb();
      if (combStatus) {
        const pat = HONEYCOMB_PATTERNS[state.combPatternIdx];
        combStatus.textContent = state.combFreeform ? 'Freeform Zen — tap any hex cell to cap or uncap.' : `${pat.name} — ${pat.note}`;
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
      if (combStatus) combStatus.textContent = `${pat.name} — ${pat.note}`;
    });
  }
  if (combClearBtn) {
    combClearBtn.addEventListener('click', () => {
      combSet.clear();
      state.combCells = [];
      saveApiaryState(state);
      drawComb();
      if (combStatus) combStatus.textContent = 'Honeycomb cleared — tap hex cells to seal.';
    });
  }

  /* ======== MINIGAME 3: THE WAGGLE DANCE ======== */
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
    beeAngle: 0,
    beeProgress: 0,
    showTimer: null
  };

  if (waggleBloomBtnsWrap) {
    waggleBloomBtnsWrap.innerHTML = WAGGLE_BLOOMS.map(bl => (
      `<button type="button" class="apiary-bloom-btn" data-bloom-id="${bl.id}"><span class="apiary-bloom-dot" style="background:${bl.color};"></span>${bl.name}</button>`
    )).join('');
    waggleBloomBtnsWrap.querySelectorAll('[data-bloom-id]').forEach(btn => {
      btn.addEventListener('click', () => handleBloomInput(btn.getAttribute('data-bloom-id')));
    });
  }

  function drawWaggle() {
    if (!waggleCanvas) return;
    const { ctx, w, h } = setupCanvas(waggleCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;

    // Subtle figure-eight dance path pointing toward active bloom
    if (waggle.activeBloom) {
      const bl = WAGGLE_BLOOMS.find(b => b.id === waggle.activeBloom);
      if (bl) {
        const tx = bl.x * w;
        const ty = bl.y * h;
        ctx.save();
        ctx.strokeStyle = 'rgba(247,214,130,0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Blooms around the meadow
    WAGGLE_BLOOMS.forEach(bl => {
      const bx = bl.x * w;
      const by = bl.y * h;
      const lit = waggle.activeBloom === bl.id;
      const r = lit ? 24 : 18;
      if (lit) {
        const glow = ctx.createRadialGradient(bx, by, 4, bx, by, 42);
        glow.addColorStop(0, 'rgba(255,228,140,0.58)');
        glow.addColorStop(1, 'rgba(255,228,140,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(bx, by, 42, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.fillStyle = bl.color;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(a) * r * 0.42, by + Math.sin(a) * r * 0.42, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = bl.center;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lit ? '#fff5d6' : 'rgba(244,234,213,0.82)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(bl.name, bx, by + r + 13);
    });

    // Center scout bee figure-eight pad
    ctx.fillStyle = 'rgba(224,168,38,0.12)';
    ctx.strokeStyle = 'rgba(224,168,38,0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(waggle.beeAngle);
    const ox = Math.sin(waggle.beeProgress * Math.PI * 2) * 14;
    const oy = Math.sin(waggle.beeProgress * Math.PI * 4) * 7;
    ctx.fillStyle = 'rgba(255,248,224,0.7)';
    ctx.beginPath();
    ctx.ellipse(ox - 2, oy - 4, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(ox - 2, oy + 4, 5, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b642';
    ctx.beginPath();
    ctx.ellipse(ox, oy, 7.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a120a';
    ctx.fillRect(ox - 1.5, oy - 4.4, 2.5, 8.8);
    ctx.restore();
  }

  function showWaggleStep(idx) {
    if (idx >= waggle.seq.length) {
      waggle.showing = false;
      waggle.activeBloom = null;
      waggle.inputIdx = 0;
      drawWaggle();
      if (waggleStatus) waggleStatus.textContent = `Round ${waggle.round}: tap the ${waggle.seq.length} blooms in the order danced.`;
      return;
    }
    const id = waggle.seq[idx];
    const bl = WAGGLE_BLOOMS.find(b => b.id === id);
    waggle.activeBloom = id;
    waggle.beeAngle = bl ? Math.atan2(bl.y - 0.5, bl.x - 0.5) : 0;
    waggle.beeProgress = (idx % 2) * 0.5 + 0.25;
    if (isChimesEnabled()) playChime(392 + WAGGLE_BLOOMS.indexOf(bl) * 65, 0.45, 0.018);
    drawWaggle();
    waggle.showTimer = setTimeout(() => {
      waggle.activeBloom = null;
      drawWaggle();
      waggle.showTimer = setTimeout(() => showWaggleStep(idx + 1), 240);
    }, 680);
  }

  function startWaggleRound() {
    clearTimeout(waggle.showTimer);
    waggle.playing = true;
    waggle.showing = true;
    waggle.round += 1;
    const pick = WAGGLE_BLOOMS[Math.floor(Math.random() * WAGGLE_BLOOMS.length)];
    waggle.seq.push(pick.id);
    if (waggleStatus) waggleStatus.textContent = `Round ${waggle.round}: watch the scout bee’s dance…`;
    showWaggleStep(0);
  }

  function handleBloomInput(bloomId) {
    if (!waggle.playing || waggle.showing) return;
    waggle.activeBloom = bloomId;
    const bl = WAGGLE_BLOOMS.find(b => b.id === bloomId);
    if (isChimesEnabled() && bl) playChime(392 + WAGGLE_BLOOMS.indexOf(bl) * 65, 0.35, 0.016);
    drawWaggle();
    setTimeout(() => { if (!waggle.showing) { waggle.activeBloom = null; drawWaggle(); } }, 240);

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
    }
  }

  if (waggleCanvas) {
    waggleCanvas.addEventListener('pointerdown', (e) => {
      if (!waggle.playing || waggle.showing) return;
      const rect = waggleCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      for (const bl of WAGGLE_BLOOMS) {
        if (Math.hypot(mx - bl.x * rect.width, my - bl.y * rect.height) <= 34) {
          handleBloomInput(bl.id);
          return;
        }
      }
    });
  }
  if (waggleStartBtn) {
    waggleStartBtn.addEventListener('click', () => {
      waggle.seq = [];
      waggle.round = 0;
      startWaggleRound();
    });
  }

  /* ======== MINIGAME 4: TENDING THE SKEPS (SMOKER BREATHING) ======== */
  const smokeCanvas = document.getElementById('apiarySmokeCanvas');
  const smokeStatus = document.getElementById('apiarySmokeStatus');
  const smokeStartBtn = document.getElementById('apiarySmokeStartBtn');
  const smoker = { running: false, puff: 0, totalPuffs: 4, phase: 'idle', elapsed: 0, rings: [] };
  let smokeRaf = null;
  let smokeLastT = performance.now();

  function drawSmoke() {
    if (!smokeCanvas) return;
    const { ctx, w, h } = setupCanvas(smokeCanvas);
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.56;
    const prog = smoker.phase === 'inhale'
      ? Math.min(1, smoker.elapsed / 3.5)
      : (smoker.phase === 'exhale' ? Math.max(0, 1 - smoker.elapsed / 4.5) : 0.25);

    // Expanding breathing ring
    const ringR = 26 + prog * 54;
    ctx.strokeStyle = smoker.phase === 'exhale' ? 'rgba(220,232,226,0.58)' : 'rgba(247,214,130,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy - 16, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Expanding translucent smoke puffs
    smoker.rings.forEach(rn => {
      ctx.strokeStyle = `rgba(232,228,218,${rn.alpha.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(rn.x, rn.y, rn.r, rn.r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Clay smoker body
    ctx.fillStyle = '#5c4b3c';
    ctx.strokeStyle = '#c9a66b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 22, h * 0.66, 44, 52, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 18, h * 0.66);
    ctx.lineTo(cx - 6, h * 0.54);
    ctx.lineTo(cx + 6, h * 0.54);
    ctx.lineTo(cx + 18, h * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f3e6c8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = smoker.phase === 'inhale' ? 'Breathe in gently…' : (smoker.phase === 'exhale' ? 'Exhale · puff cool smoke…' : 'Ready to tend the skeps');
    ctx.fillText(label, cx, 26);
  }

  function stepSmoke(nowMs) {
    smokeRaf = null;
    if (!panel.classList.contains('active') || activeGame !== 'smoke') return;
    const dt = Math.min(0.06, Math.max(0.001, (nowMs - smokeLastT) / 1000));
    smokeLastT = nowMs;

    for (let i = smoker.rings.length - 1; i >= 0; i--) {
      const rn = smoker.rings[i];
      rn.y -= 36 * dt;
      rn.r += 24 * dt;
      rn.alpha -= 0.24 * dt;
      if (rn.alpha <= 0) smoker.rings.splice(i, 1);
    }

    if (smoker.running) {
      smoker.elapsed += dt;
      if (smoker.phase === 'inhale' && smoker.elapsed >= 3.5) {
        smoker.phase = 'exhale';
        smoker.elapsed = 0;
        smoker.puff += 1;
        playSoftBellows();
        const rect = smokeCanvas.getBoundingClientRect();
        smoker.rings.push({ x: (rect.width || 400) / 2, y: (rect.height || 300) * 0.52, r: 10, alpha: 0.72 });
        if (smokeStatus) smokeStatus.textContent = `Puff ${smoker.puff} of ${smoker.totalPuffs} — exhale slowly as the skeps calm.`;
      } else if (smoker.phase === 'exhale' && smoker.elapsed >= 4.5) {
        if (smoker.puff >= smoker.totalPuffs) {
          smoker.running = false;
          smoker.phase = 'idle';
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
        }
      }
    }

    drawSmoke();
    if (smoker.running || smoker.rings.length > 0) {
      smokeRaf = window.requestAnimationFrame(stepSmoke);
    }
  }

  if (smokeStartBtn) {
    smokeStartBtn.addEventListener('click', () => {
      smoker.running = true;
      smoker.puff = 0;
      smoker.phase = 'inhale';
      smoker.elapsed = 0;
      smokeLastT = performance.now();
      smokeStartBtn.textContent = 'Tending…';
      if (smokeStatus) smokeStatus.textContent = 'Inhale slowly — preparing the clay smoker.';
      if (!smokeRaf) smokeRaf = window.requestAnimationFrame(stepSmoke);
    });
  }

  function redrawActiveGame() {
    if (activeGame === 'dip') drawDip();
    else if (activeGame === 'comb') drawComb();
    else if (activeGame === 'waggle') drawWaggle();
    else if (activeGame === 'smoke') drawSmoke();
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

  // ---------------- TAB & VISUAL MODE HOOKS ----------------
  onEnter.apiary = () => {
    syncAmbientCopy();
    renderClassicSvg();
    if (isIlluminated()) syncAllCoastalScenes();
    drawScene(performance.now());
    ensureSceneLoop();
    redrawActiveGame();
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
    if (!document.hidden && panel.classList.contains('active')) ensureSceneLoop();
  });

  syncAmbientCopy();
  redrawActiveGame();
}
