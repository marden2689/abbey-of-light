import { onEnter } from '../core/nav.js';
import { isChimesEnabled, getActiveBellProfile, synthesizeBell } from '../core/audio.js';
import { ROSARY_PRAYERS, MYSTERY_SETS, getTodaysMysteryKey } from '../data/rosary-data.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { emitGardenEvent } from '../core/garden-events.js';

function playRosaryBell(strength = 0.45) {
  if (!isChimesEnabled()) return;
  try {
    synthesizeBell(getActiveBellProfile(), strength, null, 3.6);
  } catch (e) {}
}

function buildFullSequence(setKey) {
  const set = MYSTERY_SETS[setKey] || MYSTERY_SETS.joyful;
  const steps = [];

  // 1. Bottom Celtic cross: Sign of the Cross + Apostles' Creed
  steps.push({ kind: 'cross', eyebrow: 'Opening · Celtic Cross', title: ROSARY_PRAYERS.signOfCross.title, text: ROSARY_PRAYERS.signOfCross.text, chime: 'start', anchor: 'cross', phase: 'opening' });
  steps.push({ kind: 'cross', eyebrow: 'Opening · Celtic Cross', title: ROSARY_PRAYERS.apostlesCreed.title, text: ROSARY_PRAYERS.apostlesCreed.text, anchor: 'cross', phase: 'opening' });

  // 2. First large stem bead: Our Father
  steps.push({ kind: 'large', eyebrow: 'Opening · Stem Bead', title: ROSARY_PRAYERS.ourFather.title, text: ROSARY_PRAYERS.ourFather.text, anchor: 'stem-of', phase: 'opening' });

  // 3. Three small stem beads: Hail Mary x 3
  for (let h = 1; h <= 3; h++) {
    steps.push({
      kind: 'small',
      eyebrow: `Opening · Faith, Hope & Charity (${h}/3)`,
      title: `Hail Mary (${h} of 3)`,
      text: ROSARY_PRAYERS.hailMary.text,
      anchor: `stem-hm-${h}`,
      phase: 'opening'
    });
  }

  // 4. Stem-to-center link: Glory Be
  steps.push({ kind: 'large', eyebrow: 'Opening · Stem Link', title: ROSARY_PRAYERS.gloryBe.title, text: ROSARY_PRAYERS.gloryBe.text, anchor: 'stem-glory', phase: 'opening' });

  // 5–6. Centerpiece (Mystery 1 + Our Father) then Crown Decades 1–5 around oval (NO Fatima prayer)
  // Crown slot mapping (clockwise from bottom centerpiece):
  //   Decade 1 HMs: slots 1..10,  Divider 1 (Glory Be, then M2 + OF): slot 11
  //   Decade 2 HMs: slots 12..21, Divider 2 (Glory Be, then M3 + OF): slot 22
  //   Decade 3 HMs: slots 23..32, Divider 3 (Glory Be, then M4 + OF): slot 33
  //   Decade 4 HMs: slots 34..43, Divider 4 (Glory Be, then M5 + OF): slot 44
  //   Decade 5 HMs: slots 45..54, then return to centerpiece (Glory Be + Closing)
  set.mysteries.forEach((m, dIdx) => {
    const decNum = dIdx + 1;
    const decLabel = `${set.name} · Decade ${decNum} of 5`;
    const isFirst = dIdx === 0;
    const dividerSlot = dIdx * 11; // 11, 22, 33, 44 for decades 2..5
    const startAnchor = isFirst ? 'centerpiece' : 'crown';

    steps.push({
      kind: 'large',
      eyebrow: isFirst ? `${decLabel} · Centerpiece` : `${decLabel} · Divider Bead`,
      title: `${decNum}. ${m.title}`,
      fruit: `${m.fruit} — ${m.cue}`,
      text: ROSARY_PRAYERS.ourFather.text,
      chime: 'decade',
      anchor: startAnchor,
      beadSlot: isFirst ? 0 : dividerSlot,
      phase: 'crown'
    });

    const firstHmSlot = dIdx * 11 + 1;
    for (let b = 1; b <= 10; b++) {
      steps.push({
        kind: 'small',
        eyebrow: `${decLabel} · Bead ${b}/10`,
        title: `Hail Mary (${b} of 10)`,
        fruit: `${m.title} · ${m.fruit}`,
        text: ROSARY_PRAYERS.hailMary.text,
        anchor: 'crown',
        beadSlot: firstHmSlot + (b - 1),
        phase: 'crown'
      });
    }

    // Glory Be on the inter-decade divider bead (or centerpiece after Decade 5)
    const isLast = dIdx === 4;
    const nextDividerSlot = (dIdx + 1) * 11;
    steps.push({
      kind: 'large',
      eyebrow: isLast ? `${decLabel} · Centerpiece` : `${decLabel} · Divider Bead`,
      title: ROSARY_PRAYERS.gloryBe.title,
      fruit: m.title,
      text: ROSARY_PRAYERS.gloryBe.text,
      anchor: isLast ? 'centerpiece' : 'crown',
      beadSlot: isLast ? 55 : nextDividerSlot,
      phase: isLast ? 'closing' : 'crown'
    });
  });

  // 7. Closing: Hail Holy Queen + Concluding Prayer at centerpiece, final Sign of the Cross on bottom Celtic cross
  steps.push({ kind: 'medallion', eyebrow: 'Closing · Centerpiece', title: ROSARY_PRAYERS.hailHolyQueen.title, text: ROSARY_PRAYERS.hailHolyQueen.text, chime: 'decade', anchor: 'centerpiece', beadSlot: 55, phase: 'closing' });
  steps.push({ kind: 'medallion', eyebrow: 'Closing · Centerpiece', title: ROSARY_PRAYERS.concluding.title, text: ROSARY_PRAYERS.concluding.text, anchor: 'centerpiece', beadSlot: 55, phase: 'closing' });
  steps.push({ kind: 'cross', eyebrow: 'Closing · Celtic Cross', title: ROSARY_PRAYERS.signOfCross.title, text: ROSARY_PRAYERS.signOfCross.text, chime: 'end', anchor: 'cross', beadSlot: 56, phase: 'closing' });

  return steps;
}

function buildPenalSequence(penalChoice) {
  const isQuiet = !penalChoice || penalChoice === 'quiet';
  let heading = 'Quiet Decade';
  let fruit = 'Open contemplation — unhurried silence across ten beads.';
  if (!isQuiet) {
    const [setKey, idxStr] = penalChoice.split(':');
    const set = MYSTERY_SETS[setKey];
    const m = set && set.mysteries[Number(idxStr)];
    if (m) {
      heading = m.title;
      fruit = `${set.name} · ${m.fruit} — ${m.cue}`;
    }
  }

  const steps = [];
  // 1. Bottom Celtic cross: Sign of the Cross
  steps.push({
    kind: 'cross',
    eyebrow: 'An Paidrín Beag · Celtic Cross',
    title: ROSARY_PRAYERS.signOfCross.title,
    text: ROSARY_PRAYERS.signOfCross.text,
    chime: 'start',
    penalAnchor: 'cross',
    penalIdx: 0
  });
  // 2. Opening bead above cross: announce chosen decade/Mystery (or quiet-decade note) + Our Father
  steps.push({
    kind: 'large',
    eyebrow: isQuiet ? 'An Paidrín Beag · Quiet Intention' : 'An Paidrín Beag · Announce & Our Father',
    title: heading,
    fruit,
    text: isQuiet
      ? `${ROSARY_PRAYERS.quietDecade.text}\n\n${ROSARY_PRAYERS.ourFather.text}`
      : ROSARY_PRAYERS.ourFather.text,
    penalAnchor: 'opener',
    penalIdx: 1
  });
  // 3. 10 Hail Mary beads along the resting curved strand
  for (let b = 1; b <= 10; b++) {
    steps.push({
      kind: 'small',
      eyebrow: `An Paidrín Beag · Bead ${b} of 10`,
      title: `Hail Mary (${b} of 10)`,
      fruit: heading,
      text: isQuiet ? ROSARY_PRAYERS.quietDecade.text : ROSARY_PRAYERS.hailMary.text,
      penalAnchor: 'ring',
      ringIdx: b,
      penalIdx: b + 1
    });
  }
  // 4. Glory Be (upper-left thumb ring) & Closing Sign of the Cross (bottom Celtic cross) — no Fatima prayer
  steps.push({
    kind: 'large',
    eyebrow: 'An Paidrín Beag · Thumb Ring · Closing',
    title: ROSARY_PRAYERS.gloryBe.title,
    fruit: heading,
    text: ROSARY_PRAYERS.gloryBe.text,
    penalAnchor: 'thumb-ring',
    penalIdx: 12
  });
  steps.push({
    kind: 'cross',
    eyebrow: 'An Paidrín Beag · Celtic Cross',
    title: ROSARY_PRAYERS.signOfCross.title,
    text: ROSARY_PRAYERS.signOfCross.text,
    chime: 'end',
    penalAnchor: 'cross',
    penalIdx: 13
  });
  return steps;
}

const SHARED_ROSARY_DEFS = `
  <radialGradient id="rosaryActiveAura" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#fff0b8" stop-opacity="0.46" />
    <stop offset="38%" stop-color="#f2bd52" stop-opacity="0.22" />
    <stop offset="72%" stop-color="#d49228" stop-opacity="0.06" />
    <stop offset="100%" stop-color="#d49228" stop-opacity="0" />
  </radialGradient>
  <linearGradient id="penalRingMetalIllum" x1="15%" y1="10%" x2="85%" y2="90%">
    <stop offset="0%" stop-color="#e3cfa0" />
    <stop offset="28%" stop-color="#9e7f52" />
    <stop offset="62%" stop-color="#5d4c36" />
    <stop offset="100%" stop-color="#2a2219" />
  </linearGradient>
  <linearGradient id="penalRingMetalClassic" x1="15%" y1="10%" x2="85%" y2="90%">
    <stop offset="0%" stop-color="#e6cc86" />
    <stop offset="45%" stop-color="#a8884f" />
    <stop offset="100%" stop-color="#59462d" />
  </linearGradient>
  <linearGradient id="penalRingActive" x1="15%" y1="10%" x2="85%" y2="90%">
    <stop offset="0%" stop-color="#fff4c4" />
    <stop offset="48%" stop-color="#e5b34c" />
    <stop offset="100%" stop-color="#8b6220" />
  </linearGradient>
  <filter id="rosaryDropShadow" x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy="2.2" stdDeviation="2.2" flood-color="#050304" flood-opacity="0.62" />
  </filter>
  <filter id="rosaryActiveShadow" x="-60%" y="-60%" width="220%" height="220%">
    <feDropShadow dx="0" dy="0" stdDeviation="4.2" flood-color="#f7ca62" flood-opacity="0.62" />
    <feDropShadow dx="0" dy="1.8" stdDeviation="2" flood-color="#080506" flood-opacity="0.5" />
  </filter>
`;

const ILLUM_ROSARY_DEFS = `
  <radialGradient id="beadOlive" cx="35%" cy="30%" r="68%">
    <stop offset="0%" stop-color="#8b6944" />
    <stop offset="45%" stop-color="#4e3722" />
    <stop offset="100%" stop-color="#1e140d" />
  </radialGradient>
  <radialGradient id="beadBrass" cx="35%" cy="30%" r="68%">
    <stop offset="0%" stop-color="#e8c87a" />
    <stop offset="50%" stop-color="#9c7532" />
    <stop offset="100%" stop-color="#3b2810" />
  </radialGradient>
  <radialGradient id="beadDone" cx="34%" cy="28%" r="70%">
    <stop offset="0%" stop-color="#fae092" />
    <stop offset="52%" stop-color="#c99334" />
    <stop offset="100%" stop-color="#5c3e12" />
  </radialGradient>
  <linearGradient id="celticBrassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#f0d58a" />
    <stop offset="48%" stop-color="#b48336" />
    <stop offset="100%" stop-color="#5c3e16" />
  </linearGradient>
`;

const ROSARY_ILLUM_SPRITES = {
  cross: './assets/illuminated/rosary/rosary_cross.webp',
  ave: './assets/illuminated/rosary/rosary_bead_ave.webp',
  pater: './assets/illuminated/rosary/rosary_bead_pater.webp',
  active: './assets/illuminated/rosary/rosary_bead_active.webp'
};

// Measured opaque bounding-box fill ratios inside each 256x256 .webp sprite
// so rendered diameters match true physical bead/cross geometry across modes.
const SPRITE_FILL = {
  ave: 0.605,
  pater: 0.50,
  active: 0.55,
  crossH: 0.723,
  crossBailTop: 0.141
};

function buildRosaryBeadSvg(cx, cy, r, role, active, done, illum, classicFill, stroke, sw, capAngleDeg = 0) {
  const aura = active
    ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 2.15).toFixed(1)}" fill="url(#rosaryActiveAura)" pointer-events="none" />`
    : '';
  const filterAttr = active ? ' filter="url(#rosaryActiveShadow)"' : ' filter="url(#rosaryDropShadow)"';

  if (!illum) {
    const sheen = active ? '#fff8df' : (done ? '#fce39c' : 'rgba(255,244,214,0.38)');
    return `<g>${aura}<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${classicFill}" stroke="${stroke}" stroke-width="${sw}"${filterAttr} /><circle cx="${(cx - r * 0.28).toFixed(1)}" cy="${(cy - r * 0.3).toFixed(1)}" r="${Math.max(1.2, r * 0.22).toFixed(1)}" fill="${sheen}" opacity="${active ? '0.68' : '0.45'}" pointer-events="none" /></g>`;
  }

  const spriteKey = active ? 'active' : (role === 'pater' ? 'pater' : 'ave');
  const sprite = ROSARY_ILLUM_SPRITES[spriteKey];
  const size = (r * 2) / SPRITE_FILL[spriteKey];
  const doneRing = (!active && done)
    ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 1.1).toFixed(1)}" fill="none" stroke="rgba(244,205,112,0.58)" stroke-width="1.3" pointer-events="none" />`
    : '';
  const opacity = (!active && !done) ? '0.96' : '1';
  const rotateAttr = Math.abs(capAngleDeg) > 0.05
    ? ` transform="rotate(${capAngleDeg.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})"`
    : '';
  return `<g opacity="${opacity}">${aura}${doneRing}<image href="${sprite}" x="${(cx - size / 2).toFixed(1)}" y="${(cy - size / 2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet"${rotateAttr}${filterAttr} /></g>`;
}

// targetHeight = visible height from top bail to cross foot (same scale in Classic & Illuminated)
function buildCelticCrossSvg(cx, bailTopY, targetHeight = 102, active = false, illum = false) {
  const aura = active
    ? `<ellipse cx="${cx}" cy="${(bailTopY + targetHeight * 0.44).toFixed(1)}" rx="${(targetHeight * 0.56).toFixed(1)}" ry="${(targetHeight * 0.62).toFixed(1)}" fill="url(#rosaryActiveAura)" pointer-events="none" />`
    : '';
  const filterAttr = active ? ' filter="url(#rosaryActiveShadow)"' : ' filter="url(#rosaryDropShadow)"';

  if (illum) {
    const size = targetHeight / SPRITE_FILL.crossH;
    const imgY = bailTopY - size * SPRITE_FILL.crossBailTop;
    return `<g>${aura}<image href="${ROSARY_ILLUM_SPRITES.cross}" x="${(cx - size / 2).toFixed(1)}" y="${imgY.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet"${filterAttr} /></g>`;
  }

  const sc = targetHeight / 52;
  const fill = active ? '#fae08a' : '#c99b4d';
  const stroke = active ? '#fff6d6' : '#241b13';
  const inner = active ? '#fff7d4' : '#7f5b22';
  return `<g>${aura}<g transform="translate(${cx}, ${bailTopY}) scale(${sc.toFixed(3)})"${filterAttr}>
    <circle cx="0" cy="3.2" r="2.8" fill="none" stroke="${fill}" stroke-width="1.6" />
    <circle cx="0" cy="21" r="12.2" fill="none" stroke="${fill}" stroke-width="3.9" />
    <circle cx="0" cy="21" r="12.2" fill="none" stroke="${stroke}" stroke-width="0.9" />
    <path d="M-4.3 6.5 L4.3 6.5 L5.6 51.5 Q0 52.8 -5.6 51.5 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.15" />
    <path d="M-17 16.4 L17 16.4 Q18 21 17 25.6 L-17 25.6 Q-18 21 -17 16.4 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.15" />
    <circle cx="0" cy="21" r="3.8" fill="${inner}" stroke="${stroke}" stroke-width="0.8" />
    <circle cx="0" cy="21" r="1.4" fill="${active ? '#fffdf0' : '#d8b26a'}" />
  </g></g>`;
}

// Build a weathered metallic bronze/pewter thumb/finger ring for An Paidrín Beag (upper-left)
function buildThumbRingSvg(cx, cy, rOuter, rInner, bailX, bailY, active, done, illum) {
  const rMid = (rOuter + rInner) / 2;
  const thick = rOuter - rInner;
  const aura = active
    ? `<circle cx="${cx}" cy="${cy}" r="${(rOuter * 1.85).toFixed(1)}" fill="url(#rosaryActiveAura)" pointer-events="none" />`
    : '';
  const filterAttr = active ? ' filter="url(#rosaryActiveShadow)"' : ' filter="url(#rosaryDropShadow)"';
  const strokeGrad = active
    ? 'url(#penalRingActive)'
    : (illum ? 'url(#penalRingMetalIllum)' : 'url(#penalRingMetalClassic)');
  const edgeCol = active ? '#fff3c4' : (done ? 'rgba(244,205,112,0.72)' : 'rgba(24,18,12,0.88)');
  const hiCol = active ? 'rgba(255,252,235,0.72)' : 'rgba(255,232,178,0.34)';

  return `<g>${aura}
    <g${filterAttr}>
      <circle cx="${cx}" cy="${cy}" r="${rMid.toFixed(1)}" fill="none" stroke="${strokeGrad}" stroke-width="${thick.toFixed(1)}" />
      <circle cx="${cx}" cy="${cy}" r="${rOuter.toFixed(1)}" fill="none" stroke="${edgeCol}" stroke-width="${active ? '1.8' : '1.15'}" />
      <circle cx="${cx}" cy="${cy}" r="${rInner.toFixed(1)}" fill="none" stroke="rgba(22,16,11,0.82)" stroke-width="1.2" />
      <path d="M ${(cx - rMid * 0.82).toFixed(1)} ${(cy - rMid * 0.56).toFixed(1)} A ${rMid.toFixed(1)} ${rMid.toFixed(1)} 0 0 1 ${(cx + rMid * 0.35).toFixed(1)} ${(cy - rMid * 0.94).toFixed(1)}" fill="none" stroke="${hiCol}" stroke-width="2.1" stroke-linecap="round" />
      <circle cx="${bailX.toFixed(1)}" cy="${bailY.toFixed(1)}" r="4.8" fill="none" stroke="${active ? '#ffe394' : '#8c7046'}" stroke-width="2.2" />
    </g>
  </g>`;
}

// Generic curve sampler for true arc-length bead placement
function sampleCurvePts(fn, samples = 1200) {
  const pts = [];
  const cum = [0];
  for (let i = 0; i <= samples; i++) {
    const p = fn(i / samples);
    pts.push(p);
    if (i > 0) {
      cum.push(cum[i - 1] + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y));
    }
  }
  return { pts, cum, totalLen: cum[samples] };
}

function pointAtCurveArc(curve, targetS, wrap = false) {
  const { pts, cum, totalLen } = curve;
  const s = wrap
    ? ((targetS % totalLen) + totalLen) % totalLen
    : Math.max(0, Math.min(totalLen, targetS));
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid;
    else hi = mid;
  }
  const seg = (cum[hi] - cum[lo]) || 1;
  const f = (s - cum[lo]) / seg;
  return {
    x: pts[lo].x + (pts[hi].x - pts[lo].x) * f,
    y: pts[lo].y + (pts[hi].y - pts[lo].y) * f
  };
}

function cubicBezier(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
  };
}

function buildCordPathD(pts, closed = false) {
  let d = '';
  for (let i = 0; i < pts.length; i += 8) {
    const p = pts[i];
    d += `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)} `;
  }
  if (closed) d += 'Z';
  else {
    const last = pts[pts.length - 1];
    d += `L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  }
  return d.trim();
}

function buildCordLayerSvg(pathD, illum) {
  if (illum) {
    return `
      <path d="${pathD}" fill="none" stroke="rgba(18,12,8,0.88)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${pathD}" fill="none" stroke="rgba(188,148,74,0.68)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6.5,2.5" />
      <path d="${pathD}" fill="none" stroke="rgba(242,210,136,0.34)" stroke-width="0.9" stroke-linecap="round" stroke-dasharray="3.2,5.8" />
    `;
  }
  return `
    <path d="${pathD}" fill="none" stroke="rgba(20,15,24,0.6)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${pathD}" fill="none" stroke="rgba(224,174,64,0.48)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="5,2.4" />
  `;
}

// Natural resting teardrop drape for Full 5-Decade Rosary (viewBox 0 0 420 600)
const FULL_VIEWBOX = '0 0 420 600';
const FULL_CX = 210;
const FULL_TEARDROP_CURVE = sampleCurvePts((u) => {
  const t = Math.PI / 2 + u * Math.PI * 2; // start bottom centerpiece (6 o'clock), clockwise
  const s = Math.sin(t);
  const c = Math.cos(t);
  const taper = 1.0 - 0.16 * (s + 1) * 0.5 - 0.14 * Math.pow(Math.max(0, s), 2.2);
  let y = 186 + 150 * s - 6 * (1 - Math.abs(c)) * Math.max(0, -s);
  if (s > 0.35) {
    y += 12 * Math.pow((s - 0.35) / 0.65, 2);
  }
  return { x: FULL_CX + 178 * c * taper, y };
}, 1200);
const FULL_LOOP_PATH_D = buildCordPathD(FULL_TEARDROP_CURVE.pts, true);

const FULL_R_HM = 7.0;
const FULL_R_DIV = 10.4;
const FULL_R_MED = 13.5;

function computeCapAngleDeg(curve, cursor, wrap = false) {
  const eps = 2.0;
  const prevPt = pointAtCurveArc(curve, cursor - eps, wrap);
  const nextPt = pointAtCurveArc(curve, cursor + eps, wrap);
  const dx = nextPt.x - prevPt.x;
  const dy = nextPt.y - prevPt.y;
  let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
  // Normalize to [-90, 90] since top/bottom filigree caps are symmetrical, keeping top-down lighting consistent
  while (angleDeg > 90) angleDeg -= 180;
  while (angleDeg < -90) angleDeg += 180;
  return angleDeg;
}

const FULL_TEARDROP_COORDS = (() => {
  const L = FULL_TEARDROP_CURVE.totalLen;
  const pads = [FULL_R_MED];
  for (let s = 1; s <= 54; s++) {
    pads.push((s % 11 === 0) ? FULL_R_DIV : FULL_R_HM);
  }
  const occ = pads.reduce((acc, p) => acc + p * 2, 0);
  const extraDivGap = 3.8; // wider breathing gap flanking Our Father divider beads & centerpiece
  const baseGap = (L - occ - 10 * extraDivGap) / 55;
  const coords = [];
  let cursor = 0;
  for (let s = 0; s <= 54; s++) {
    if (s > 0) {
      const isFlank = (s % 11 === 0) || ((s - 1) % 11 === 0);
      cursor += pads[s - 1] + baseGap + (isFlank ? extraDivGap : 0) + pads[s];
    }
    const p = pointAtCurveArc(FULL_TEARDROP_CURVE, cursor, true);
    const isDivider = s > 0 && (s % 11 === 0);
    const capAngleDeg = isDivider ? computeCapAngleDeg(FULL_TEARDROP_CURVE, cursor, true) : 0;
    coords.push({ slot: s, x: p.x, y: p.y, isDivider, capAngleDeg });
  }
  return coords;
})();

// Authentic open single-decade strand for An Paidrín Beag (viewBox 0 0 420 462)
// Upper-left thumb ring -> relaxed curve across top & right -> bottom-center Celtic Cross
const PENAL_VIEWBOX = '0 0 420 462';
const PENAL_CX = 210;
const PENAL_RING_CX = 84;
const PENAL_RING_CY = 118;
const PENAL_RING_OUT = 32;
const PENAL_RING_IN = 20;
const PENAL_RING_BAIL = { x: 118, y: 102 };
const PENAL_CROSS_BAIL_Y = 340;
const PENAL_STRAND_CURVE = sampleCurvePts((t) => {
  if (t <= 0.5) {
    return cubicBezier(
      { x: PENAL_CX, y: PENAL_CROSS_BAIL_Y },
      { x: 318, y: 344 },
      { x: 376, y: 286 },
      { x: 366, y: 186 },
      t * 2
    );
  }
  return cubicBezier(
    { x: 366, y: 186 },
    { x: 356, y: 86 },
    { x: 232, y: 34 },
    PENAL_RING_BAIL,
    (t - 0.5) * 2
  );
}, 1000);
const PENAL_STRAND_PATH_D = buildCordPathD(PENAL_STRAND_CURVE.pts, false);

const PENAL_R_OPENER = 17.8;
const PENAL_R_HM = 14.6;
const PENAL_BEAD_COORDS = (() => {
  const L = PENAL_STRAND_CURVE.totalLen;
  const radii = [PENAL_R_OPENER, ...Array(10).fill(PENAL_R_HM)];
  const occ = radii.reduce((acc, r) => acc + r * 2, 0);
  const startPad = 24;
  const endPad = 16;
  const gap = (L - occ - startPad - endPad) / 10;
  const out = [];
  let cursor = startPad + radii[0];
  for (let i = 0; i < radii.length; i++) {
    if (i > 0) {
      cursor += radii[i - 1] + (i === 1 ? gap + 2 : gap) + radii[i];
    }
    const p = pointAtCurveArc(PENAL_STRAND_CURVE, cursor, false);
    const capAngleDeg = (i === 0) ? computeCapAngleDeg(PENAL_STRAND_CURVE, cursor, false) : 0;
    out.push({ idx: i, x: p.x, y: p.y, r: radii[i], capAngleDeg });
  }
  return out;
})();

function renderBeadSvg(svg, mode, stepObj) {
  if (!svg) return;
  const illum = isIlluminated();
  const defs = `<defs>${SHARED_ROSARY_DEFS}${illum ? ILLUM_ROSARY_DEFS : ''}</defs>`;

  if (mode === 'penal') {
    svg.setAttribute('viewBox', PENAL_VIEWBOX);
    const curPenal = stepObj.penalIdx || 0;
    const strandCord = buildCordLayerSvg(PENAL_STRAND_PATH_D, illum);

    // Thumb ring (step 12 Glory Be)
    const ringActive = stepObj.penalAnchor === 'thumb-ring';
    const ringDone = curPenal > 12 && !ringActive;
    const thumbRingSvg = buildThumbRingSvg(
      PENAL_RING_CX, PENAL_RING_CY, PENAL_RING_OUT, PENAL_RING_IN,
      PENAL_RING_BAIL.x, PENAL_RING_BAIL.y, ringActive, ringDone, illum
    );

    // Render opening bead + 10 Hail Mary beads (draw active bead last so glow sits cleanly on top)
    let passiveBeads = '';
    let activeBeadSvg = '';
    PENAL_BEAD_COORDS.forEach((pt, i) => {
      const isOpener = i === 0;
      const active = isOpener
        ? (stepObj.penalAnchor === 'opener')
        : (stepObj.penalAnchor === 'ring' && stepObj.ringIdx === i);
      const done = isOpener ? (curPenal > 1) : (curPenal > i + 1);
      const r = active ? pt.r * 1.16 : pt.r;
      const role = isOpener ? 'pater' : 'ave';
      const fill = illum
        ? (done ? 'url(#beadDone)' : (isOpener ? 'url(#beadBrass)' : 'url(#beadOlive)'))
        : (active ? '#fae08a' : (done ? '#d9a441' : (isOpener ? '#856233' : '#3a3048')));
      const stroke = active ? '#fff4cc' : (done ? '#f7d682' : (illum ? 'rgba(201,157,66,0.48)' : 'rgba(224,168,38,0.48)'));
      const markup = buildRosaryBeadSvg(pt.x, pt.y, r, role, active, done, illum, fill, stroke, active ? 2.2 : 1.35, pt.capAngleDeg);
      if (active) activeBeadSvg = markup;
      else passiveBeads += markup;
    });

    const crossActive = stepObj.penalAnchor === 'cross';
    const crossSvg = buildCelticCrossSvg(PENAL_CX, PENAL_CROSS_BAIL_Y, 102, crossActive, illum);

    svg.innerHTML = `${defs}${strandCord}${thumbRingSvg}${passiveBeads}${crossSvg}${activeBeadSvg}`;
    return;
  }

  // Full 5-Decade Pendant Rosary: natural resting teardrop drape + pendant stem + enlarged Celtic cross
  svg.setAttribute('viewBox', FULL_VIEWBOX);
  const medPt = FULL_TEARDROP_COORDS[0];
  const loopCord = buildCordLayerSvg(FULL_LOOP_PATH_D, illum);
  const stemPathD = `M ${FULL_CX} ${medPt.y.toFixed(1)} L ${FULL_CX} 480`;
  const stemCord = buildCordLayerSvg(stemPathD, illum);

  const anchor = stepObj.anchor || 'cross';
  const curSlot = Number.isInteger(stepObj.beadSlot) ? stepObj.beadSlot : -1;
  const isOpening = stepObj.phase === 'opening';
  const isClosing = stepObj.phase === 'closing';

  let passiveBeads = '';
  let activeBeadSvg = '';

  for (let s = 1; s <= 54; s++) {
    const pt = FULL_TEARDROP_COORDS[s];
    const isLarge = pt.isDivider;
    const active = anchor === 'crown' && curSlot === s;
    const done = isClosing || curSlot > s;
    const baseR = isLarge ? FULL_R_DIV : FULL_R_HM;
    const r = active ? baseR * 1.24 : baseR;
    const fill = illum
      ? (done ? 'url(#beadDone)' : (isLarge ? 'url(#beadBrass)' : 'url(#beadOlive)'))
      : (active ? '#fae08a' : (done ? '#d9a441' : (isLarge ? '#634a31' : '#372e45')));
    const stroke = active ? '#fff4cc' : (done ? '#f7d682' : (illum ? 'rgba(201,157,66,0.44)' : 'rgba(224,168,38,0.4)'));
    const markup = buildRosaryBeadSvg(pt.x, pt.y, r, isLarge ? 'pater' : 'ave', active, done, illum, fill, stroke, active ? 2.0 : 1.05, pt.capAngleDeg);
    if (active) activeBeadSvg = markup;
    else passiveBeads += markup;
  }

  // Centerpiece medallion at bottom cradle of teardrop
  const medActive = anchor === 'centerpiece';
  const medDone = !isOpening && !medActive;
  const medFill = illum
    ? (medDone ? 'url(#beadDone)' : 'url(#beadBrass)')
    : (medActive ? '#fae08a' : (medDone ? '#c99b4d' : '#7b5c30'));
  const medStroke = medActive ? '#fff4cc' : '#231a12';
  const medSvg = buildRosaryBeadSvg(FULL_CX, medPt.y, medActive ? FULL_R_MED * 1.16 : FULL_R_MED, 'pater', medActive, medDone, illum, medFill, medStroke, medActive ? 2.2 : 1.25);

  // Pendant stem beads descending cleanly from centerpiece to cross bail (y = 480)
  const stemSpecs = [
    { key: 'stem-of', y: 459, r: 10.4 },   // First large stem bead: Our Father
    { key: 'stem-hm-1', y: 436, r: 7.0 },  // 3 small stem beads: Hail Mary x 3
    { key: 'stem-hm-2', y: 417, r: 7.0 },
    { key: 'stem-hm-3', y: 398, r: 7.0 },
    { key: 'stem-glory', y: 376, r: 9.4 }  // Stem-to-center link: Glory Be
  ];
  const stemOrder = ['cross', 'stem-of', 'stem-hm-1', 'stem-hm-2', 'stem-hm-3', 'stem-glory'];
  const curStemIdx = stemOrder.indexOf(anchor);

  stemSpecs.forEach(sp => {
    const spIdx = stemOrder.indexOf(sp.key);
    const active = anchor === sp.key;
    const done = !isOpening || (curStemIdx > spIdx && spIdx >= 0);
    const r = active ? sp.r * 1.22 : sp.r;
    const role = sp.r >= 9 ? 'pater' : 'ave';
    const fill = illum
      ? (done ? 'url(#beadDone)' : (role === 'pater' ? 'url(#beadBrass)' : 'url(#beadOlive)'))
      : (active ? '#fae08a' : (done ? '#d9a441' : (role === 'pater' ? '#634a31' : '#3d3147')));
    const stroke = active ? '#fff4cc' : (done ? '#f7d682' : (illum ? 'rgba(201,157,66,0.44)' : 'rgba(224,168,38,0.44)'));
    const markup = buildRosaryBeadSvg(FULL_CX, sp.y, r, role, active, done, illum, fill, stroke, active ? 2.1 : 1.15);
    if (active) activeBeadSvg = markup;
    else passiveBeads += markup;
  });

  const crossActive = anchor === 'cross';
  const crossSvg = buildCelticCrossSvg(FULL_CX, 480, 102, crossActive, illum);

  svg.innerHTML = `${defs}${loopCord}${stemCord}${passiveBeads}${medActive ? '' : medSvg}${crossSvg}${medActive ? medSvg : ''}${activeBeadSvg}`;
}

export function initRosary() {
  const panel = document.getElementById('tab-rosary');
  if (!panel) return;

  const todayBadge = document.getElementById('rosaryTodayBadge');
  const modeFullBtn = document.getElementById('rosaryModeFull');
  const modePenalBtn = document.getElementById('rosaryModePenal');
  const mysteryBar = document.getElementById('rosaryMysteryBar');
  const mysteryBtns = document.querySelectorAll('#rosaryMysteryBar [data-rosary-set]');
  const penalBar = document.getElementById('rosaryPenalBar');
  const penalSelect = document.getElementById('rosaryPenalSelect');

  const crownWrap = document.getElementById('rosaryBeadCrownWrap');
  const svg = document.getElementById('rosaryBeadSvg');
  const centerStep = document.getElementById('rosaryCenterStep');
  const centerTitle = document.getElementById('rosaryCenterTitle');
  const centerHint = document.getElementById('rosaryCenterHint');

  const eyebrowEl = document.getElementById('rosarySectionEyebrow');
  const titleEl = document.getElementById('rosaryPrayerTitle');
  const fruitEl = document.getElementById('rosaryFruitCue');
  const textEl = document.getElementById('rosaryPrayerText');

  const backBtn = document.getElementById('rosaryBackBtn');
  const nextBtn = document.getElementById('rosaryNextBtn');
  const autoBtn = document.getElementById('rosaryAutoBtn');
  const resetBtn = document.getElementById('rosaryResetBtn');

  const todayKey = getTodaysMysteryKey(new Date());
  const todaySet = MYSTERY_SETS[todayKey];
  if (todayBadge) {
    const dayName = new Date().toLocaleDateString(undefined, { weekday: 'long' });
    todayBadge.textContent = `${dayName} · ${todaySet.name.replace(' Mysteries', '')}`;
  }

  // Populate An Paidrín Beag selector
  if (penalSelect) {
    let opts = `<option value="quiet">None (quiet decade)</option>`;
    Object.values(MYSTERY_SETS).forEach(set => {
      opts += `<optgroup label="${set.name}">`;
      set.mysteries.forEach((m, idx) => {
        opts += `<option value="${set.id}:${idx}">${m.title}</option>`;
      });
      opts += `</optgroup>`;
    });
    penalSelect.innerHTML = opts;
  }

  let mode = 'full'; // 'full' | 'penal'
  let activeSetKey = todayKey;
  let penalChoice = 'quiet';
  let steps = buildFullSequence(activeSetKey);
  let stepIdx = 0;
  let autoTimer = null;

  function stopAutoPace() {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (autoBtn) {
      autoBtn.classList.remove('active');
      autoBtn.setAttribute('aria-pressed', 'false');
      autoBtn.textContent = 'Auto-Pace: Off';
    }
  }

  function scheduleAutoPace() {
    if (!autoBtn || autoBtn.getAttribute('aria-pressed') !== 'true') return;
    if (stepIdx >= steps.length - 1) {
      stopAutoPace();
      return;
    }
    const cur = steps[stepIdx];
    const delay = cur.kind === 'small' ? 8500 : 12000;
    autoTimer = setTimeout(() => {
      advance(true);
      scheduleAutoPace();
    }, delay);
  }

  function render() {
    const cur = steps[stepIdx] || steps[0];
    const atEnd = stepIdx >= steps.length - 1;

    if (modeFullBtn) modeFullBtn.classList.toggle('active', mode === 'full');
    if (modePenalBtn) modePenalBtn.classList.toggle('active', mode === 'penal');
    if (mysteryBar) mysteryBar.classList.toggle('hidden', mode !== 'full');
    if (penalBar) penalBar.classList.toggle('hidden', mode !== 'penal');
    if (crownWrap) crownWrap.classList.toggle('is-penal', mode === 'penal');

    mysteryBtns.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-rosary-set') === activeSetKey);
    });

    if (eyebrowEl) eyebrowEl.textContent = cur.eyebrow || '';
    if (titleEl) titleEl.textContent = cur.title || '';
    if (fruitEl) {
      if (cur.fruit) {
        fruitEl.textContent = cur.fruit;
        fruitEl.classList.remove('hidden');
      } else {
        fruitEl.textContent = '';
        fruitEl.classList.add('hidden');
      }
    }
    if (textEl) textEl.textContent = cur.text || '';

    if (centerStep) centerStep.textContent = `${stepIdx + 1} / ${steps.length}`;
    if (centerTitle) centerTitle.textContent = cur.title || '';
    if (centerHint) centerHint.textContent = atEnd ? 'Amen · Tap Reset' : 'Tap crown to advance';

    if (backBtn) backBtn.disabled = stepIdx === 0;
    if (nextBtn) nextBtn.textContent = atEnd ? 'Complete ✓' : 'Advance Bead →';

    renderBeadSvg(svg, mode, cur);
  }

  function rebuildSequence(resetPos = true) {
    stopAutoPace();
    steps = mode === 'penal' ? buildPenalSequence(penalChoice) : buildFullSequence(activeSetKey);
    if (resetPos) stepIdx = 0;
    render();
  }

  function advance(fromAuto = false) {
    if (stepIdx >= steps.length - 1) {
      playRosaryBell(0.6);
      stopAutoPace();
      return;
    }
    stepIdx++;
    const cur = steps[stepIdx];
    if (cur.chime === 'decade') {
      playRosaryBell(0.5);
      emitGardenEvent('rosary_decade_complete');
    } else if (cur.chime === 'end') {
      playRosaryBell(0.62);
      emitGardenEvent('rosary_decade_complete');
      emitGardenEvent('rosary_complete');
    } else if (cur.chime === 'start') {
      playRosaryBell(0.45);
    }
    render();
    if (!fromAuto && autoTimer) {
      clearTimeout(autoTimer);
      scheduleAutoPace();
    }
  }

  function stepBack() {
    if (stepIdx <= 0) return;
    stepIdx--;
    render();
  }

  if (modeFullBtn) {
    modeFullBtn.addEventListener('click', () => {
      if (mode === 'full') return;
      mode = 'full';
      rebuildSequence(true);
    });
  }

  if (modePenalBtn) {
    modePenalBtn.addEventListener('click', () => {
      if (mode === 'penal') return;
      mode = 'penal';
      rebuildSequence(true);
    });
  }

  mysteryBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeSetKey = btn.getAttribute('data-rosary-set');
      rebuildSequence(true);
      playRosaryBell(0.42);
    });
  });

  if (penalSelect) {
    penalSelect.addEventListener('change', () => {
      penalChoice = penalSelect.value || 'quiet';
      rebuildSequence(true);
    });
  }

  if (crownWrap) {
    crownWrap.addEventListener('click', () => advance(false));
    crownWrap.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advance(false);
      } else if (e.key === 'ArrowRight') {
        advance(false);
      } else if (e.key === 'ArrowLeft') {
        stepBack();
      }
    });
  }

  if (nextBtn) nextBtn.addEventListener('click', () => advance(false));
  if (backBtn) backBtn.addEventListener('click', stepBack);
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      stopAutoPace();
      stepIdx = 0;
      render();
      playRosaryBell(0.36);
    });
  }

  if (autoBtn) {
    autoBtn.addEventListener('click', () => {
      const turningOn = autoBtn.getAttribute('aria-pressed') !== 'true';
      if (turningOn) {
        autoBtn.classList.add('active');
        autoBtn.setAttribute('aria-pressed', 'true');
        autoBtn.textContent = 'Auto-Pace: On';
        scheduleAutoPace();
      } else {
        stopAutoPace();
      }
    });
  }

  onEnter.rosary = () => {
    render();
  };

  onVisualModeChange(() => {
    render();
  });

  render();
}
