/* ============================================================
 * PROCEDURAL TEXTURE HELPER (Offline, Cached, Illuminated Only)
 * Generates lightweight offscreen <canvas> textures for:
 *   - Weathered ashlar / rubble stone (irregular courses, fractures, grain)
 *   - Aged oak / timber grain (fibers, knots, plank seams)
 *   - Vellum / parchment fiber (organic speckle, streaks, edge darkening)
 *   - Hammered bronze / forged iron (directional sheen, micro-pitting)
 *   - Film / stone grain composite (low-opacity noise pass)
 * ============================================================ */
import { isIlluminated } from './visual-mode.js';

const cache = new Map();

export function createSeededRng(seed = 1337) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function clearTextureCache() {
  cache.clear();
}

/**
 * Weathered irregular ashlar / rubble stone masonry backdrop.
 */
export function getStoneTexture(w, h, { seed = 407, force = false } = {}) {
  if (!force && !isIlluminated()) return null;
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  const key = `stone:${iw}x${ih}:${seed}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = makeCanvas(iw, ih);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(seed);

  // Dark aged mortar bed
  const bed = ctx.createLinearGradient(0, 0, 0, ih);
  bed.addColorStop(0, '#131016');
  bed.addColorStop(0.5, '#171315');
  bed.addColorStop(1, '#0e0b0c');
  ctx.fillStyle = bed;
  ctx.fillRect(0, 0, iw, ih);

  // Irregular stone courses with jittered heights and widths
  let y = 0;
  let rowIdx = 0;
  while (y < ih) {
    const baseRowH = Math.max(24, ih / 7.6);
    const rowH = Math.min(ih - y, baseRowH * (0.76 + rng() * 0.44));
    let x = -(rng() * iw * 0.08);
    if (rowIdx % 2 === 1) x -= iw * 0.04;

    while (x < iw) {
      const colW = Math.max(40, (iw / 6.2) * (0.58 + rng() * 0.84));
      const pad = 1.6 + rng() * 1.4;
      const bx = x + pad;
      const by = y + pad;
      const bw = Math.max(14, colW - pad * 2);
      const bh = Math.max(14, rowH - pad * 2);

      // Per-block luminance & warm/cool mineral jitter
      const lum = 26 + rng() * 24;
      const warmShift = (rng() - 0.38) * 10;
      const rTop = Math.min(82, Math.max(18, Math.round(lum + warmShift + 7)));
      const gTop = Math.min(76, Math.max(16, Math.round(lum + warmShift * 0.55 + 4)));
      const bTop = Math.min(78, Math.max(16, Math.round(lum - warmShift * 0.35 + 5)));

      const sg = ctx.createLinearGradient(bx, by, bx + bw * 0.2, by + bh);
      sg.addColorStop(0, `rgb(${rTop}, ${gTop}, ${bTop})`);
      sg.addColorStop(0.6, `rgb(${Math.max(12, rTop - 8)}, ${Math.max(11, gTop - 8)}, ${Math.max(12, bTop - 6)})`);
      sg.addColorStop(1, `rgb(${Math.max(10, rTop - 15)}, ${Math.max(9, gTop - 14)}, ${Math.max(10, bTop - 12)})`);

      // Slight chamfered irregular polygon per ashlar block
      const j = () => (rng() - 0.5) * 2.2;
      ctx.beginPath();
      ctx.moveTo(bx + 2 + j(), by + j());
      ctx.lineTo(bx + bw - 2 + j(), by + j());
      ctx.lineTo(bx + bw + j(), by + 2 + j());
      ctx.lineTo(bx + bw + j(), by + bh - 2 + j());
      ctx.lineTo(bx + bw - 2 + j(), by + bh + j());
      ctx.lineTo(bx + 2 + j(), by + bh + j());
      ctx.lineTo(bx + j(), by + bh - 2 + j());
      ctx.lineTo(bx + j(), by + 2 + j());
      ctx.closePath();
      ctx.fillStyle = sg;
      ctx.fill();

      // Chiseled upper-left bevel highlight
      ctx.strokeStyle = `rgba(232, 206, 160, ${(0.045 + rng() * 0.065).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 3, by + 1);
      ctx.lineTo(bx + bw - 3, by + 1);
      ctx.stroke();

      // Deep bottom shadow seam
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + bh - 0.5);
      ctx.lineTo(bx + bw - 2, by + bh - 0.5);
      ctx.stroke();

      // Occasional hairline mortar/stone fracture
      if (rng() > 0.62) {
        const fx = bx + bw * (0.2 + rng() * 0.6);
        const fy = by + bh * (0.15 + rng() * 0.45);
        ctx.strokeStyle = 'rgba(8, 6, 8, 0.46)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + (rng() - 0.5) * bw * 0.28, fy + bh * (0.22 + rng() * 0.25));
        ctx.stroke();
      }

      x += colW;
    }
    y += rowH;
    rowIdx++;
  }

  // Subtle multi-octave mineral grain & moss tint near base
  const count = Math.min(900, Math.round((iw * ih) / 220));
  for (let i = 0; i < count; i++) {
    const px = rng() * iw;
    const py = rng() * ih;
    const sz = rng() > 0.82 ? 2 : 1.2;
    ctx.fillStyle = rng() > 0.48
      ? `rgba(255, 232, 192, ${(0.015 + rng() * 0.03).toFixed(3)})`
      : `rgba(0, 0, 0, ${(0.05 + rng() * 0.08).toFixed(3)})`;
    ctx.fillRect(px, py, sz, sz);
  }
  const damp = ctx.createLinearGradient(0, ih * 0.72, 0, ih);
  damp.addColorStop(0, 'rgba(32, 42, 30, 0)');
  damp.addColorStop(1, 'rgba(24, 34, 24, 0.28)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, ih * 0.72, iw, ih * 0.28);

  cache.set(key, canvas);
  return canvas;
}

/**
 * Aged oak / timber grain with layered fibers, knots, and plank seams.
 */
export function getOakTexture(w = 256, h = 128, { seed = 919, force = false } = {}) {
  if (!force && !isIlluminated()) return null;
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  const key = `oak:${iw}x${ih}:${seed}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = makeCanvas(iw, ih);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(seed);
  const base = ctx.createLinearGradient(0, 0, 0, ih);
  base.addColorStop(0, '#5a3b22');
  base.addColorStop(0.5, '#462c18');
  base.addColorStop(1, '#2c1a0e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, iw, ih);

  // Layered wood fibers
  const lines = Math.round(ih * 0.9);
  for (let i = 0; i < lines; i++) {
    const y0 = (i / lines) * ih;
    const dark = rng() > 0.45;
    ctx.strokeStyle = dark
      ? `rgba(18, 9, 4, ${(0.12 + rng() * 0.2).toFixed(3)})`
      : `rgba(148, 102, 58, ${(0.06 + rng() * 0.1).toFixed(3)})`;
    ctx.lineWidth = 0.7 + rng() * 1.1;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    const wave = (rng() - 0.5) * 3.8;
    ctx.bezierCurveTo(iw * 0.33, y0 + wave, iw * 0.66, y0 - wave * 0.7, iw, y0 + (rng() - 0.5) * 2);
    ctx.stroke();
  }

  // Subtle wood knots
  const knots = 2 + Math.floor(rng() * 2);
  for (let k = 0; k < knots; k++) {
    const kx = iw * (0.15 + rng() * 0.7);
    const ky = ih * (0.2 + rng() * 0.6);
    const kr = 4 + rng() * 6;
    for (let r = 1; r <= 3; r++) {
      ctx.strokeStyle = `rgba(22, 11, 5, ${(0.24 / r).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * r * 0.9, kr * r * 0.38, (rng() - 0.5) * 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Subtle warm edge wear
  const wear = ctx.createLinearGradient(0, 0, 0, ih);
  wear.addColorStop(0, 'rgba(232, 188, 128, 0.12)');
  wear.addColorStop(0.18, 'rgba(0,0,0,0)');
  wear.addColorStop(0.84, 'rgba(0,0,0,0)');
  wear.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, iw, ih);

  cache.set(key, canvas);
  return canvas;
}

/**
 * Vellum / parchment fiber tile with warm organic speckle & faint edge darkening.
 */
export function getVellumTexture(w = 220, h = 220, { seed = 313, force = false } = {}) {
  if (!force && !isIlluminated()) return null;
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  const key = `vellum:${iw}x${ih}:${seed}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = makeCanvas(iw, ih);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(seed);
  ctx.fillStyle = 'rgba(238, 214, 168, 0.04)';
  ctx.fillRect(0, 0, iw, ih);

  // Subtle fiber streaks
  for (let i = 0; i < 65; i++) {
    const x = rng() * iw;
    const y = rng() * ih;
    const len = 10 + rng() * 28;
    const ang = (rng() - 0.5) * Math.PI;
    ctx.strokeStyle = rng() > 0.5
      ? `rgba(246, 224, 178, ${(0.02 + rng() * 0.03).toFixed(3)})`
      : `rgba(74, 52, 28, ${(0.03 + rng() * 0.04).toFixed(3)})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Organic mineral speckles
  for (let i = 0; i < 180; i++) {
    const px = rng() * iw;
    const py = rng() * ih;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(92, 66, 36, 0.04)' : 'rgba(255, 240, 204, 0.03)';
    ctx.fillRect(px, py, 1.3, 1.3);
  }

  cache.set(key, canvas);
  return canvas;
}

/**
 * Hammered bronze / forged iron directional sheen & micro-pitting.
 */
export function getMetalTexture(w = 128, h = 128, { tone = 'bronze', seed = 773, force = false } = {}) {
  if (!force && !isIlluminated()) return null;
  const iw = Math.max(1, Math.round(w));
  const ih = Math.max(1, Math.round(h));
  const key = `metal:${tone}:${iw}x${ih}:${seed}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = makeCanvas(iw, ih);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(seed);
  const g = ctx.createLinearGradient(0, 0, iw, ih);
  if (tone === 'iron') {
    g.addColorStop(0, '#444148');
    g.addColorStop(0.5, '#252328');
    g.addColorStop(1, '#141316');
  } else {
    g.addColorStop(0, '#dfb868');
    g.addColorStop(0.5, '#9d7432');
    g.addColorStop(1, '#4c3514');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, iw, ih);

  // Hammered dimples / micro-pitting
  for (let i = 0; i < 90; i++) {
    const px = rng() * iw;
    const py = rng() * ih;
    const r = 1.5 + rng() * 3.5;
    ctx.fillStyle = rng() > 0.5
      ? `rgba(255, 240, 200, ${(0.04 + rng() * 0.05).toFixed(3)})`
      : `rgba(0, 0, 0, ${(0.08 + rng() * 0.1).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  cache.set(key, canvas);
  return canvas;
}

/**
 * Low-opacity film / stone grain composite tile.
 */
export function getGrainOverlay(size = 160, { seed = 521, force = false } = {}) {
  if (!force && !isIlluminated()) return null;
  const s = Math.max(32, Math.round(size));
  const key = `grain:${s}:${seed}`;
  if (cache.has(key)) return cache.get(key);

  const canvas = makeCanvas(s, s);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(seed);
  const count = Math.round(s * s * 0.16);
  for (let i = 0; i < count; i++) {
    const px = rng() * s;
    const py = rng() * s;
    ctx.fillStyle = rng() > 0.5
      ? `rgba(255, 240, 210, ${(0.02 + rng() * 0.025).toFixed(3)})`
      : `rgba(0, 0, 0, ${(0.03 + rng() * 0.04).toFixed(3)})`;
    ctx.fillRect(px, py, 1, 1);
  }

  cache.set(key, canvas);
  return canvas;
}

/* ------------------------------------------------------------
 * REAL CC0 WEBP TEXTURE LOADER (Lazy, Illuminated Mode Only)
 * Gracefully falls back to procedural helpers above if missing.
 * ------------------------------------------------------------ */
export const ILLUM_ASSET_PATHS = {
  stone: './assets/illuminated/stone-wall.webp',
  oak: './assets/illuminated/aged-oak.webp',
  parchment: './assets/illuminated/parchment.webp',
  metal: './assets/illuminated/forged-metal.webp'
};

const loadedImages = {};
const failedImages = new Set();
let loadStarted = false;
const readyCallbacks = [];

export function getLoadedTextureImage(key) {
  if (!isIlluminated()) return null;
  const img = loadedImages[key];
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function hasFailedTexture(key) {
  return failedImages.has(key);
}

export function loadIlluminatedImages(onReady) {
  if (!isIlluminated()) return false;
  if (typeof onReady === 'function') readyCallbacks.push(onReady);
  if (typeof Image === 'undefined') return false;
  if (loadStarted) {
    if (Object.keys(loadedImages).length > 0 && typeof onReady === 'function') {
      try { onReady(loadedImages); } catch (e) {}
    }
    return true;
  }
  loadStarted = true;

  Object.entries(ILLUM_ASSET_PATHS).forEach(([key, src]) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedImages[key] = img;
      readyCallbacks.forEach(fn => {
        try { fn(loadedImages); } catch (e) {}
      });
    };
    img.onerror = () => {
      failedImages.add(key);
    };
    img.src = src;
  });
  return true;
}

/* ------------------------------------------------------------
 * TRANSPARENT PROP CUTOUTS (Lazy, Illuminated Mode Only)
 * Gracefully falls back to existing canvas/SVG props if missing.
 * ------------------------------------------------------------ */
export const ILLUM_PROP_PATHS = {
  harp: './assets/illuminated/props/harp.webp',
  kettle: './assets/illuminated/props/kettle.webp',
  mug: './assets/illuminated/props/mug.webp',
  celticCross: './assets/illuminated/props/celtic-cross.webp',
  taperCandle: './assets/illuminated/props/taper-candle.webp',
  quillInkwell: './assets/illuminated/props/quill-inkwell.webp'
};

const loadedProps = {};
const failedProps = new Set();
let propsLoadStarted = false;
const propReadyCallbacks = [];

export function getLoadedPropImage(key) {
  if (!isIlluminated()) return null;
  const img = loadedProps[key];
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

export function loadIlluminatedProps(onReady) {
  if (!isIlluminated()) return false;
  if (typeof onReady === 'function') propReadyCallbacks.push(onReady);
  if (typeof Image === 'undefined') return false;
  if (propsLoadStarted) {
    if (Object.keys(loadedProps).length > 0 && typeof onReady === 'function') {
      try { onReady(loadedProps); } catch (e) {}
    }
    return true;
  }
  propsLoadStarted = true;

  Object.entries(ILLUM_PROP_PATHS).forEach(([key, src]) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedProps[key] = img;
      propReadyCallbacks.forEach(fn => {
        try { fn(loadedProps); } catch (e) {}
      });
    };
    img.onerror = () => {
      failedProps.add(key);
    };
    img.src = src;
  });
  return true;
}
