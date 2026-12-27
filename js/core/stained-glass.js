/* ============================================================
 * ABBEY OF LIGHT — SHARED ANTIQUE STAINED-GLASS PIPELINE
 * Reusable mottled/hand-blown glass, backlit translucency,
 * 3D oxidized-lead cames, iron saddle bars & stone embrasures.
 * Strictly used in Illuminated Mode (zero external requests).
 * ============================================================ */

export const LEAD_DARK = '#141316';
export const LEAD_MID = '#242225';
export const LEAD_HI = 'rgba(255, 234, 192, 0.26)';

let cachedMottleTile = null;

function hash2(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates (once) a cached offscreen mottled/hand-blown glass tile
 * with streaky swirls, uneven thickness washes, and tiny seed bubbles.
 */
export function getMottleTile(size = 256) {
  if (cachedMottleTile) return cachedMottleTile;
  if (typeof document === 'undefined') return null;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Neutral mid-gray base for soft-light/overlay compositing
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Soft hand-blown thickness variations (organic mottling clouds)
  for (let i = 0; i < 42; i++) {
    const x = hash2(i * 3.1) * size;
    const y = hash2(i * 5.7) * size;
    const r = 18 + hash2(i * 7.3) * 44;
    const bright = i % 2 === 0;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, bright ? 'rgba(255,248,228,0.22)' : 'rgba(18,16,22,0.24)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Streaky hand-drawn antique glass swirls
  ctx.lineCap = 'round';
  for (let s = 0; s < 26; s++) {
    const y0 = hash2(s * 11.3) * size;
    const amp = 6 + hash2(s * 13.7) * 14;
    ctx.strokeStyle = s % 2 === 0 ? 'rgba(255,244,216,0.10)' : 'rgba(14,12,18,0.12)';
    ctx.lineWidth = 1.5 + hash2(s * 17.1) * 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(
      size * 0.33, y0 + (s % 2 === 0 ? amp : -amp),
      size * 0.66, y0 + (s % 2 === 0 ? -amp : amp),
      size, y0
    );
    ctx.stroke();
  }

  // Tiny air-bubble / seed specks
  for (let b = 0; b < 110; b++) {
    const bx = hash2(b * 19.3) * size;
    const by = hash2(b * 23.9) * size;
    const br = 0.5 + hash2(b * 29.1) * 1.3;
    ctx.fillStyle = b % 3 === 0 ? 'rgba(255,250,235,0.28)' : 'rgba(20,16,24,0.22)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  cachedMottleTile = c;
  return c;
}

/**
 * Shared canvas compositor pass turning flat stained-glass artwork into
 * backlit antique leaded glass with mottling, seeds, diagonal sheen,
 * 3D beveled lead cames, and optional iron saddle bars.
 */
export function applyAntiqueGlassPass(ctx, w, h, opts = {}) {
  const {
    tintHex = '#e0a826',
    tintSec = '#244b8f',
    warm = true,
    circular = false,
    seed = 1,
    saddleBars = true,
    outerLead = true,
    glowStrength = 0.24
  } = opts;

  const cx = w / 2;
  const cy = h / 2;
  const rMax = Math.min(w, h) / 2;

  ctx.save();
  if (circular) {
    ctx.beginPath();
    ctx.arc(cx, cy, rMax, 0, Math.PI * 2);
    ctx.clip();
  }

  // 1. Hand-blown mottled/streaky glass texture pass
  const tile = getMottleTile(256);
  if (tile) {
    const ox = Math.floor(hash2(seed * 4.1) * 128);
    const oy = Math.floor(hash2(seed * 6.3) * 128);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.55;
    for (let tx = -ox; tx < w; tx += tile.width) {
      for (let ty = -oy; ty < h; ty += tile.height) {
        ctx.drawImage(tile, tx, ty);
      }
    }
    ctx.restore();
  }

  // 2. Backlit radial translucency & edge falloff
  const centerCol = warm
    ? `rgba(255, 232, 166, ${glowStrength.toFixed(2)})`
    : `rgba(196, 224, 255, ${(glowStrength * 0.86).toFixed(2)})`;
  const rad = ctx.createRadialGradient(cx, cy * 0.92, rMax * 0.08, cx, cy, rMax * 1.12);
  rad.addColorStop(0, centerCol);
  rad.addColorStop(0.56, `${tintHex}1f`);
  rad.addColorStop(0.84, `${tintSec}1a`);
  rad.addColorStop(1, 'rgba(6, 4, 10, 0.58)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // 3. Subtle diagonal glass sheen / specular refraction
  const sheen = ctx.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255, 248, 226, 0.08)');
  sheen.addColorStop(0.32, 'rgba(255, 248, 226, 0.0)');
  sheen.addColorStop(0.46, 'rgba(255, 248, 226, 0.11)');
  sheen.addColorStop(0.56, 'rgba(255, 248, 226, 0.0)');
  sheen.addColorStop(1, 'rgba(8, 6, 12, 0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // 4. Deterministic seed/bubble highlights
  ctx.fillStyle = 'rgba(255, 248, 228, 0.11)';
  const seedCount = Math.min(140, Math.round((w * h) / 420));
  for (let i = 0; i < seedCount; i++) {
    const sx = (hash2(seed * 19 + i * 7.3) * (w - 14)) + 7;
    const sy = (hash2(seed * 31 + i * 11.1) * (h - 14)) + 7;
    const sr = (i % 5 === 0) ? 1.35 : 0.78;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Horizontal iron saddle bars (subtle dark structural bars with top rim highlight)
  if (saddleBars) {
    const fracs = circular ? [0.34, 0.66] : [0.25, 0.5, 0.75];
    fracs.forEach(f => {
      const y = Math.round(h * f);
      ctx.fillStyle = 'rgba(10, 8, 12, 0.34)';
      ctx.fillRect(0, y + 2, w, 3);
      ctx.fillStyle = LEAD_DARK;
      ctx.fillRect(0, y - 1.5, w, 3);
      ctx.fillStyle = LEAD_HI;
      ctx.fillRect(0, y - 1.5, w, 0.8);
    });
  }

  // 6. Outer beveled oxidized-lead frame & cusp shadow
  if (outerLead) {
    if (circular) {
      ctx.strokeStyle = LEAD_DARK;
      ctx.lineWidth = Math.max(5, Math.round(w * 0.03));
      ctx.beginPath();
      ctx.arc(cx, cy, rMax - 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = LEAD_HI;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rMax - 6.5, 0, Math.PI * 2);
      ctx.stroke();

      // Lead-came cusp notches around outer fillet
      ctx.strokeStyle = 'rgba(20, 19, 22, 0.90)';
      ctx.lineWidth = Math.max(2, w * 0.011);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const r0 = rMax * 0.89;
        const r1 = rMax * 0.99;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    } else {
      const bw = Math.max(6, Math.round(w * 0.025));
      ctx.strokeStyle = LEAD_DARK;
      ctx.lineWidth = bw;
      ctx.strokeRect(bw / 2, bw / 2, w - bw, h - bw);
      ctx.strokeStyle = LEAD_HI;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bw + 0.5, bw + 0.5, w - bw * 2 - 1, h - bw * 2 - 1);
    }
  }

  ctx.restore();
}

/**
 * Shared SVG <defs> for antique mottled glass, backlit glow,
 * beveled lead rim, and stone embrasure pattern.
 */
export function buildSvgGlassDefs({ tintHex, tintSec, sColor, skyTop, litRatio = 0.5, prefix = 'chapel' }) {
  const hNow = new Date().getHours();
  const warmHour = (hNow >= 5 && hNow <= 9) || (hNow >= 16 && hNow <= 20);
  const centerGlow = warmHour ? '#fff0c4' : '#dceaff';
  const bloomOp = (0.18 + litRatio * 0.24).toFixed(2);
  return `<defs>
 <pattern id="${prefix}StoneEmb" patternUnits="userSpaceOnUse" width="120" height="120">
 <image href="./assets/illuminated/stone-wall.webp" x="0" y="0" width="120" height="120" preserveAspectRatio="xMidYMid slice" />
 </pattern>
 <filter id="${prefix}AntiqueGlass" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.065 0.09" numOctaves="3" seed="17" result="mottle" />
 <feColorMatrix in="mottle" type="matrix" values="0.28 0 0 0 0.72  0 0.26 0 0 0.70  0 0 0.24 0 0.68  0 0 0 1 0" result="tintedMottle" />
 <feBlend in="SourceGraphic" in2="tintedMottle" mode="multiply" result="marbled" />
 <feComponentTransfer in="marbled" result="lifted">
 <feFuncR type="linear" slope="1.14" intercept="0.02" />
 <feFuncG type="linear" slope="1.12" intercept="0.015" />
 <feFuncB type="linear" slope="1.10" intercept="0.01" />
 </feComponentTransfer>
 </filter>
 <radialGradient id="${prefix}BacklitGlow" cx="50%" cy="46%" r="54%">
 <stop offset="0%" stop-color="${centerGlow}" stop-opacity="${bloomOp}" />
 <stop offset="52%" stop-color="${tintHex}" stop-opacity="0.14" />
 <stop offset="86%" stop-color="${tintSec}" stop-opacity="0.16" />
 <stop offset="100%" stop-color="#0a0810" stop-opacity="0.58" />
 </radialGradient>
 <radialGradient id="${prefix}PaneRim" cx="50%" cy="50%" r="50%">
 <stop offset="78%" stop-color="rgba(0,0,0,0)" />
 <stop offset="94%" stop-color="rgba(8,6,12,0.44)" />
 <stop offset="100%" stop-color="rgba(4,3,8,0.82)" />
 </radialGradient>
 <linearGradient id="${prefix}Sheen" x1="0%" y1="0%" x2="100%" y2="100%">
 <stop offset="0%" stop-color="rgba(255,248,226,0.08)" />
 <stop offset="38%" stop-color="rgba(255,248,226,0)" />
 <stop offset="50%" stop-color="rgba(255,248,226,0.10)" />
 <stop offset="60%" stop-color="rgba(255,248,226,0)" />
 <stop offset="100%" stop-color="rgba(8,6,12,0.18)" />
 </linearGradient>
 <clipPath id="${prefix}GlassClip"><circle cx="110" cy="110" r="93" /></clipPath>
 <radialGradient id="${prefix}RoseBg" cx="50%" cy="50%" r="50%">
 <stop offset="0%" stop-color="#fff0bd" />
 <stop offset="52%" stop-color="${sColor}" />
 <stop offset="100%" stop-color="${skyTop}" />
 </radialGradient>
 <linearGradient id="${prefix}LiveSkyG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${skyTop}" />
 <stop offset="55%" stop-color="${tintSec}" />
 <stop offset="100%" stop-color="${sColor}" />
 </linearGradient>
 <clipPath id="${prefix}LiveClip"><circle cx="110" cy="110" r="93" /></clipPath>
 </defs>`;
}

export function buildSvgSeedOverlay({ cx = 110, cy = 110, radius = 89, count = 48, clipId = 'chapelGlassClip' } = {}) {
  let seeds = '';
  for (let i = 0; i < count; i++) {
    const ang = (i * 137.5) * Math.PI / 180;
    const rad = Math.sqrt((i + 0.5) / count) * radius;
    const sx = (cx + Math.cos(ang) * rad).toFixed(1);
    const sy = (cy + Math.sin(ang) * rad).toFixed(1);
    const r = (0.55 + (i % 3) * 0.42).toFixed(2);
    const op = (0.10 + (i % 4) * 0.05).toFixed(2);
    seeds += `<circle cx="${sx}" cy="${sy}" r="${r}" fill="#fff7e2" fill-opacity="${op}" />`;
  }
  return `<g clip-path="url(#${clipId})" pointer-events="none">${seeds}</g>`;
}

export function buildSvgStoneEmbrasure(prefix = 'chapel') {
  return `<g pointer-events="none">
 <circle cx="110" cy="110" r="103" fill="none" stroke="url(#${prefix}StoneEmb)" stroke-width="14" />
 <circle cx="110" cy="110" r="103" fill="none" stroke="rgba(10,8,10,0.58)" stroke-width="14" />
 <circle cx="110" cy="110" r="108.5" fill="none" stroke="rgba(220,180,104,0.22)" stroke-width="1.2" />
 <circle cx="110" cy="110" r="94.5" fill="none" stroke="${LEAD_DARK}" stroke-width="5.2" />
 <circle cx="110" cy="110" r="96.2" fill="none" stroke="${LEAD_HI}" stroke-width="0.9" />
 <circle cx="110" cy="110" r="92.8" fill="none" stroke="rgba(6,4,8,0.72)" stroke-width="1.6" />
 </g>`;
}
