import { isIlluminated, onVisualModeChange } from './visual-mode.js';
import { getComputusAstronomy } from './computus-math.js';
import { isChimesEnabled, playChime, playClarsachPluck } from './audio.js';
import { appState } from './state.js';
import { getHungIlluminationId, getIlluminationSnapshot } from './illuminations-store.js';

const CELL_DECOR_KEY = 'abbey_cell_decor_v1';

// Shared open-sky moon proportion constant (matches Apiary & Marian Garden)
export const OPEN_SKY_MOON_STYLE = { top: '9%', right: '12%', width: 'clamp(22px, 4.9%, 40px)' };

const SKY_FILES = {
  dawn: './assets/illuminated/sky/sky_dawn.webp',
  day: './assets/illuminated/sky/sky_day.webp',
  dusk: './assets/illuminated/sky/sky_dusk.webp',
  night: './assets/illuminated/sky/sky_night.webp'
};

const CELL_DECOR_FILES = {
  left: {
    cross: './assets/illuminated/cell/cell_left_carved_cross.webp',
    miniature: './assets/illuminated/cell/cell_left_illuminated_leaf.webp',
    rosary: './assets/illuminated/cell/cell_left_hanging_rosary.webp',
    bookshelf: './assets/illuminated/cell/cell_left_floating_shelf.webp'
  },
  right: {
    hourglass: './assets/illuminated/cell/cell_right_hourglass.webp',
    lunar: './assets/illuminated/cell/cell_right_lunar_chart.webp',
    herbs: './assets/illuminated/cell/cell_right_dried_herbs.webp'
  },
  trim: {
    sill_ivy: './assets/illuminated/cell/cell_window_stone_sill_ivy.webp',
    curtains: './assets/illuminated/cell/cell_window_linen_curtains.webp'
  }
};

// Session lantern manual override (null = auto by sky/audio, true = lit, false = dark)
let lanternManualOverride = null;
let stokeTimeoutId = null;
let isStoked = false;

export function getSkyPhase(date = new Date()) {
  const h = date.getHours();
  if (h >= 4 && h < 9) return 'dawn';
  if (h >= 9 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function buildSkyMarkup(clsPrefix) {
  return `
    <div class="illum-sky-layer ${clsPrefix}-sky" aria-hidden="true">
      <img class="illum-sky-img" data-sky="dawn" src="${SKY_FILES.dawn}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sky-img" data-sky="day" src="${SKY_FILES.day}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sky-img" data-sky="dusk" src="${SKY_FILES.dusk}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sky-img" data-sky="night" src="${SKY_FILES.night}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sun-img" src="./assets/illuminated/sky/sky_sun.webp" alt="" decoding="async" loading="eager" />
      <div class="illum-moon-wrap">
        <img class="illum-moon-img" src="./assets/illuminated/sky/sky_moon.webp" alt="" decoding="async" loading="eager" />
        <div class="illum-moon-phase-shade"></div>
      </div>
    </div>
  `;
}

function syncSkyContainers(phase, moonOpacity, sunOpacity = 0, lunarPhase = 0.5, now = new Date()) {
  // Compute natural solar/lunar horizontal arc position by hour
  const h = now.getHours() + now.getMinutes() / 60;
  const dayT = Math.max(0, Math.min(1, (h - 5.5) / 13.5));
  const sunElevPct = 42 - Math.sin(dayT * Math.PI) * 28; // 42% near horizon -> 14% at noon
  const sunLeftPct = 24 + dayT * 46;

  // Cell arched window cutout (cell_base.webp 1280x720): x=[36.3%..63.6%], y=[21.7%..67.9%]; crown=[41%..59%]
  const cellSunLeftPct = 41.5 + dayT * 17.0;
  const cellSunTopPct = 43.0 - Math.sin(dayT * Math.PI) * 14.0;
  const nightHours = h >= 18 ? (h - 18) : (h + 6);
  const nightT = Math.max(0, Math.min(1, nightHours / 12));
  const cellMoonLeftPct = 42.5 + nightT * 15.0;
  const cellMoonTopPct = 41.0 - Math.sin(nightT * Math.PI) * 11.5;

  // Courtyard open coastal sky corridor (courtyard_base.webp 1280x720):
  // Abbey wing/gable occludes x=0%..48%; hawthorn canopy encroaches x>81% below y=24%.
  const courtyardSunLeftPct = 54.0 + dayT * 26.0;
  const courtyardSunTopPct = 24.0 - Math.sin(dayT * Math.PI) * 11.0;
  const courtyardMoonLeftPct = 55.0 + nightT * 24.0;
  const courtyardMoonTopPct = 23.0 - Math.sin(nightT * Math.PI) * 10.0;

  // Belfry open sky inside stone arch (belfry_base.webp 1280x720): arch x=[31%..69%], y=[24%..71%]
  const belfrySunLeftPct = 36.0 + dayT * 28.0;
  const belfrySunTopPct = 52.0 - Math.sin(dayT * Math.PI) * 14.0;
  const belfryMoonLeftPct = 37.0 + nightT * 26.0;
  const belfryMoonTopPct = 50.0 - Math.sin(nightT * Math.PI) * 12.0;

  // Cloister Ocean Vista unobstructed panorama (cloister_ocean_vista.webp 1280x720): horizon y=50.4%
  const vistaSunLeftPct = 20.0 + dayT * 60.0;
  const vistaSunTopPct = 40.0 - Math.sin(dayT * Math.PI) * 25.0;
  const vistaMoonLeftPct = 22.0 + nightT * 56.0;
  const vistaMoonTopPct = 38.0 - Math.sin(nightT * Math.PI) * 22.0;

  // Phase terminator shadow offset: phase=0 (new, full dark), 0.5 (full, clear), <0.5 waxing (shadow left), >0.5 waning (shadow right)
  const p = ((lunarPhase % 1) + 1) % 1;
  const shadowPct = Math.abs(Math.cos(p * Math.PI)) * 100;
  const waxing = p < 0.5;
  const shadeShift = p < 0.02 || p > 0.98
    ? 'translateX(0%)'
    : (waxing ? `translateX(-${(100 - shadowPct).toFixed(1)}%)` : `translateX(${(100 - shadowPct).toFixed(1)}%)`);
  const shadeOpacity = (Math.abs(p - 0.5) < 0.03) ? '0' : '0.82';

  document.querySelectorAll('.illum-sky-layer').forEach(layer => {
    layer.querySelectorAll('.illum-sky-img').forEach(img => {
      img.classList.toggle('is-active', img.getAttribute('data-sky') === phase);
    });
    const sun = layer.querySelector('.illum-sun-img');
    if (sun) {
      sun.style.opacity = String(sunOpacity);
      if (layer.classList.contains('hearth-sky')) {
        sun.style.left = '13.5%';
        sun.style.top = '23%';
      } else if (layer.classList.contains('cell-sky')) {
        sun.style.left = `${cellSunLeftPct.toFixed(1)}%`;
        sun.style.top = `${cellSunTopPct.toFixed(1)}%`;
      } else if (layer.classList.contains('courtyard-sky')) {
        sun.style.left = `${courtyardSunLeftPct.toFixed(1)}%`;
        sun.style.top = `${courtyardSunTopPct.toFixed(1)}%`;
      } else if (layer.classList.contains('belfry-sky')) {
        sun.style.left = `${belfrySunLeftPct.toFixed(1)}%`;
        sun.style.top = `${belfrySunTopPct.toFixed(1)}%`;
      } else if (layer.classList.contains('vista-sky')) {
        sun.style.left = `${vistaSunLeftPct.toFixed(1)}%`;
        sun.style.top = `${vistaSunTopPct.toFixed(1)}%`;
      } else {
        sun.style.left = `${sunLeftPct.toFixed(1)}%`;
        sun.style.top = `${sunElevPct.toFixed(1)}%`;
      }
    }
    const moonWrap = layer.querySelector('.illum-moon-wrap');
    if (moonWrap) {
      moonWrap.style.opacity = String(moonOpacity);
      if (layer.classList.contains('hearth-sky')) {
        moonWrap.style.left = '13.5%';
        moonWrap.style.top = '25%';
        moonWrap.style.right = 'auto';
      } else if (layer.classList.contains('cell-sky')) {
        moonWrap.style.left = `${cellMoonLeftPct.toFixed(1)}%`;
        moonWrap.style.top = `${cellMoonTopPct.toFixed(1)}%`;
        moonWrap.style.right = 'auto';
      } else if (layer.classList.contains('courtyard-sky')) {
        moonWrap.style.left = `${courtyardMoonLeftPct.toFixed(1)}%`;
        moonWrap.style.top = `${courtyardMoonTopPct.toFixed(1)}%`;
        moonWrap.style.right = 'auto';
      } else if (layer.classList.contains('belfry-sky')) {
        moonWrap.style.left = `${belfryMoonLeftPct.toFixed(1)}%`;
        moonWrap.style.top = `${belfryMoonTopPct.toFixed(1)}%`;
        moonWrap.style.right = 'auto';
      } else if (layer.classList.contains('vista-sky')) {
        moonWrap.style.left = `${vistaMoonLeftPct.toFixed(1)}%`;
        moonWrap.style.top = `${vistaMoonTopPct.toFixed(1)}%`;
        moonWrap.style.right = 'auto';
      }
    }
    const moon = layer.querySelector('.illum-moon-img');
    if (moon) moon.style.opacity = '1';
    const shade = layer.querySelector('.illum-moon-phase-shade');
    if (shade) {
      shade.style.opacity = shadeOpacity;
      shade.style.transform = shadeShift;
    }
  });

  // Sync Canonical Hour foreground lighting attribute on live-sky hosts (EXCLUDES Chapel & keeps Hearth interior warm)
  const fgTargets = [
    document.querySelector('.illum-cloister-stack'),
    document.querySelector('.illum-cell-stack'),
    document.getElementById('courtyardSceneStage'),
    document.getElementById('apiarySceneStage'),
    document.getElementById('gardenSceneStage'),
    document.getElementById('belfryHeroStage'),
    document.getElementById('oceanVistaOverlay'),
    document.getElementById('belfryCanvasWrap') || document.querySelector('#tab-belfry .belfry-stage') || document.getElementById('tab-belfry')
  ];
  fgTargets.forEach(el => {
    if (el) el.setAttribute('data-sky-phase', phase);
  });
  const belfryStage = document.getElementById('belfryHeroStage');
  if (belfryStage) {
    const sheenX = phase === 'night' ? belfryMoonLeftPct : belfrySunLeftPct;
    belfryStage.style.setProperty('--ocean-sheen-x', `${sheenX.toFixed(1)}%`);
  }
}

function readCellDecor() {
  try {
    const raw = JSON.parse(localStorage.getItem(CELL_DECOR_KEY) || '{}');
    return {
      left: typeof raw.left === 'string' ? raw.left : 'cross',
      right: typeof raw.right === 'string' ? raw.right : 'none',
      trim: typeof raw.trim === 'string' ? raw.trim : 'none'
    };
  } catch (e) {
    return { left: 'cross', right: 'none', trim: 'none' };
  }
}

/* ---------------- THE CELL ---------------- */
function mountCellStack() {
  const wrap = document.getElementById('cellCanvasWrap');
  if (!wrap) return null;
  const existing = wrap.querySelector('.illum-cell-stack');
  if (existing) return existing;
  const stack = document.createElement('div');
  stack.className = 'illum-scene-stack illum-cell-stack';
  stack.setAttribute('aria-hidden', 'true');
  stack.innerHTML = `
    ${buildSkyMarkup('cell')}
    <img class="illum-layer-img illum-cell-base" src="./assets/illuminated/cell/cell_base.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cell-decor" data-slot="left" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cell-decor" data-slot="right" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cell-decor" data-slot="trim" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cell-candle" data-candle="lit" src="./assets/illuminated/cell/cell_candle_lit.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cell-candle" data-candle="snuffed" src="./assets/illuminated/cell/cell_candle_snuffed.webp" alt="" decoding="async" loading="lazy" />
    <div class="illum-cell-hung-frame" aria-hidden="true"><img alt="" /></div>
    <div class="illum-cell-glow"></div>
    <div class="illum-cell-flame"></div>
  `;
  wrap.classList.add('illum-scene-host');
  wrap.insertBefore(stack, wrap.firstChild);
  return stack;
}

let cachedHungCellId = null;
function syncCellStack() {
  const stack = document.querySelector('.illum-cell-stack');
  if (!stack) return;
  const decor = readCellDecor();
  const hungId = getHungIlluminationId();
  ['left', 'right', 'trim'].forEach(slot => {
    const img = stack.querySelector(`.illum-cell-decor[data-slot="${slot}"]`);
    if (!img) return;
    if (slot === 'left' && hungId) {
      img.classList.remove('is-active');
      return;
    }
    const src = (CELL_DECOR_FILES[slot] && CELL_DECOR_FILES[slot][decor[slot]]) || '';
    if (src) {
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.classList.add('is-active');
    } else {
      img.classList.remove('is-active');
    }
  });
  const frameEl = stack.querySelector('.illum-cell-hung-frame');
  if (frameEl) {
    const fImg = frameEl.querySelector('img');
    if (!hungId) {
      cachedHungCellId = null;
      frameEl.classList.remove('is-active');
      if (fImg) fImg.removeAttribute('src');
    } else if (hungId !== cachedHungCellId || !frameEl.classList.contains('is-active')) {
      getIlluminationSnapshot(hungId).then(rec => {
        if (!rec || !rec.dataUrl || getHungIlluminationId() !== hungId) {
          frameEl.classList.remove('is-active');
          return;
        }
        if (fImg && fImg.getAttribute('src') !== rec.dataUrl) fImg.setAttribute('src', rec.dataUrl);
        cachedHungCellId = hungId;
        frameEl.classList.add('is-active');
        const leftImg = stack.querySelector('.illum-cell-decor[data-slot="left"]');
        if (leftImg) leftImg.classList.remove('is-active');
      });
    }
  }
  const label = document.getElementById('cellCandleStateLabel');
  const isLit = !label || !/snuff/i.test(label.textContent || '');
  const litImg = stack.querySelector('.illum-cell-candle[data-candle="lit"]');
  const snuffImg = stack.querySelector('.illum-cell-candle[data-candle="snuffed"]');
  const glow = stack.querySelector('.illum-cell-glow');
  const flame = stack.querySelector('.illum-cell-flame');
  if (litImg) litImg.classList.toggle('is-active', isLit);
  if (snuffImg) snuffImg.classList.toggle('is-active', !isLit);
  if (glow) glow.classList.toggle('is-active', isLit);
  if (flame) flame.classList.toggle('is-active', isLit);
}

/* ---------------- THE CLOISTER ---------------- */
function mountCloisterStack() {
  const svg = document.getElementById('cloisterSceneSvg');
  if (!svg || !svg.parentElement) return null;
  const wrap = svg.parentElement;
  const existing = wrap.querySelector('.illum-cloister-stack');
  if (existing) return existing;

  const stack = document.createElement('div');
  stack.className = 'illum-scene-stack illum-cloister-stack';
  stack.setAttribute('aria-hidden', 'true');
  stack.innerHTML = `
    ${buildSkyMarkup('cloister')}
    <img class="illum-layer-img illum-cloister-base" src="./assets/illuminated/cloister/cloister_base.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cloister-basin" src="./assets/illuminated/cloister/cloister_basin_flowing.webp" alt="" decoding="async" loading="lazy" />
    <div class="illum-cloister-lantern-wrap">
      <img class="illum-layer-img illum-cloister-lantern" data-lantern="lit" src="./assets/illuminated/cloister/cloister_lantern_lit.webp" alt="" decoding="async" loading="lazy" />
      <img class="illum-layer-img illum-cloister-lantern" data-lantern="unlit" src="./assets/illuminated/cloister/cloister_lantern_unlit.webp" alt="" decoding="async" loading="lazy" />
      <div class="illum-lantern-glow"></div>
    </div>
  `;
  wrap.classList.add('illum-scene-host', 'illum-cloister-host');
  wrap.insertBefore(stack, wrap.firstChild);

  if (!wrap.querySelector('.illum-lantern-hit')) {
    const hit = document.createElement('button');
    hit.type = 'button';
    hit.className = 'illum-lantern-hit';
    hit.setAttribute('aria-label', 'Toggle cloister lantern');
    hit.setAttribute('title', 'Tap to light or extinguish the lantern');
    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      const currentlyLit = isCloisterLanternLit(getSkyPhase());
      lanternManualOverride = !currentlyLit;
      if (isChimesEnabled()) {
        playChime(lanternManualOverride ? 587.33 : 329.63, 0.45, 0.018);
      }
      syncCloisterStack(getSkyPhase());
    });
    wrap.appendChild(hit);
  }

  return stack;
}

function isCloisterLanternLit(phase) {
  if (lanternManualOverride !== null) return lanternManualOverride;
  const badge = document.getElementById('cloisterActiveBadge');
  const activeLayers = badge && !/silence/i.test(badge.textContent || '');
  return phase === 'night' || phase === 'dusk' || Boolean(activeLayers);
}

function syncCloisterStack(phase) {
  const stack = document.querySelector('.illum-cloister-stack');
  if (!stack) return;
  const badge = document.getElementById('cloisterActiveBadge');
  const activeLayers = badge && !/silence/i.test(badge.textContent || '');
  const basin = stack.querySelector('.illum-cloister-basin');
  if (basin) basin.style.opacity = activeLayers ? '0.92' : '0.45';
  const lanternLit = isCloisterLanternLit(phase);
  const litEl = stack.querySelector('.illum-cloister-lantern[data-lantern="lit"]');
  const unlitEl = stack.querySelector('.illum-cloister-lantern[data-lantern="unlit"]');
  const glowEl = stack.querySelector('.illum-lantern-glow');
  if (litEl) litEl.classList.toggle('is-active', lanternLit);
  if (unlitEl) unlitEl.classList.toggle('is-active', !lanternLit);
  if (glowEl) glowEl.classList.toggle('is-active', lanternLit);
}

/* ---------------- THE HEARTH ---------------- */
function buildHearthTapersMarkup() {
  const parts = [];
  for (let i = 0; i < 12; i++) {
    const sideLeft = i < 6;
    const slotIdx = sideLeft ? i : i - 6;
    const leftPct = (sideLeft ? (27.5 + slotIdx * 3.55) : (54.75 + slotIdx * 3.55)).toFixed(2);
    const tier = (i * 7) % 3;
    const dur = (1.18 + ((i * 5) % 7) * 0.11).toFixed(2);
    const glowDur = (1.85 + ((i * 3) % 6) * 0.18).toFixed(2);
    const delay = (-(i * 0.37) % 2.4).toFixed(2);
    parts.push(`
      <div class="illum-taper-slot tier-${tier}" data-taper-index="${i}" style="left:${leftPct}%; --taper-dur:${dur}s; --taper-glow-dur:${glowDur}s; --taper-delay:${delay}s;">
        <img class="illum-taper-img" data-taper="lit" src="./assets/illuminated/hearth/hearth_taper_lit.webp" alt="" decoding="async" loading="lazy" />
        <img class="illum-taper-img" data-taper="unlit" src="./assets/illuminated/hearth/hearth_taper_unlit.webp" alt="" decoding="async" loading="lazy" />
        <div class="illum-taper-glow"></div>
        <div class="illum-taper-flame"></div>
      </div>
    `);
  }
  return parts.join('');
}

function getChapelLitCandleCount() {
  if (Array.isArray(appState.candles)) {
    return appState.candles.filter(c => c.lit).length;
  }
  const mLbl = document.getElementById('hearthMantleLabel');
  const match = mLbl && (mLbl.textContent || '').match(/(\d+)\s*\/\s*12/);
  return match ? Number(match[1]) : 0;
}

function mountHearthStack() {
  const wrap = document.getElementById('hearthCanvasWrap');
  if (!wrap) return null;
  const existing = wrap.querySelector('.illum-hearth-stack');
  if (existing) return existing;

  const stack = document.createElement('div');
  stack.className = 'illum-scene-stack illum-hearth-stack';
  stack.setAttribute('aria-hidden', 'true');
  stack.innerHTML = `
    ${buildSkyMarkup('hearth')}
    <img class="illum-layer-img illum-hearth-base" src="./assets/illuminated/hearth/hearth_base.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-hearth-fire illum-hearth-embers" src="./assets/illuminated/hearth/hearth_fire_embers.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-hearth-fire illum-hearth-roaring" src="./assets/illuminated/hearth/hearth_fire_roaring.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-hearth-fire illum-hearth-animated" src="./assets/illuminated/hearth/hearth_fire_animated.webp" alt="" decoding="async" loading="lazy" />
    <div class="illum-fire-tongues">
      <span class="illum-tongue t1"></span>
      <span class="illum-tongue t2"></span>
      <span class="illum-tongue t3"></span>
    </div>
    <div class="illum-ember-sparks">
      <span class="illum-spark s1"></span>
      <span class="illum-spark s2"></span>
      <span class="illum-spark s3"></span>
      <span class="illum-spark s4"></span>
      <span class="illum-spark s5"></span>
    </div>
    <div class="illum-hearth-tapers">
      ${buildHearthTapersMarkup()}
    </div>
    <div class="illum-hearth-glow"></div>
    <div class="illum-harp-shimmer"></div>
  `;
  wrap.classList.add('illum-scene-host');
  wrap.insertBefore(stack, wrap.firstChild);

  if (!wrap.querySelector('.illum-harp-hit')) {
    const harpBtn = document.createElement('button');
    harpBtn.type = 'button';
    harpBtn.className = 'illum-harp-hit';
    harpBtn.setAttribute('aria-label', 'Strum the clàrsach harp');
    harpBtn.setAttribute('title', 'Tap to strum the clàrsach harp');
    harpBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      strumHarp(stack);
    });
    wrap.appendChild(harpBtn);
  }

  return stack;
}

function strumHarp(stack) {
  if (isChimesEnabled()) {
    // Gentle D-Dorian clàrsach arpeggio via acoustic plucked-string synth
    const notes = [293.66, 349.23, 440.0, 523.25, 587.33];
    notes.forEach((f, idx) => {
      playClarsachPluck(f, 0.56 + idx * 0.05, 3.1, { delaySec: idx * 0.085 });
    });
  }
  const shimmer = stack && stack.querySelector('.illum-harp-shimmer');
  if (shimmer) {
    shimmer.classList.remove('is-strumming');
    void shimmer.offsetWidth;
    shimmer.classList.add('is-strumming');
  }
}

function triggerStokeSurge() {
  isStoked = true;
  clearTimeout(stokeTimeoutId);
  syncHearthStack();
  stokeTimeoutId = setTimeout(() => {
    isStoked = false;
    syncHearthStack();
  }, 4500);
}

function syncHearthStack() {
  const stack = document.querySelector('.illum-hearth-stack');
  if (!stack) return;
  const volInput = document.getElementById('volHearthFire');
  const stageEl = document.getElementById('hearthFireStage');
  const vol = volInput ? Number(volInput.value) : 60;
  const stageTxt = (stageEl && stageEl.textContent) || '';
  const isRoaring = isStoked || /roar|blaze|bright/i.test(stageTxt) || vol >= 68;
  const isOff = !isStoked && vol <= 2 && /low|ember|quiet/i.test(stageTxt);

  stack.classList.toggle('is-stoked', isStoked);

  const embers = stack.querySelector('.illum-hearth-embers');
  const roaring = stack.querySelector('.illum-hearth-roaring');
  const animFire = stack.querySelector('.illum-hearth-animated');
  const glow = stack.querySelector('.illum-hearth-glow');
  const tongues = stack.querySelector('.illum-fire-tongues');
  const sparks = stack.querySelector('.illum-ember-sparks');

  if (embers) embers.style.opacity = isOff ? '0.45' : '0.96';
  if (roaring) {
    roaring.style.opacity = isStoked ? '0.72' : (isRoaring ? '0.52' : (vol >= 40 ? '0.24' : '0'));
  }
  if (animFire) {
    animFire.style.opacity = isStoked ? '1' : (isRoaring ? String(Math.min(1, 0.72 + (vol / 100) * 0.28)) : (isOff ? '0' : '0.48'));
  }
  if (glow) {
    glow.style.opacity = isStoked ? '0.92' : (isOff ? '0.18' : String(Math.min(0.75, 0.25 + (vol / 100) * 0.48)));
  }
  if (tongues) tongues.style.opacity = isOff ? '0.16' : (isStoked ? '0.78' : String(Math.min(0.55, 0.22 + (vol / 100) * 0.28)));
  if (sparks) sparks.style.opacity = isOff ? '0' : (isStoked ? '0.92' : (vol >= 35 ? '0.55' : '0.2'));

  const litCount = getChapelLitCandleCount();
  stack.querySelectorAll('.illum-taper-slot').forEach(slot => {
    const idx = Number(slot.getAttribute('data-taper-index'));
    const isLit = idx < litCount;
    const litImg = slot.querySelector('.illum-taper-img[data-taper="lit"]');
    const unlitImg = slot.querySelector('.illum-taper-img[data-taper="unlit"]');
    const glowEl = slot.querySelector('.illum-taper-glow');
    const flameEl = slot.querySelector('.illum-taper-flame');
    if (litImg) litImg.classList.toggle('is-active', isLit);
    if (unlitImg) unlitImg.classList.toggle('is-active', !isLit);
    if (glowEl) glowEl.classList.toggle('is-active', isLit);
    if (flameEl) flameEl.classList.toggle('is-active', isLit);
  });
}

export function syncAllCoastalScenes() {
  const now = new Date();
  const phase = getSkyPhase(now);
  let moonOpacity = 0;
  let sunOpacity = 0;
  let lunarPhase = 0.5;
  try {
    const astro = getComputusAstronomy(now);
    moonOpacity = phase === 'night' ? (astro.moonOp || 0.92) : (phase === 'dusk' ? 0.42 : (phase === 'dawn' ? 0.22 : 0));
    sunOpacity = (phase === 'day') ? (astro.sunOp || 0.92) : ((phase === 'dawn' || phase === 'dusk') ? 0.55 : 0);
    lunarPhase = typeof astro.phase === 'number' ? astro.phase : 0.5;
  } catch (e) {
    moonOpacity = phase === 'night' ? 0.92 : (phase === 'dusk' ? 0.4 : 0);
    sunOpacity = phase === 'day' ? 0.9 : (phase === 'dawn' || phase === 'dusk' ? 0.5 : 0);
  }
  syncSkyContainers(phase, moonOpacity, sunOpacity, lunarPhase, now);
  syncCellStack();
  syncCloisterStack(phase);
  syncHearthStack();
}

export function initCoastalScenes() {
  const mountIfNeeded = () => {
    if (!isIlluminated()) return;
    mountCellStack();
    mountCloisterStack();
    mountHearthStack();
    syncAllCoastalScenes();
  };

  mountIfNeeded();
  onVisualModeChange(mountIfNeeded);

  const observeText = (id, fn) => {
    const el = document.getElementById(id);
    if (el) new MutationObserver(fn).observe(el, { childList: true, characterData: true, subtree: true });
  };
  observeText('cellCandleStateLabel', syncCellStack);
  observeText('cloisterActiveBadge', () => syncCloisterStack(getSkyPhase()));
  observeText('hearthFireStage', syncHearthStack);
  observeText('hearthMantleLabel', syncHearthStack);
  observeText('chapelLitCountLabel', syncHearthStack);

  const volFire = document.getElementById('volHearthFire');
  if (volFire) volFire.addEventListener('input', syncHearthStack);

  const stokeBtn = document.getElementById('stokeFireBtn');
  if (stokeBtn) stokeBtn.addEventListener('click', triggerStokeSurge);

  const decorTray = document.getElementById('cellDecorTray');
  if (decorTray) decorTray.addEventListener('click', () => setTimeout(syncCellStack, 30));

  const cellCanvas = document.getElementById('cellDeskCanvas');
  if (cellCanvas) cellCanvas.addEventListener('click', () => setTimeout(syncCellStack, 40));

  window.addEventListener('abbey:cell-illumination-changed', () => {
    cachedHungCellId = null;
    syncCellStack();
  });
  window.addEventListener('abbey:illuminations-updated', () => {
    syncCellStack();
  });

  setInterval(() => {
    if (isIlluminated()) syncAllCoastalScenes();
  }, 60000);
}
