import { onEnter } from '../core/nav.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { buildSkyMarkup, getSkyPhase, syncAllCoastalScenes } from '../core/coastal-scenes.js';
import { getLiturgicalInfo, getEightfoldLandmarks } from '../core/computus-math.js';
import { isChimesEnabled, playChime } from '../core/audio.js';
import { appState } from '../core/state.js';
import { showToast } from '../core/unlocks.js';
import { getCanonicalHour } from '../data/grounds-data.js';
import { GARDEN_STATE_KEY, loadGardenRaw, saveGardenRaw, emitGardenEvent } from '../core/garden-events.js';

const FALLBACK_PLANT_COLOR = {
  madonna_lily: '#f8f5ec',
  mystical_rose: '#e2a6b8',
  marigold: '#e8a836',
  iris: '#8f6ac8',
  rosemary: '#7da0c8',
  lavender: '#a288d4',
  ladys_mantle: '#c4cf72',
  snowdrops: '#f2f5f2',
  sweet_violet: '#8258a8',
  lily_of_the_valley: '#eef2ea',
  forget_me_not: '#6cb4e8',
  hosta: '#c2d4d8',
  columbine: '#9c7cd0'
};

function readJsonSafe(key, fallback) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null');
    return raw !== null && typeof raw === 'object' ? raw : fallback;
  } catch (e) {
    return fallback;
  }
}

function playWaterPour() {
  if (!isChimesEnabled()) return;
  try {
    playChime(587.33, 0.45, 0.018);
    setTimeout(() => playChime(783.99, 0.52, 0.015), 90);
    setTimeout(() => playChime(1046.5, 0.65, 0.011), 190);
  } catch (e) {}
}

function playBloomChime() {
  if (!isChimesEnabled()) return;
  try {
    playChime(523.25, 0.7, 0.02);
    setTimeout(() => playChime(659.25, 0.8, 0.02), 120);
    setTimeout(() => playChime(783.99, 0.95, 0.018), 240);
  } catch (e) {}
}

function formatRemaining(ms) {
  if (ms <= 0) return 'Ready to water';
  const totalMin = Math.ceil(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `Rests ${h}h ${m}m (or grace refresh)` : `Rests ${m}m (or grace refresh)`;
}

function normalizeState(raw, data) {
  const defaultStatue = (data.statues.find(s => s.defaultUnlocked) || data.statues[0]).id;
  const defaultPlants = data.plants.filter(p => p.defaultUnlocked).map(p => p.id);
  const beds = {};
  data.slots.planters.forEach(slot => {
    const existing = raw.beds && raw.beds[slot.id];
    beds[slot.id] = (existing && typeof existing === 'object' && typeof existing.plantId === 'string')
      ? {
          plantId: existing.plantId,
          stage: Math.max(0, Math.min(3, Number(existing.stage) || 0)),
          plantedAt: Number(existing.plantedAt) || Date.now(),
          readyAt: Number(existing.readyAt) || 0,
          waterings: Number(existing.waterings) || 0
        }
      : null;
  });

  const unlockedStatues = new Set([defaultStatue, ...(Array.isArray(raw.unlockedStatues) ? raw.unlockedStatues : [])]);
  const unlockedPlants = new Set([...defaultPlants, ...(Array.isArray(raw.unlockedPlants) ? raw.unlockedPlants : [])]);
  const bloomedSpecies = new Set(Array.isArray(raw.bloomedSpecies) ? raw.bloomedSpecies : []);
  Object.values(beds).forEach(b => {
    if (b && b.plantId && b.stage >= 3) bloomedSpecies.add(b.plantId);
  });

  return {
    activeStatue: unlockedStatues.has(raw.activeStatue) ? raw.activeStatue : defaultStatue,
    beds,
    unlockedStatues: [...unlockedStatues],
    unlockedPlants: [...unlockedPlants],
    bloomedSpecies: [...bloomedSpecies],
    events: (raw.events && typeof raw.events === 'object') ? { ...raw.events } : {},
    libraryReads: (raw.libraryReads && typeof raw.libraryReads === 'object') ? { ...raw.libraryReads } : {},
    lastCanonicalHourId: typeof raw.lastCanonicalHourId === 'string' ? raw.lastCanonicalHourId : '',
    lastGraceRefresh: raw.lastGraceRefresh || null,
    totalWaterings: Number(raw.totalWaterings) || 0
  };
}

function evalRule(rule, st, ctx) {
  if (!rule) return false;
  if (rule.type === 'default') return true;
  if (rule.type === 'any' && Array.isArray(rule.rules)) {
    return rule.rules.some(r => evalRule(r, st, ctx));
  }
  const ev = rule.event || rule.type;
  const need = Number(rule.count) || 1;
  switch (ev) {
    case 'sky_dusk_or_night_visit':
      return ctx.phase === 'dusk' || ctx.phase === 'night' || (Number(st.events.sky_dusk_or_night_visit) || 0) >= 1;
    case 'labyrinth_walk_complete':
      return (Number(appState.walks) || 0) >= need || (Number(st.events.labyrinth_walk_complete) || 0) >= need;
    case 'windows_complete':
      return (Array.isArray(appState.windowsRestored) ? appState.windowsRestored.length : 0) >= need;
    case 'scriptorium_complete':
      return (Array.isArray(appState.platesIlluminated) ? appState.platesIlluminated.length : 0) >= need;
    case 'chapel_candle_lit':
      return (Number(appState.chapelSettings && appState.chapelSettings.totalKindled) || 0) >= need
        || (Array.isArray(appState.candles) && appState.candles.some(c => c.lit))
        || (Number(st.events.chapel_candle_lit) || 0) >= need;
    case 'apiary_taper_crafted':
      return (Number(ctx.apiary.tapersDipped) || 0) >= need;
    case 'apiary_activity': {
      const total = (Number(ctx.apiary.tapersDipped) || 0)
        + (Number(ctx.apiary.combCompletions) || 0)
        + (Number(ctx.apiary.waggleBestRound) || 0)
        + (Number(ctx.apiary.smokerSessions) || 0);
      return total >= need;
    }
    case 'courtyard_well':
      return (Number(ctx.courtyard.wellDraws) || 0) >= need;
    case 'courtyard_dovecote':
      return (Number(ctx.courtyard.doveReleases) || 0) >= need;
    case 'hearth_visit':
      return (Number(st.events.hearth_visit) || 0) >= need;
    case 'cloister_ambient_play':
      return (Number(st.events.cloister_ambient_play) || 0) >= need;
    case 'belfry_ring':
      return (Number(st.events.belfry_ring) || 0) >= need;
    case 'rosary_complete':
      return (Number(st.events.rosary_complete) || 0) >= need;
    case 'rosary_decades':
      return (Number(st.events.rosary_decade_complete) || 0) >= need;
    case 'library_read': {
      const cols = Array.isArray(rule.collection) ? rule.collection : [];
      let total = 0;
      cols.forEach(c => {
        total += Number(st.libraryReads[c]) || 0;
        if (c === 'scripture') {
          if (ctx.hasScriptureRead) total += 1;
          total += ctx.scriptureBookmarksCount;
        }
      });
      return total >= need;
    }
    case 'liturgical_season':
      if (rule.season === 'christmas') {
        return ctx.lit.key === 'christmas' || ctx.lit.key === 'advent' || ctx.lit.key === 'epiphany';
      }
      return ctx.lit.key === rule.season;
    case 'celtic_festival':
      if (rule.festival === 'imbolc') return ctx.nearImbolc;
      return false;
    case 'garden_blooms':
      return st.bloomedSpecies.length >= (Number(rule.distinctSpecies) || 1);
    case 'garden_species_bloom':
      return st.bloomedSpecies.includes(rule.species);
    default:
      return false;
  }
}

export function updateChronicleGardenStat() {
  const el = document.getElementById('statGarden');
  if (!el) return;
  const raw = loadGardenRaw();
  const ids = new Set(Array.isArray(raw.bloomedSpecies) ? raw.bloomedSpecies : []);
  if (raw.beds && typeof raw.beds === 'object') {
    Object.values(raw.beds).forEach(b => {
      if (b && b.plantId && Number(b.stage) >= 3) ids.add(b.plantId);
    });
  }
  el.textContent = String(ids.size);
}

function buildClassicGardenSvg(data, st, phase) {
  const skyGrad = {
    dawn: ['#363050', '#9f6a5c', '#e6b888'],
    day: ['#466c8c', '#7da0b8', '#c8d6dc'],
    dusk: ['#262344', '#6b475d', '#d98f5c'],
    night: ['#0c1222', '#17233b', '#22334d']
  }[phase] || ['#17233b', '#22334d', '#3a4a62'];

  const activeStatue = data.statues.find(s => s.id === st.activeStatue) || data.statues[0];
  const planterRects = data.slots.planters.map(slot => {
    const bed = st.beds[slot.id];
    const isStepBox = slot.zone === 'grotto_foot';
    const x = (slot.anchorX / 100) * 1280;
    const baseY = 720 - (slot.anchorBottom / 100) * 720;
    const boxW = (slot.widthPct / 100) * 1280;
    const boxH = isStepBox ? Math.round(boxW / 2.595) : 22;
    const y = isStepBox ? (baseY - Math.round(boxH * 0.68)) : baseY;
    const pw = isStepBox ? boxW : boxW * 0.68;
    let plantGraphic = '';
    if (bed) {
      const col = FALLBACK_PLANT_COLOR[bed.plantId] || '#f2e8d4';
      if (bed.stage === 0) {
        plantGraphic = `<ellipse cx="${x}" cy="${y - 2}" rx="10" ry="4" fill="#3a2a1c" stroke="#c99d42" stroke-width="1.2" />`;
      } else if (bed.stage === 1) {
        plantGraphic = `<path d="M${x} ${y} Q${x - 10} ${y - 24} ${x - 14} ${y - 32} M${x} ${y} Q${x + 10} ${y - 26} ${x + 14} ${y - 34}" stroke="#6ca05c" stroke-width="4" fill="none" stroke-linecap="round" />`;
      } else if (bed.stage === 2) {
        plantGraphic = `<path d="M${x} ${y} Q${x - 18} ${y - 36} ${x - 20} ${y - 54} M${x} ${y} L${x} ${y - 62} M${x} ${y} Q${x + 18} ${y - 36} ${x + 20} ${y - 54}" stroke="#5b914c" stroke-width="4.5" fill="none" stroke-linecap="round" /><circle cx="${x}" cy="${y - 62}" r="6" fill="${col}" opacity="0.7" />`;
      } else {
        plantGraphic = `
          <path d="M${x} ${y} L${x} ${y - 82} M${x} ${y} L${x - 22} ${y - 68} M${x} ${y} L${x + 22} ${y - 68}" stroke="#538a46" stroke-width="4" fill="none" stroke-linecap="round" />
          <circle cx="${x}" cy="${y - 84}" r="12" fill="${col}" stroke="#231c14" stroke-width="1.5" />
          <circle cx="${x - 22}" cy="${y - 70}" r="9" fill="${col}" stroke="#231c14" stroke-width="1.3" />
          <circle cx="${x + 22}" cy="${y - 70}" r="9" fill="${col}" stroke="#231c14" stroke-width="1.3" />
        `;
      }
    }
    if (isStepBox) {
      const bx = x - pw / 2;
      const by = baseY - boxH;
      const strapW = Math.max(8, pw * 0.14);
      const plantScaleMult = slot.id === 'foot_center' ? 1.256 : 1.231;
      const pScale = (pw / 80) * plantScaleMult;
      return `
        <g data-slot-id="${slot.id}">
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${pw.toFixed(1)}" height="${boxH.toFixed(1)}" rx="2" fill="#2c1d13" stroke="#18100a" stroke-width="1.6" />
          <rect x="${(bx + 3).toFixed(1)}" y="${(by + 3).toFixed(1)}" width="${(pw - 6).toFixed(1)}" height="${(boxH * 0.36).toFixed(1)}" fill="#261910" />
          <rect x="${bx.toFixed(1)}" y="${(by + boxH * 0.34).toFixed(1)}" width="${pw.toFixed(1)}" height="${(boxH * 0.66).toFixed(1)}" rx="1" fill="#6b5642" stroke="#2c2015" stroke-width="1.4" />
          <line x1="${bx.toFixed(1)}" y1="${(by + boxH * 0.66).toFixed(1)}" x2="${(bx + pw).toFixed(1)}" y2="${(by + boxH * 0.66).toFixed(1)}" stroke="#3d2f21" stroke-width="1.2" />
          <rect x="${bx.toFixed(1)}" y="${(by + boxH * 0.42).toFixed(1)}" width="${strapW.toFixed(1)}" height="5" fill="#2f2926" />
          <rect x="${(bx + pw - strapW).toFixed(1)}" y="${(by + boxH * 0.42).toFixed(1)}" width="${strapW.toFixed(1)}" height="5" fill="#2f2926" />
          <rect x="${bx.toFixed(1)}" y="${(by + boxH * 0.74).toFixed(1)}" width="${strapW.toFixed(1)}" height="5" fill="#2f2926" />
          <rect x="${(bx + pw - strapW).toFixed(1)}" y="${(by + boxH * 0.74).toFixed(1)}" width="${strapW.toFixed(1)}" height="5" fill="#2f2926" />
          <g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${pScale.toFixed(3)}) translate(${(-x).toFixed(1)}, ${(-y).toFixed(1)})">${plantGraphic}</g>
        </g>
      `;
    }
    return `
      <g>
        <rect x="${(x - pw / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" width="${pw.toFixed(1)}" height="22" rx="4" fill="#2d2219" stroke="#756e62" stroke-width="2" />
        ${plantGraphic}
      </g>
    `;
  }).join('');

  return `
    <svg class="garden-classic-svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="gdSkyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${skyGrad[0]}" />
          <stop offset="56%" stop-color="${skyGrad[1]}" />
          <stop offset="100%" stop-color="${skyGrad[2]}" />
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#gdSkyGrad)" />
      <!-- Coastal wall & flagstones -->
      <rect x="0" y="310" width="1280" height="310" fill="#4f4a43" stroke="#221e1a" stroke-width="3" />
      <rect x="0" y="300" width="1280" height="16" fill="#6d665c" stroke="#221e1a" stroke-width="2" />
      <rect x="0" y="612" width="1280" height="108" fill="#3a3532" />
      <!-- Grotto arch & pediment -->
      <polygon points="315,250 640,95 965,250 965,610 315,610" fill="#656056" stroke="#24201c" stroke-width="3" />
      <circle cx="640" cy="60" r="32" fill="none" stroke="#c99d42" stroke-width="5" />
      <path d="M640 16 V104 M596 60 H684" stroke="#857c6c" stroke-width="10" />
      <path d="M445 600 L445 360 A195 195 0 0 1 835 360 L835 600 Z" fill="#2c2724" stroke="#c99d42" stroke-width="3" />
      <!-- Stepped base -->
      <rect x="330" y="600" width="620" height="34" fill="#6c665a" stroke="#231f1b" stroke-width="2" />
      <rect x="295" y="634" width="690" height="36" fill="#5b554c" stroke="#231f1b" stroke-width="2" />
      <!-- Active statue silhouette & title -->
      <g>
        <circle cx="640" cy="340" r="38" fill="none" stroke="#c99d42" stroke-width="3" opacity="0.68" />
        <path d="M582 595 Q592 415 640 375 Q688 415 698 595 Z" fill="#aca496" stroke="#36302a" stroke-width="3" />
        <circle cx="640" cy="342" r="24" fill="#bcb3a4" stroke="#36302a" stroke-width="2.5" />
        <text x="640" y="566" text-anchor="middle" fill="#221c16" font-family="serif" font-size="18" font-weight="700">${activeStatue.name}</text>
      </g>
      <!-- Watering can left of steps -->
      <g transform="translate(244, 626)">
        <rect x="0" y="20" width="34" height="38" rx="4" fill="#7c7568" stroke="#221d18" stroke-width="2" />
        <line x1="0" y1="36" x2="-22" y2="18" stroke="#7c7568" stroke-width="6" stroke-linecap="round" />
        <path d="M34 24 Q50 32 34 50" fill="none" stroke="#7c7568" stroke-width="4" />
      </g>
      ${planterRects}
    </svg>
  `;
}

export function initGarden() {
  const panel = document.getElementById('tab-garden');
  if (!panel) return;

  const skyHost = document.getElementById('gardenIllumSky');
  const classicHost = document.getElementById('gardenClassicView');
  const statueImg = document.getElementById('gardenActiveStatueImg');
  const slotsLayer = document.getElementById('gardenSlotsLayer');
  const wateringHit = document.getElementById('gardenWateringHit');
  const fxCanvas = document.getElementById('gardenFxCanvas');

  const progressBadge = document.getElementById('gardenProgressBadge');
  const statusNote = document.getElementById('gardenStatusNote');
  const unlockBanner = document.getElementById('gardenUnlockBanner');
  const unlockBannerText = document.getElementById('gardenUnlockBannerText');
  const unlockDismissBtn = document.getElementById('gardenUnlockDismissBtn');
  const waterAllBtn = document.getElementById('gardenWaterAllBtn');

  const drawer = document.getElementById('gardenPlanterDrawer');
  const subtabBtns = panel.querySelectorAll('[data-garden-subtab]');
  const statuesGrid = document.getElementById('gardenStatuesGrid');
  const plantsGrid = document.getElementById('gardenPlantsGrid');

  if (skyHost && !skyHost.querySelector('.illum-sky-layer')) {
    skyHost.innerHTML = buildSkyMarkup('garden');
  }

  let data = null;
  let state = null;
  let selectedSlotId = null;
  let activeSubtab = 'statues';
  let rafId = null;
  let lastT = performance.now();
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const droplets = [];
  const petals = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 0.083) % 1,
    y: (i * 0.071) % 0.72,
    vx: 0.006 + (i % 3) * 0.003,
    vy: 0.012 + (i % 4) * 0.004,
    phase: i * 0.9,
    color: i % 2 === 0 ? '#fff5ec' : '#f4d4dc'
  }));
  const fireflies = Array.from({ length: 16 }, (_, i) => ({
    x: 0.06 + ((i * 61) % 88) / 100,
    y: 0.25 + ((i * 37) % 62) / 100,
    phase: i * 1.15
  }));
  const gBees = Array.from({ length: 5 }, (_, i) => ({
    x: 0.15 + i * 0.17,
    y: 0.56 + (i % 2) * 0.12,
    phase: i * 1.7
  }));

  function persist() {
    saveGardenRaw(state);
    updateChronicleGardenStat();
    try { window.dispatchEvent(new CustomEvent('abbey:garden-update', { detail: { eventName: 'garden_sync' } })); } catch (e) {}
  }

  function evaluateUnlocks(announce = true) {
    if (!data || !state) return;
    const now = new Date();
    const lit = getLiturgicalInfo(now);
    const phase = getSkyPhase(now);
    const imbolc = getEightfoldLandmarks(now.getFullYear()).find(x => x.id === 'imbolc');
    const nearImbolc = imbolc ? Math.abs((now - imbolc.dt) / 86400000) <= 4 : false;
    const apiary = readJsonSafe('abbey_apiary_state', {});
    const courtyard = readJsonSafe('abbey_courtyard_state', {});
    const scLast = readJsonSafe('abbey_scripture_last_read', null);
    const scBookmarks = readJsonSafe('abbey_scripture_bookmarks', []);
    const ctx = {
      phase,
      lit,
      nearImbolc,
      apiary,
      courtyard,
      hasScriptureRead: Boolean(scLast),
      scriptureBookmarksCount: Array.isArray(scBookmarks) ? scBookmarks.length : 0
    };

    const newlyUnlocked = [];
    data.statues.forEach(s => {
      if (!state.unlockedStatues.includes(s.id) && evalRule(s.unlockCondition, state, ctx)) {
        state.unlockedStatues.push(s.id);
        newlyUnlocked.push(`Statue: ${s.name}`);
      }
    });
    data.plants.forEach(p => {
      if (!state.unlockedPlants.includes(p.id) && evalRule(p.unlockCondition, state, ctx)) {
        state.unlockedPlants.push(p.id);
        newlyUnlocked.push(`Seed: ${p.name}`);
      }
    });

    if (newlyUnlocked.length > 0) {
      persist();
      if (announce && unlockBanner && unlockBannerText) {
        unlockBannerText.textContent = `New blessing unlocked — ${newlyUnlocked.join(' · ')}`;
        unlockBanner.classList.remove('hidden');
      }
    }
  }

  function checkCanonicalHourGrace() {
    if (!state) return;
    const curHour = getCanonicalHour(new Date()).id;
    if (state.lastCanonicalHourId && state.lastCanonicalHourId !== curHour) {
      state.lastCanonicalHourId = curHour;
      persist();
      const refreshed = emitGardenEvent('canonical_hour_change', { hour: curHour });
      if (refreshed) {
        state = normalizeState(loadGardenRaw(), data);
        showToast('A new Canonical Hour refreshed your garden beds');
      }
    } else if (!state.lastCanonicalHourId) {
      state.lastCanonicalHourId = curHour;
      persist();
    }
  }

  function spawnWaterDroplets(targetSlotId = null) {
    const targets = targetSlotId
      ? data.slots.planters.filter(s => s.id === targetSlotId)
      : data.slots.planters.filter(s => state.beds[s.id]);
    targets.forEach(slot => {
      for (let i = 0; i < 6; i++) {
        droplets.push({
          x: (slot.anchorX + (Math.random() - 0.5) * 4) / 100,
          y: (100 - slot.anchorBottom - 12 - Math.random() * 6) / 100,
          vy: 0.22 + Math.random() * 0.14,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.25
        });
      }
    });
    ensureLoop();
  }

  function waterSlot(slotId, silent = false) {
    const bed = state.beds[slotId];
    if (!bed || bed.stage >= 3) return false;
    if (Date.now() < bed.readyAt) return false;
    bed.stage = Math.min(3, bed.stage + 1);
    bed.waterings += 1;
    bed.readyAt = bed.stage < 3 ? Date.now() + (data.pacing.cooldownHours * 3600000) : 0;
    state.totalWaterings += 1;

    const plant = data.plants.find(p => p.id === bed.plantId);
    if (bed.stage === 3 && plant) {
      if (!state.bloomedSpecies.includes(plant.id)) {
        state.bloomedSpecies.push(plant.id);
      }
      if (!silent) {
        playBloomChime();
        showToast(`${plant.name} reached Full Bloom!`);
      }
    } else if (!silent) {
      playWaterPour();
    }
    spawnWaterDroplets(slotId);
    persist();
    evaluateUnlocks(true);
    return true;
  }

  function waterAllReady() {
    let watered = 0;
    let bloomed = 0;
    data.slots.planters.forEach(slot => {
      const bed = state.beds[slot.id];
      if (bed && bed.stage < 3 && Date.now() >= bed.readyAt) {
        const before = bed.stage;
        if (waterSlot(slot.id, true)) {
          watered += 1;
          if (before < 3 && state.beds[slot.id].stage === 3) bloomed += 1;
        }
      }
    });
    if (watered > 0) {
      if (bloomed > 0) playBloomChime(); else playWaterPour();
      showToast(bloomed > 0 ? `Watered ${watered} bed(s) — ${bloomed} bloomed!` : `Watered ${watered} bed(s)`);
    } else {
      showToast('No beds are ready for watering right now');
    }
    render();
  }

  function renderScene() {
    if (!data || !state) return;
    const activeStatue = data.statues.find(s => s.id === state.activeStatue) || data.statues[0];
    const fsTitleEl = document.getElementById('gardenFsTitle');
    if (fsTitleEl && activeStatue) fsTitleEl.textContent = activeStatue.name;
    if (statueImg) {
      statueImg.src = `./${activeStatue.asset}`;
      statueImg.alt = activeStatue.name;
      statueImg.style.left = `${data.slots.statue.anchorX}%`;
      statueImg.style.bottom = `${data.slots.statue.anchorBottom}%`;
      statueImg.style.maxHeight = `${data.slots.statue.maxHeightPct}%`;
      statueImg.style.zIndex = String(data.slots.statue.zIndex);
      statueImg.className = `garden-illum-statue layout-${activeStatue.layoutClass || 'standing'}`;
    }

    if (wateringHit) {
      const wc = data.slots.wateringCanHotspot;
      wateringHit.style.left = `${wc.anchorX}%`;
      wateringHit.style.bottom = `${wc.anchorBottom}%`;
      wateringHit.style.width = `${wc.widthPct}%`;
      wateringHit.style.height = `${wc.heightPct}%`;
    }

    if (slotsLayer) {
      slotsLayer.innerHTML = data.slots.planters.map(slot => {
        const bed = state.beds[slot.id];
        const isStepBox = slot.zone === 'grotto_foot';
        const isReady = bed && bed.stage < 3 && Date.now() >= bed.readyAt;
        let plantHtml = '';
        if (bed) {
          if (bed.stage === 0) {
            plantHtml += `<span class="garden-seed-dot" aria-hidden="true"></span>`;
          } else if (bed.stage === 1) {
            plantHtml += `<img class="garden-planter-sprite" src="./assets/illuminated/garden/plant_stage_sprout.webp" alt="" decoding="async" />`;
          } else if (bed.stage === 2) {
            plantHtml += `<img class="garden-planter-sprite" src="./assets/illuminated/garden/plant_stage_budding.webp" alt="" decoding="async" />`;
          } else {
            const p = data.plants.find(x => x.id === bed.plantId);
            if (p) plantHtml += `<img class="garden-planter-sprite" src="./${p.asset}" alt="${p.name}" decoding="async" />`;
          }
        }
        let inner = '';
        if (isStepBox) {
          const isEarly = bed && (bed.stage === 1 || bed.stage === 2);
          inner = `
            <span class="garden-contact-shadow" aria-hidden="true"></span>
            <div class="garden-step-planter-box" aria-hidden="true">
              <img class="garden-step-planter-img" src="./assets/illuminated/garden/garden_wood_planter.webp" alt="" decoding="async" />
              ${bed ? `<div class="garden-step-plant-wrap${isEarly ? ' is-early' : ''}">${plantHtml}</div>` : ''}
            </div>
            ${isReady ? `<span class="garden-ready-pip" aria-hidden="true" title="Ready to water"></span>` : ''}
          `;
        } else {
          inner = bed
            ? `<span class="garden-contact-shadow" aria-hidden="true"></span>${plantHtml}${isReady ? `<span class="garden-ready-pip" aria-hidden="true" title="Ready to water"></span>` : ''}`
            : '';
        }
        const label = bed
          ? `${slot.label}: ${(data.plants.find(x => x.id === bed.plantId) || {}).name || bed.plantId} (Stage ${bed.stage}/3)`
          : `${slot.label}: Empty planter — tap to plant`;
        // Single shared wrapper anchors planter box, soil-mounted plant, and selection outline together.
        // Box height% on the 16:9 stage = widthPct * ((1280/720) / (384/148)) ≈ widthPct * 0.6852.
        const isStepCenter = slot.id === 'foot_center';
        const boxHPct = slot.widthPct * ((1280 / 720) / (384 / 148));
        const bloomMult = isStepCenter ? 3.95 : 3.90;
        const slotHeightPct = isStepBox
          ? Number((boxHPct * (!bed || bed.stage === 0 ? 1.38 : bed.stage === 1 ? 2.25 : bed.stage === 2 ? 2.75 : bloomMult)).toFixed(2))
          : 28;
        return `
          <div class="garden-planter-slot${isStepBox ? ' is-step-box' : ''}${isStepCenter ? ' is-step-center' : ''}" style="left:${slot.anchorX}%; bottom:${slot.anchorBottom}%; width:${slot.widthPct}%; z-index:${slot.zIndex}; height:${slotHeightPct}%;">
            ${inner}
            <button type="button" class="garden-planter-hit${selectedSlotId === slot.id ? ' is-selected' : ''}" data-slot-id="${slot.id}" aria-label="${label}" title="${label}"></button>
          </div>
        `;
      }).join('');

      slotsLayer.querySelectorAll('.garden-planter-hit').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedSlotId = btn.getAttribute('data-slot-id');
          render();
        });
      });
    }

    if (classicHost) {
      classicHost.innerHTML = buildClassicGardenSvg(data, state, getSkyPhase());
    }
  }

  function renderDrawer() {
    if (!drawer || !data || !state) return;
    if (!selectedSlotId) {
      drawer.classList.add('hidden');
      drawer.innerHTML = '';
      return;
    }
    const slot = data.slots.planters.find(s => s.id === selectedSlotId);
    if (!slot) { drawer.classList.add('hidden'); return; }
    drawer.classList.remove('hidden');

    const bed = state.beds[slot.id];
    const seedButtons = state.unlockedPlants.map(pid => {
      const p = data.plants.find(x => x.id === pid);
      if (!p) return '';
      return `<button type="button" class="pill-btn" data-plant-seed="${p.id}">✿ ${p.name}</button>`;
    }).join('');

    if (!bed) {
      drawer.innerHTML = `
        <div class="flex-between">
          <div>
            <div class="grounds-card-eyebrow">${slot.label} · Empty Bed</div>
            <h3 class="garden-item-title">Plant from Your Seed Satchel</h3>
          </div>
          <button type="button" class="pill-btn" data-close-drawer>✕</button>
        </div>
        <div class="garden-seed-picker">${seedButtons}</div>
      `;
    } else {
      const p = data.plants.find(x => x.id === bed.plantId);
      const stg = data.growthStages[bed.stage] || data.growthStages[0];
      const rem = bed.readyAt - Date.now();
      const canWater = bed.stage < 3 && rem <= 0;
      drawer.innerHTML = `
        <div class="flex-between">
          <div>
            <div class="grounds-card-eyebrow">${slot.label} · ${stg.label} (${bed.stage}/3)</div>
            <h3 class="garden-item-title">${p ? p.name : bed.plantId} <span style="font-weight:400; font-size:0.82rem; color:var(--muted);">— ${p ? p.folkName : ''}</span></h3>
          </div>
          <button type="button" class="pill-btn" data-close-drawer>✕</button>
        </div>
        <p class="garden-item-lore">${p ? p.lore : ''}</p>
        ${p ? `<p class="garden-item-prayer">“${p.prayer}” — ${p.scriptureRef}</p>` : ''}
        ${p ? `<div class="garden-forage-note">🐝 Apiary forage: ${p.apiaryForageBonus}</div>` : ''}
        <div class="garden-item-actions">
          ${bed.stage < 3
            ? `<button type="button" class="calm-btn${canWater ? ' active' : ''}" data-water-slot="${slot.id}" ${canWater ? '' : 'disabled'}>${canWater ? '💧 Water Bed' : formatRemaining(rem)}</button>`
            : `<span class="badge">Full Bloom · Never Withers</span>`
          }
          <button type="button" class="pill-btn" data-clear-slot="${slot.id}">Clear Bed</button>
        </div>
      `;
    }

    drawer.querySelectorAll('[data-close-drawer]').forEach(b => b.addEventListener('click', () => {
      selectedSlotId = null; render();
    }));
    drawer.querySelectorAll('[data-plant-seed]').forEach(b => b.addEventListener('click', () => {
      const pid = b.getAttribute('data-plant-seed');
      state.beds[slot.id] = { plantId: pid, stage: 0, plantedAt: Date.now(), readyAt: 0, waterings: 0 };
      persist();
      if (isChimesEnabled()) playChime(440, 0.35, 0.015);
      showToast(`Planted ${(data.plants.find(x => x.id === pid) || {}).name || pid} in ${slot.label}`);
      render();
    }));
    drawer.querySelectorAll('[data-water-slot]').forEach(b => b.addEventListener('click', () => {
      waterSlot(b.getAttribute('data-water-slot'), false);
      render();
    }));
    drawer.querySelectorAll('[data-clear-slot]').forEach(b => b.addEventListener('click', () => {
      state.beds[slot.id] = null;
      persist();
      render();
    }));
  }

  function renderCollections() {
    if (!data || !state) return;
    if (progressBadge) {
      progressBadge.textContent = `${state.bloomedSpecies.length}/${data.plants.length} blooms · ${state.unlockedStatues.length}/${data.statues.length} statues`;
    }
    const readyCount = data.slots.planters.filter(s => {
      const b = state.beds[s.id];
      return b && b.stage < 3 && Date.now() >= b.readyAt;
    }).length;
    const waterLabel = readyCount > 0 ? `💧 Water All Ready (${readyCount})` : '💧 Water All Ready';
    if (waterAllBtn) waterAllBtn.textContent = waterLabel;
    const fsWaterBtnEl = document.getElementById('gardenFsWaterBtn');
    if (fsWaterBtnEl) fsWaterBtnEl.textContent = waterLabel;
    if (statusNote) {
      const planted = Object.values(state.beds).filter(Boolean).length;
      statusNote.textContent = planted === 0
        ? 'Tap any empty stone planter to sow a seed.'
        : `${planted}/9 beds planted · Never withers · Grace refreshes rest timers.`;
    }

    subtabBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-garden-subtab') === activeSubtab));
    if (statuesGrid) statuesGrid.classList.toggle('hidden', activeSubtab !== 'statues');
    if (plantsGrid) plantsGrid.classList.toggle('hidden', activeSubtab !== 'plants');

    if (statuesGrid) {
      statuesGrid.innerHTML = data.statues.map(s => {
        const unlocked = state.unlockedStatues.includes(s.id);
        const active = state.activeStatue === s.id;
        return `
          <div class="garden-item-card${active ? ' is-active' : ''}${unlocked ? '' : ' is-locked'}">
            <div class="garden-item-head">
              <div>
                <h4 class="garden-item-title">${s.name}</h4>
                <div class="garden-item-sub">${s.subtitle} · ${s.feastDay}</div>
              </div>
              <img class="garden-item-thumb" src="./${s.asset}" alt="" decoding="async" loading="lazy" />
            </div>
            ${unlocked
              ? `<p class="garden-item-lore">${s.lore}</p>
                 <p class="garden-item-prayer">“${s.prayer}” — ${s.scriptureRef}</p>
                 <div class="garden-item-actions">
                   <button type="button" class="calm-btn${active ? ' active' : ''}" data-select-statue="${s.id}">${active ? 'In Grotto' : 'Place in Grotto'}</button>
                 </div>`
              : `<div class="garden-item-sub">Locked · ${s.unlockHint}</div>`
            }
          </div>
        `;
      }).join('');
      statuesGrid.querySelectorAll('[data-select-statue]').forEach(b => b.addEventListener('click', () => {
        const id = b.getAttribute('data-select-statue');
        if (!state.unlockedStatues.includes(id)) return;
        state.activeStatue = id;
        persist();
        if (isChimesEnabled()) playChime(523.25, 0.5, 0.016);
        render();
      }));
    }

    if (plantsGrid) {
      plantsGrid.innerHTML = data.plants.map(p => {
        const unlocked = state.unlockedPlants.includes(p.id);
        const bloomed = state.bloomedSpecies.includes(p.id);
        return `
          <div class="garden-item-card${bloomed ? ' is-active' : ''}${unlocked ? '' : ' is-locked'}">
            <div class="garden-item-head">
              <div>
                <h4 class="garden-item-title">${p.name} ${bloomed ? '<span class="badge" style="font-size:0.65rem;">Bloomed</span>' : ''}</h4>
                <div class="garden-item-sub">${p.folkName} · ${p.botanicalName}</div>
              </div>
              <img class="garden-item-thumb" src="./${p.asset}" alt="" decoding="async" loading="lazy" />
            </div>
            ${unlocked
              ? `<p class="garden-item-lore">${p.lore}</p>
                 <p class="garden-item-prayer">“${p.prayer}” — ${p.scriptureRef}</p>
                 <div class="garden-forage-note">🐝 ${p.apiaryForageBonus}</div>
                 <div class="garden-item-actions">
                   <button type="button" class="pill-btn" data-quick-plant="${p.id}">Plant in Open Bed</button>
                 </div>`
              : `<div class="garden-item-sub">Locked · ${p.unlockHint}</div>`
            }
          </div>
        `;
      }).join('');
      plantsGrid.querySelectorAll('[data-quick-plant]').forEach(b => b.addEventListener('click', () => {
        const pid = b.getAttribute('data-quick-plant');
        const openSlot = data.slots.planters.find(s => !state.beds[s.id]);
        if (!openSlot) {
          showToast('All 9 beds are planted — tap a bed to clear one');
          return;
        }
        state.beds[openSlot.id] = { plantId: pid, stage: 0, plantedAt: Date.now(), readyAt: 0, waterings: 0 };
        selectedSlotId = openSlot.id;
        persist();
        showToast(`Planted ${(data.plants.find(x => x.id === pid) || {}).name || pid} in ${openSlot.label}`);
        render();
      }));
    }
  }

  function render() {
    if (!data || !state) return;
    renderScene();
    renderDrawer();
    renderCollections();
  }

  function drawFx(nowMs) {
    if (!fxCanvas) return;
    const rect = fxCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
      fxCanvas.width = Math.round(w * dpr);
      fxCanvas.height = Math.round(h * dpr);
    }
    const ctx = fxCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const dt = Math.min(0.06, Math.max(0.001, (nowMs - lastT) / 1000));
    lastT = nowMs;
    const tSec = nowMs / 1000;
    const phase = getSkyPhase();

    if (phase === 'night') {
      fireflies.forEach(f => {
        const pulse = reducedMotion ? 0.65 : (0.18 + 0.82 * Math.pow(Math.max(0, Math.sin(tSec * 1.6 + f.phase)), 2));
        const gx = f.x * w + (reducedMotion ? 0 : Math.sin(tSec * 0.7 + f.phase) * 10);
        const gy = f.y * h + (reducedMotion ? 0 : Math.cos(tSec * 0.9 + f.phase) * 6);
        const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, 9);
        grad.addColorStop(0, `rgba(255,232,140,${pulse.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255,210,90,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, 9, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      petals.forEach(p => {
        if (!reducedMotion) {
          p.x += (p.vx + Math.sin(tSec + p.phase) * 0.006) * dt;
          p.y += p.vy * dt;
          if (p.y > 0.95 || p.x > 1.04) {
            p.x = Math.random() * 0.9;
            p.y = -0.02;
          }
        }
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.ellipse(p.x * w, p.y * h, 2.8, 1.6, p.phase + tSec * 0.6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      if (state && state.bloomedSpecies.length > 0) {
        gBees.forEach(b => {
          const bx = (b.x + (reducedMotion ? 0 : Math.sin(tSec * 1.2 + b.phase) * 0.04)) * w;
          const by = (b.y + (reducedMotion ? 0 : Math.cos(tSec * 1.7 + b.phase) * 0.03)) * h;
          ctx.fillStyle = '#e8b642';
          ctx.beginPath();
          ctx.ellipse(bx, by, 2.5, 1.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1b130a';
          ctx.fillRect(bx - 0.5, by - 1.5, 1.1, 3);
        });
      }
    }

    for (let i = droplets.length - 1; i >= 0; i--) {
      const dr = droplets[i];
      dr.life += dt;
      dr.y += dr.vy * dt;
      if (dr.life >= dr.maxLife) { droplets.splice(i, 1); continue; }
      const alpha = 1 - dr.life / dr.maxLife;
      ctx.fillStyle = `rgba(168,224,252,${(alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(dr.x * w, dr.y * h, 2.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(nowMs) {
    rafId = null;
    if (!panel.classList.contains('active') || document.hidden) return;
    drawFx(nowMs);
    if (!reducedMotion || droplets.length > 0) {
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function ensureLoop() {
    if (rafId !== null) return;
    if (!panel.classList.contains('active') || document.hidden) return;
    lastT = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  if (wateringHit) wateringHit.addEventListener('click', waterAllReady);
  if (waterAllBtn) waterAllBtn.addEventListener('click', waterAllReady);

  // Full-Screen Contemplative Mode (Zoom 1x/1.75x/2.5x + Pan + Stillness)
  const workspace = document.getElementById('gardenWorkspace');
  const fsViewport = document.getElementById('gardenFsViewport');
  const fsStage = document.getElementById('gardenSceneStage');
  const fsOpenBtn = document.getElementById('gardenFullscreenBtn');
  const fsExitBtn = document.getElementById('gardenFsExitBtn');
  const fsZoomBtn = document.getElementById('gardenFsZoomBtn');
  const fsWaterBtn = document.getElementById('gardenFsWaterBtn');
  const fsStillBtn = document.getElementById('gardenFsStillBtn');
  const fsRestoreBtn = document.getElementById('gardenFsRestoreBtn');

  const ZOOM_LEVELS = [1, 1.75, 2.5];
  let zoomIdx = 0;
  let panX = 0;
  let panY = 0;
  let panning = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panOriginX = 0;
  let panOriginY = 0;

  function applyStageTransform() {
    if (!fsStage) return;
    const z = ZOOM_LEVELS[zoomIdx] || 1;
    if (z <= 1) {
      panX = 0;
      panY = 0;
    } else if (fsViewport) {
      const vw = fsViewport.clientWidth || fsStage.clientWidth || 1;
      const vh = fsViewport.clientHeight || fsStage.clientHeight || 1;
      const maxX = Math.max(0, (fsStage.clientWidth * z - vw) / 2 + vw * 0.12);
      const maxY = Math.max(0, (fsStage.clientHeight * z - vh) / 2 + vh * 0.12);
      panX = Math.max(-maxX, Math.min(maxX, panX));
      panY = Math.max(-maxY, Math.min(maxY, panY));
    }
    fsStage.style.transform = z <= 1 && panX === 0 && panY === 0
      ? ''
      : `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${z})`;
    if (workspace) workspace.classList.toggle('is-zoomed', z > 1);
    if (fsZoomBtn) fsZoomBtn.textContent = `Zoom: ${z}×`;
  }

  function setGardenStill(on) {
    if (!workspace) return;
    workspace.classList.toggle('is-still', on);
  }

  function setGardenFullscreen(on) {
    if (!workspace) return;
    workspace.classList.toggle('is-fullscreen', on);
    document.body.classList.toggle('abbey-fs-locked', on);
    if (fsOpenBtn) fsOpenBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!on) {
      zoomIdx = 0;
      panX = 0;
      panY = 0;
      setGardenStill(false);
    }
    applyStageTransform();
    if (on) {
      requestAnimationFrame(() => {
        drawFx(performance.now());
        ensureLoop();
      });
    }
  }

  if (fsOpenBtn) fsOpenBtn.addEventListener('click', () => setGardenFullscreen(true));
  if (fsExitBtn) fsExitBtn.addEventListener('click', () => setGardenFullscreen(false));
  if (fsWaterBtn) fsWaterBtn.addEventListener('click', waterAllReady);
  if (fsStillBtn) fsStillBtn.addEventListener('click', () => setGardenStill(true));
  if (fsRestoreBtn) fsRestoreBtn.addEventListener('click', () => setGardenStill(false));
  if (fsZoomBtn) {
    fsZoomBtn.addEventListener('click', () => {
      zoomIdx = (zoomIdx + 1) % ZOOM_LEVELS.length;
      applyStageTransform();
    });
  }

  if (fsViewport && fsStage) {
    fsViewport.addEventListener('pointerdown', (e) => {
      if (!workspace || !workspace.classList.contains('is-fullscreen')) return;
      if (ZOOM_LEVELS[zoomIdx] <= 1) return;
      if (e.target && e.target.closest('button')) return;
      panning = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      panOriginX = panX;
      panOriginY = panY;
      fsStage.classList.add('is-panning');
      try { fsViewport.setPointerCapture(e.pointerId); } catch (_) {}
    });
    fsViewport.addEventListener('pointermove', (e) => {
      if (!panning) return;
      panX = panOriginX + (e.clientX - dragStartX);
      panY = panOriginY + (e.clientY - dragStartY);
      applyStageTransform();
    });
    const endPan = () => {
      if (!panning) return;
      panning = false;
      fsStage.classList.remove('is-panning');
    };
    fsViewport.addEventListener('pointerup', endPan);
    fsViewport.addEventListener('pointercancel', endPan);
    fsViewport.addEventListener('click', (e) => {
      if (workspace && workspace.classList.contains('is-fullscreen') && workspace.classList.contains('is-still') && ZOOM_LEVELS[zoomIdx] <= 1) {
        if (!e.target.closest('button')) setGardenStill(false);
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && workspace && workspace.classList.contains('is-fullscreen')) {
      setGardenFullscreen(false);
    }
  });

  if (unlockDismissBtn && unlockBanner) {
    unlockDismissBtn.addEventListener('click', () => unlockBanner.classList.add('hidden'));
  }
  subtabBtns.forEach(b => b.addEventListener('click', () => {
    activeSubtab = b.getAttribute('data-garden-subtab');
    renderCollections();
  }));

  function hydrate(json) {
    data = json;
    state = normalizeState(loadGardenRaw(), data);
    checkCanonicalHourGrace();
    evaluateUnlocks(false);
    updateChronicleGardenStat();
    render();
  }

  fetch('./assets/data/library/marian_garden.json')
    .then(r => r.json())
    .then(hydrate)
    .catch(err => console.error('Failed to load marian_garden.json:', err));

  onEnter.garden = () => {
    const phase = getSkyPhase();
    if (phase === 'dusk' || phase === 'night') {
      emitGardenEvent('sky_dusk_or_night_visit');
    }
    if (data) {
      state = normalizeState(loadGardenRaw(), data);
      checkCanonicalHourGrace();
      evaluateUnlocks(true);
      if (isIlluminated()) syncAllCoastalScenes();
      render();
      drawFx(performance.now());
      ensureLoop();
    }
  };

  window.addEventListener('abbey:garden-update', () => {
    updateChronicleGardenStat();
    if (data && panel.classList.contains('active')) {
      state = normalizeState(loadGardenRaw(), data);
      evaluateUnlocks(true);
      render();
    }
  });

  onVisualModeChange(() => {
    if (data && panel.classList.contains('active')) {
      if (isIlluminated()) syncAllCoastalScenes();
      render();
      drawFx(performance.now());
      ensureLoop();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && panel.classList.contains('active')) ensureLoop();
  });

  setInterval(() => {
    if (data && panel.classList.contains('active')) {
      checkCanonicalHourGrace();
      renderCollections();
    }
  }, 60000);

  updateChronicleGardenStat();
}
