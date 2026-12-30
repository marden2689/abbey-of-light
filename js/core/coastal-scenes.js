import { isIlluminated, onVisualModeChange } from './visual-mode.js';
import { getComputusAstronomy } from './computus-math.js';

const CELL_DECOR_KEY = 'abbey_cell_decor_v1';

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

export function getSkyPhase(date = new Date()) {
  const h = date.getHours();
  if (h >= 4 && h < 9) return 'dawn';
  if (h >= 9 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

function buildSkyMarkup(clsPrefix) {
  return `
    <div class="illum-sky-layer ${clsPrefix}-sky" aria-hidden="true">
      <img class="illum-sky-img" data-sky="dawn" src="${SKY_FILES.dawn}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sky-img" data-sky="day" src="${SKY_FILES.day}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sky-img" data-sky="dusk" src="${SKY_FILES.dusk}" alt="" decoding="async" loading="lazy" />
      <img class="illum-sky-img" data-sky="night" src="${SKY_FILES.night}" alt="" decoding="async" loading="lazy" />
      <img class="illum-moon-img" src="./assets/illuminated/sky/sky_moon.webp" alt="" decoding="async" loading="lazy" />
    </div>
  `;
}

function syncSkyContainers(phase, moonOpacity) {
  document.querySelectorAll('.illum-sky-layer').forEach(layer => {
    layer.querySelectorAll('.illum-sky-img').forEach(img => {
      img.classList.toggle('is-active', img.getAttribute('data-sky') === phase);
    });
    const moon = layer.querySelector('.illum-moon-img');
    if (moon) moon.style.opacity = String(moonOpacity);
  });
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

function mountCellStack() {
  const wrap = document.getElementById('cellCanvasWrap');
  if (!wrap || wrap.querySelector('.illum-cell-stack')) return wrap && wrap.querySelector('.illum-cell-stack');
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
  `;
  wrap.classList.add('illum-scene-host');
  wrap.insertBefore(stack, wrap.firstChild);
  return stack;
}

function syncCellStack() {
  const stack = document.querySelector('.illum-cell-stack');
  if (!stack) return;
  const decor = readCellDecor();
  ['left', 'right', 'trim'].forEach(slot => {
    const img = stack.querySelector(`.illum-cell-decor[data-slot="${slot}"]`);
    if (!img) return;
    const src = (CELL_DECOR_FILES[slot] && CELL_DECOR_FILES[slot][decor[slot]]) || '';
    if (src) {
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.classList.add('is-active');
    } else {
      img.classList.remove('is-active');
    }
  });
  const label = document.getElementById('cellCandleStateLabel');
  const isLit = !label || !/snuff/i.test(label.textContent || '');
  const litImg = stack.querySelector('.illum-cell-candle[data-candle="lit"]');
  const snuffImg = stack.querySelector('.illum-cell-candle[data-candle="snuffed"]');
  if (litImg) litImg.classList.toggle('is-active', isLit);
  if (snuffImg) snuffImg.classList.toggle('is-active', !isLit);
}

function mountCloisterStack() {
  const svg = document.getElementById('cloisterSceneSvg');
  if (!svg || !svg.parentElement) return null;
  const wrap = svg.parentElement;
  if (wrap.querySelector('.illum-cloister-stack')) return wrap.querySelector('.illum-cloister-stack');
  const stack = document.createElement('div');
  stack.className = 'illum-scene-stack illum-cloister-stack';
  stack.setAttribute('aria-hidden', 'true');
  stack.innerHTML = `
    ${buildSkyMarkup('cloister')}
    <img class="illum-layer-img illum-cloister-base" src="./assets/illuminated/cloister/cloister_base.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cloister-basin" src="./assets/illuminated/cloister/cloister_basin_flowing.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cloister-lantern" data-lantern="lit" src="./assets/illuminated/cloister/cloister_lantern_lit.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-cloister-lantern" data-lantern="unlit" src="./assets/illuminated/cloister/cloister_lantern_unlit.webp" alt="" decoding="async" loading="lazy" />
  `;
  wrap.classList.add('illum-scene-host', 'illum-cloister-host');
  wrap.insertBefore(stack, wrap.firstChild);
  return stack;
}

function syncCloisterStack(phase) {
  const stack = document.querySelector('.illum-cloister-stack');
  if (!stack) return;
  const badge = document.getElementById('cloisterActiveBadge');
  const activeLayers = badge && !/silence/i.test(badge.textContent || '');
  const basin = stack.querySelector('.illum-cloister-basin');
  if (basin) basin.style.opacity = activeLayers ? '0.92' : '0.45';
  const lanternLit = phase === 'night' || phase === 'dusk' || Boolean(activeLayers);
  const litEl = stack.querySelector('.illum-cloister-lantern[data-lantern="lit"]');
  const unlitEl = stack.querySelector('.illum-cloister-lantern[data-lantern="unlit"]');
  if (litEl) litEl.classList.toggle('is-active', lanternLit);
  if (unlitEl) unlitEl.classList.toggle('is-active', !lanternLit);
}

function mountHearthStack() {
  const wrap = document.getElementById('hearthCanvasWrap');
  if (!wrap || wrap.querySelector('.illum-hearth-stack')) return wrap && wrap.querySelector('.illum-hearth-stack');
  const stack = document.createElement('div');
  stack.className = 'illum-scene-stack illum-hearth-stack';
  stack.setAttribute('aria-hidden', 'true');
  stack.innerHTML = `
    ${buildSkyMarkup('hearth')}
    <img class="illum-layer-img illum-hearth-base" src="./assets/illuminated/hearth/hearth_base.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-hearth-fire illum-hearth-embers" src="./assets/illuminated/hearth/hearth_fire_embers.webp" alt="" decoding="async" loading="lazy" />
    <img class="illum-layer-img illum-hearth-fire illum-hearth-roaring" src="./assets/illuminated/hearth/hearth_fire_roaring.webp" alt="" decoding="async" loading="lazy" />
    <div class="illum-hearth-tapers">
      <div class="illum-taper-slot left">
        <img class="illum-taper-img" data-taper="lit" src="./assets/illuminated/hearth/hearth_taper_lit.webp" alt="" decoding="async" loading="lazy" />
        <img class="illum-taper-img" data-taper="unlit" src="./assets/illuminated/hearth/hearth_taper_unlit.webp" alt="" decoding="async" loading="lazy" />
      </div>
      <div class="illum-taper-slot right">
        <img class="illum-taper-img" data-taper="lit" src="./assets/illuminated/hearth/hearth_taper_lit.webp" alt="" decoding="async" loading="lazy" />
        <img class="illum-taper-img" data-taper="unlit" src="./assets/illuminated/hearth/hearth_taper_unlit.webp" alt="" decoding="async" loading="lazy" />
      </div>
    </div>
    <div class="illum-hearth-glow"></div>
  `;
  wrap.classList.add('illum-scene-host');
  wrap.insertBefore(stack, wrap.firstChild);
  return stack;
}

function syncHearthStack() {
  const stack = document.querySelector('.illum-hearth-stack');
  if (!stack) return;
  const volInput = document.getElementById('volHearthFire');
  const stageEl = document.getElementById('hearthFireStage');
  const vol = volInput ? Number(volInput.value) : 60;
  const stageTxt = (stageEl && stageEl.textContent) || '';
  const isRoaring = /roar|blaze|bright/i.test(stageTxt) || vol >= 68;
  const isOff = vol <= 2 && /low|ember|quiet/i.test(stageTxt);

  const embers = stack.querySelector('.illum-hearth-embers');
  const roaring = stack.querySelector('.illum-hearth-roaring');
  const glow = stack.querySelector('.illum-hearth-glow');

  if (embers) embers.style.opacity = isOff ? '0.45' : '0.96';
  if (roaring) roaring.style.opacity = isRoaring ? String(Math.min(1, 0.55 + (vol / 100) * 0.45)) : (vol >= 40 ? '0.32' : '0');
  if (glow) glow.style.opacity = isOff ? '0.18' : String(Math.min(0.75, 0.25 + (vol / 100) * 0.48));

  const tapersLit = !isOff;
  stack.querySelectorAll('.illum-taper-img[data-taper="lit"]').forEach(el => el.classList.toggle('is-active', tapersLit));
  stack.querySelectorAll('.illum-taper-img[data-taper="unlit"]').forEach(el => el.classList.toggle('is-active', !tapersLit));
}

export function syncAllCoastalScenes() {
  const now = new Date();
  const phase = getSkyPhase(now);
  let moonOpacity = 0;
  try {
    const astro = getComputusAstronomy(now);
    moonOpacity = phase === 'night' ? (astro.moonOp || 0.92) : (phase === 'dusk' ? 0.42 : (phase === 'dawn' ? 0.22 : 0));
  } catch (e) {
    moonOpacity = phase === 'night' ? 0.92 : (phase === 'dusk' ? 0.4 : 0);
  }
  syncSkyContainers(phase, moonOpacity);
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

  // Sync live interactive state without modifying existing canvas/audio modules
  const observeText = (id, fn) => {
    const el = document.getElementById(id);
    if (el) new MutationObserver(fn).observe(el, { childList: true, characterData: true, subtree: true });
  };
  observeText('cellCandleStateLabel', syncCellStack);
  observeText('cloisterActiveBadge', () => syncCloisterStack(getSkyPhase()));
  observeText('hearthFireStage', syncHearthStack);

  const volFire = document.getElementById('volHearthFire');
  if (volFire) volFire.addEventListener('input', syncHearthStack);

  const decorTray = document.getElementById('cellDecorTray');
  if (decorTray) decorTray.addEventListener('click', () => setTimeout(syncCellStack, 30));

  const cellCanvas = document.getElementById('cellDeskCanvas');
  if (cellCanvas) cellCanvas.addEventListener('click', () => setTimeout(syncCellStack, 40));

  // Periodic time-of-day sky refresh every 60s
  setInterval(() => {
    if (isIlluminated()) syncAllCoastalScenes();
  }, 60000);
}
