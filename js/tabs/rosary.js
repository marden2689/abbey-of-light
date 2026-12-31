import { onEnter } from '../core/nav.js';
import { isChimesEnabled, getActiveBellProfile, synthesizeBell } from '../core/audio.js';
import { ROSARY_PRAYERS, MYSTERY_SETS, getTodaysMysteryKey } from '../data/rosary-data.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';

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
    eyebrow: 'Irish Penal Rosary · Celtic Cross',
    title: ROSARY_PRAYERS.signOfCross.title,
    text: ROSARY_PRAYERS.signOfCross.text,
    chime: 'start',
    penalAnchor: 'cross',
    penalIdx: 0
  });
  // 2. First bead after cross: announce chosen decade/Mystery (or quiet-decade note) + Our Father
  steps.push({
    kind: 'large',
    eyebrow: isQuiet ? 'Irish Penal Rosary · Quiet Intention' : 'Irish Penal Rosary · Announce & Our Father',
    title: heading,
    fruit,
    text: isQuiet
      ? `${ROSARY_PRAYERS.quietDecade.text}\n\n${ROSARY_PRAYERS.ourFather.text}`
      : ROSARY_PRAYERS.ourFather.text,
    penalAnchor: 'clasp',
    penalIdx: 1
  });
  // 3. 10 Hail Mary ring beads
  for (let b = 1; b <= 10; b++) {
    steps.push({
      kind: 'small',
      eyebrow: `Irish Penal Rosary · Bead ${b} of 10`,
      title: `Hail Mary (${b} of 10)`,
      fruit: heading,
      text: isQuiet ? ROSARY_PRAYERS.quietDecade.text : ROSARY_PRAYERS.hailMary.text,
      penalAnchor: 'ring',
      ringIdx: b,
      penalIdx: b + 1
    });
  }
  // 4. Glory Be (clasp) & Closing Sign of the Cross (bottom Celtic cross) — no Fatima prayer
  steps.push({
    kind: 'large',
    eyebrow: 'Irish Penal Rosary · Closing',
    title: ROSARY_PRAYERS.gloryBe.title,
    fruit: heading,
    text: ROSARY_PRAYERS.gloryBe.text,
    penalAnchor: 'clasp',
    penalIdx: 12
  });
  steps.push({
    kind: 'cross',
    eyebrow: 'Irish Penal Rosary · Celtic Cross',
    title: ROSARY_PRAYERS.signOfCross.title,
    text: ROSARY_PRAYERS.signOfCross.text,
    chime: 'end',
    penalAnchor: 'cross',
    penalIdx: 13
  });
  return steps;
}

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
  <radialGradient id="beadActive" cx="36%" cy="30%" r="70%">
    <stop offset="0%" stop-color="#fff8de" />
    <stop offset="48%" stop-color="#ffd970" />
    <stop offset="100%" stop-color="#c88a24" />
  </radialGradient>
  <linearGradient id="celticBrassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#f0d58a" />
    <stop offset="48%" stop-color="#b48336" />
    <stop offset="100%" stop-color="#5c3e16" />
  </linearGradient>
  <pattern id="oakBeadPattern" width="32" height="32" patternUnits="userSpaceOnUse">
    <image href="./assets/illuminated/aged-oak.webp" width="32" height="32" preserveAspectRatio="xMidYMid slice" />
  </pattern>
  <pattern id="metalCrossPattern" width="48" height="48" patternUnits="userSpaceOnUse">
    <image href="./assets/illuminated/forged-metal.webp" width="48" height="48" preserveAspectRatio="xMidYMid slice" />
  </pattern>
  <filter id="hammeredMetal" x="-15%" y="-15%" width="130%" height="130%">
    <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="7" result="noise" />
    <feDiffuseLighting in="noise" lighting-color="#ffe7b0" surfaceScale="1.2" result="light">
      <feDistantLight azimuth="42" elevation="58" />
    </feDiffuseLighting>
    <feComposite in="light" in2="SourceGraphic" operator="in" result="lit" />
    <feBlend in="SourceGraphic" in2="lit" mode="soft-light" />
  </filter>
`;

const ROSARY_ILLUM_SPRITES = {
  cross: './assets/illuminated/rosary/rosary_cross.webp',
  ave: './assets/illuminated/rosary/rosary_bead_ave.webp',
  pater: './assets/illuminated/rosary/rosary_bead_pater.webp',
  active: './assets/illuminated/rosary/rosary_bead_active.webp'
};

function buildRosaryBeadSvg(cx, cy, r, role, active, done, illum, classicFill, stroke, sw) {
  if (!illum) {
    const glow = active ? ' filter="url(#rosaryGlow)"' : '';
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${classicFill}" stroke="${stroke}" stroke-width="${sw}"${glow} />`;
  }
  const sprite = active ? ROSARY_ILLUM_SPRITES.active : (role === 'pater' ? ROSARY_ILLUM_SPRITES.pater : ROSARY_ILLUM_SPRITES.ave);
  const size = r * (active ? 2.45 : 2.15);
  const halo = active
    ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 1.45).toFixed(1)}" fill="rgba(255,218,112,0.3)" filter="url(#rosaryGlow)" pointer-events="none" />`
    : (done ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r * 1.08).toFixed(1)}" fill="none" stroke="rgba(247,214,130,0.68)" stroke-width="1.3" pointer-events="none" />` : '');
  const opacity = (!active && !done) ? '0.96' : '1';
  const glow = active ? ' filter="url(#rosaryGlow)"' : '';
  return `<g opacity="${opacity}">${halo}<image href="${sprite}" x="${(cx - size / 2).toFixed(1)}" y="${(cy - size / 2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet"${glow} /></g>`;
}

function buildCelticCrossSvg(cx, topY, scale = 1, active = false, illum = false) {
  if (illum) {
    const cw = 44 * scale;
    const ch = 56 * scale;
    const glowFilter = active ? ' filter="url(#rosaryGlow)"' : '';
    const halo = active
      ? `<ellipse cx="${cx}" cy="${(topY + ch * 0.42).toFixed(1)}" rx="${(cw * 0.62).toFixed(1)}" ry="${(ch * 0.48).toFixed(1)}" fill="rgba(255,218,112,0.32)" filter="url(#rosaryGlow)" />`
      : '';
    return `<g>${halo}<image href="${ROSARY_ILLUM_SPRITES.cross}" x="${(cx - cw / 2).toFixed(1)}" y="${(topY - 6).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" preserveAspectRatio="xMidYMid meet"${glowFilter} /></g>`;
  }
  const fill = active ? '#ffe58a' : '#c99b4d';
  const stroke = active ? '#fff6d6' : '#231a12';
  const crossFilter = active ? ' filter="url(#rosaryGlow)"' : '';
  return `<g transform="translate(${cx}, ${topY}) scale(${scale})"${crossFilter}>
    <circle cx="0" cy="18" r="11.5" fill="none" stroke="${fill}" stroke-width="3.6" />
    <circle cx="0" cy="18" r="11.5" fill="none" stroke="${stroke}" stroke-width="0.9" />
    <rect x="-4" y="0" width="8" height="46" rx="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
    <rect x="-15" y="13.5" width="30" height="8" rx="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
    <circle cx="0" cy="17.5" r="3.2" fill="${active ? '#fff9e0' : '#8f6928'}" />
  </g>`;
}

// Precompute uniform arc-length bead coordinates around the Full Rosary oval
// with radius-weighted clearance so no beads ever overlap or bunch at the junction.
function computeArcLengthOvalCoords(cx, cy, rx, ry) {
  const SAMPLES = 1024;
  const startAngle = Math.PI / 2; // bottom centerpiece (6 o'clock)
  const pts = [];
  const cumLen = [0];

  for (let i = 0; i <= SAMPLES; i++) {
    // Increase angle clockwise in SVG coordinates (6 -> 9 -> 12 -> 3 -> 6 o'clock)
    const t = startAngle + (i / SAMPLES) * Math.PI * 2;
    const x = cx + Math.cos(t) * rx;
    const y = cy + Math.sin(t) * ry;
    pts.push({ x, y });
    if (i > 0) {
      const dx = x - pts[i - 1].x;
      const dy = y - pts[i - 1].y;
      cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
    }
  }
  const totalLen = cumLen[SAMPLES];

  // Slot 0 = centerpiece (bottom medallion); slots 1..54 = 50 HM + 4 inter-decade dividers
  const pads = [9.5]; // centerpiece vertical/visual clearance radius
  for (let s = 1; s <= 54; s++) {
    const isDivider = (s % 11 === 0); // 11, 22, 33, 44
    pads.push(isDivider ? 6.8 : 4.2);
  }
  const occupied = pads.reduce((acc, p) => acc + p * 2, 0);
  const gap = Math.max(2, (totalLen - occupied) / 55);

  function pointAtArc(targetS) {
    let s = ((targetS % totalLen) + totalLen) % totalLen;
    let lo = 0, hi = SAMPLES;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumLen[mid] <= s) lo = mid;
      else hi = mid;
    }
    const seg = cumLen[hi] - cumLen[lo] || 1;
    const f = (s - cumLen[lo]) / seg;
    return {
      x: pts[lo].x + (pts[hi].x - pts[lo].x) * f,
      y: pts[lo].y + (pts[hi].y - pts[lo].y) * f
    };
  }

  const coords = [];
  let cursor = 0; // slot 0 starts at centerpiece
  for (let s = 0; s <= 54; s++) {
    if (s > 0) {
      cursor += pads[s - 1] + gap + pads[s];
    }
    const p = pointAtArc(cursor);
    coords.push({ slot: s, x: p.x, y: p.y, isDivider: s > 0 && (s % 11 === 0) });
  }
  return coords;
}

const FULL_OVAL_CX = 180;
const FULL_OVAL_CY = 136;
const FULL_OVAL_RX = 124;
const FULL_OVAL_RY = 102;
const FULL_OVAL_COORDS = computeArcLengthOvalCoords(FULL_OVAL_CX, FULL_OVAL_CY, FULL_OVAL_RX, FULL_OVAL_RY);

function renderBeadSvg(svg, mode, stepObj) {
  if (!svg) return;
  const cx = 180;
  const illum = isIlluminated();

  if (mode === 'penal') {
    // Single-decade pocket ring inspired by the Irish Penal Rosary, Celtic cross anchored at bottom
    const cy = 158;
    const R = 98;
    const totalBeads = 10;
    const curPenal = stepObj.penalIdx || 0;
    const ring = illum
      ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="rgba(26,18,12,0.85)" stroke-width="4.2" />
         <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="rgba(201,157,66,0.58)" stroke-width="1.8" stroke-dasharray="5,2.2" />`
      : `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="rgba(224,168,38,0.24)" stroke-width="2" />`;
    const cord = illum
      ? `<line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + R + 28}" stroke="rgba(26,18,12,0.85)" stroke-width="4.2" />
         <line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + R + 28}" stroke="rgba(201,157,66,0.62)" stroke-width="1.8" stroke-dasharray="4,2" />`
      : `<line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + R + 28}" stroke="rgba(224,168,38,0.45)" stroke-width="2.2" />`;

    let beads = '';
    for (let i = 1; i <= totalBeads; i++) {
      // Equal arc spacing clockwise starting just left of bottom clasp
      const ang = Math.PI / 2 + 0.36 + ((i - 1) / (totalBeads - 1)) * (Math.PI * 2 - 0.72);
      const x = cx + Math.cos(ang) * R;
      const y = cy + Math.sin(ang) * R;
      const active = stepObj.penalAnchor === 'ring' && stepObj.ringIdx === i;
      const done = curPenal > i + 1;
      const r = active ? 12.2 : 9.0;
      const fill = illum
        ? (active ? 'url(#beadActive)' : (done ? 'url(#beadDone)' : 'url(#beadOlive)'))
        : (active ? '#ffe58a' : (done ? '#d9a441' : '#3a3048'));
      const stroke = active ? '#fff4cc' : (done ? '#f7d682' : (illum ? 'rgba(201,157,66,0.48)' : 'rgba(224,168,38,0.45)'));
      beads += buildRosaryBeadSvg(x, y, r, 'ave', active, done, illum, fill, stroke, active ? 2.5 : 1.4);
    }

    const claspActive = stepObj.penalAnchor === 'clasp';
    const claspDone = curPenal > 1 && !claspActive;
    const claspFill = illum
      ? (claspActive ? 'url(#beadActive)' : (claspDone ? 'url(#beadDone)' : 'url(#beadBrass)'))
      : (claspActive ? '#ffe58a' : (claspDone ? '#d9a441' : '#8f6c38'));
    const clasp = buildRosaryBeadSvg(cx, cy + R, claspActive ? 9.2 : 7.0, 'pater', claspActive, claspDone, illum, claspFill, claspActive ? '#fff4cc' : '#231a12', claspActive ? 2.2 : 1.2);
    const crossActive = stepObj.penalAnchor === 'cross';
    const crossStem = buildCelticCrossSvg(cx, cy + R + 28, 1.05, crossActive, illum);

    svg.innerHTML = `
      <defs>
        <filter id="rosaryGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        ${illum ? ILLUM_ROSARY_DEFS : ''}
      </defs>
      ${ring}
      ${cord}
      ${beads}
      ${clasp}
      ${crossStem}
    `;
    return;
  }

  // Full 5-Decade Pendant Rosary: true arc-length oval (54 crown beads) + centerpiece + uniform vertical stem + Celtic cross
  const loop = illum
    ? `<ellipse cx="${FULL_OVAL_CX}" cy="${FULL_OVAL_CY}" rx="${FULL_OVAL_RX}" ry="${FULL_OVAL_RY}" fill="none" stroke="rgba(26,18,12,0.86)" stroke-width="3.8" />
       <ellipse cx="${FULL_OVAL_CX}" cy="${FULL_OVAL_CY}" rx="${FULL_OVAL_RX}" ry="${FULL_OVAL_RY}" fill="none" stroke="rgba(201,157,66,0.56)" stroke-width="1.5" stroke-dasharray="4.5,2.2" />`
    : `<ellipse cx="${FULL_OVAL_CX}" cy="${FULL_OVAL_CY}" rx="${FULL_OVAL_RX}" ry="${FULL_OVAL_RY}" fill="none" stroke="rgba(224,168,38,0.22)" stroke-width="1.6" />`;
  const medY = FULL_OVAL_CY + FULL_OVAL_RY; // 238
  const dropLine = illum
    ? `<line x1="${cx}" y1="${medY}" x2="${cx}" y2="334" stroke="rgba(26,18,12,0.86)" stroke-width="3.8" />
       <line x1="${cx}" y1="${medY}" x2="${cx}" y2="334" stroke="rgba(201,157,66,0.58)" stroke-width="1.6" stroke-dasharray="4,2" />`
    : `<line x1="${cx}" y1="${medY}" x2="${cx}" y2="334" stroke="rgba(224,168,38,0.42)" stroke-width="1.8" />`;

  const anchor = stepObj.anchor || 'cross';
  const curSlot = Number.isInteger(stepObj.beadSlot) ? stepObj.beadSlot : -1;
  const isOpening = stepObj.phase === 'opening';
  const isClosing = stepObj.phase === 'closing';

  // Render the 54 arc-length spaced crown beads (slots 1..54)
  let beads = '';
  for (let s = 1; s <= 54; s++) {
    const pt = FULL_OVAL_COORDS[s];
    const isLarge = pt.isDivider;
    const active = anchor === 'crown' && curSlot === s;
    const done = isClosing || (curSlot > s);
    const r = active ? (isLarge ? 9.4 : 7.0) : (isLarge ? 6.6 : 4.2);
    const fill = illum
      ? (active ? 'url(#beadActive)' : (done ? 'url(#beadDone)' : (isLarge ? 'url(#beadBrass)' : 'url(#beadOlive)')))
      : (active ? '#ffe58a' : (done ? '#d9a441' : (isLarge ? '#59442e' : '#352c42')));
    const stroke = active ? '#fff4cc' : (done ? '#f7d682' : (illum ? 'rgba(201,157,66,0.42)' : 'rgba(224,168,38,0.38)'));
    beads += buildRosaryBeadSvg(pt.x, pt.y, r, isLarge ? 'pater' : 'ave', active, done, illum, fill, stroke, active ? 2.1 : 1.05);
  }

  // Centerpiece / junction medallion at bottom of oval (Mystery 1 + Our Father, Decade 5 Glory Be, and Closing)
  const medActive = anchor === 'centerpiece';
  const medDone = !isOpening && !medActive;
  const medFill = illum
    ? (medActive ? 'url(#beadActive)' : (medDone ? 'url(#beadDone)' : 'url(#beadBrass)'))
    : (medActive ? '#ffe58a' : (medDone ? '#c99b4d' : '#7b5c30'));
  const medStroke = medActive ? '#fff4cc' : '#231a12';
  const med = illum
    ? buildRosaryBeadSvg(cx, medY, medActive ? 10.6 : 9.0, 'pater', medActive, medDone, true, medFill, medStroke, medActive ? 2.2 : 1.2)
    : `<ellipse cx="${cx}" cy="${medY}" rx="7.8" ry="9" fill="${medFill}" stroke="${medStroke}" stroke-width="${medActive ? 2.2 : 1.2}"${medActive ? ' filter="url(#rosaryGlow)"' : ''} />`;

  // Vertical pendant stem beads with uniform edge-to-edge spacing (bottom -> top order)
  const stemSpecs = [
    { key: 'stem-of', y: 315, r: 6.2 },     // First large stem bead: Our Father
    { key: 'stem-hm-1', y: 300, r: 4.2 },   // 3 small stem beads: Hail Mary x 3
    { key: 'stem-hm-2', y: 287, r: 4.2 },
    { key: 'stem-hm-3', y: 274, r: 4.2 },
    { key: 'stem-glory', y: 259, r: 5.2 }   // Stem-to-center link: Glory Be
  ];
  const stemOrder = ['cross', 'stem-of', 'stem-hm-1', 'stem-hm-2', 'stem-hm-3', 'stem-glory'];
  const curStemIdx = stemOrder.indexOf(anchor);

  let dropBeads = '';
  stemSpecs.forEach(sp => {
    const spIdx = stemOrder.indexOf(sp.key);
    const active = anchor === sp.key;
    const done = !isOpening || (curStemIdx > spIdx && spIdx >= 0);
    const r = active ? sp.r + 2.2 : sp.r;
    const fill = illum
      ? (active ? 'url(#beadActive)' : (done ? 'url(#beadDone)' : (sp.r >= 5 ? 'url(#beadBrass)' : 'url(#beadOlive)')))
      : (active ? '#ffe58a' : (done ? '#d9a441' : '#3d3147'));
    const stroke = active ? '#fff4cc' : (done ? '#f7d682' : (illum ? 'rgba(201,157,66,0.44)' : 'rgba(224,168,38,0.42)'));
    dropBeads += buildRosaryBeadSvg(cx, sp.y, r, sp.r >= 5 ? 'pater' : 'ave', active, done, illum, fill, stroke, active ? 2.1 : 1.1);
  });

  // Ringed Celtic cross anchored at bottom of pendant
  const crossActive = anchor === 'cross';
  const cross = buildCelticCrossSvg(cx, 330, 1.0, crossActive, illum);

  svg.innerHTML = `
    <defs>
      <filter id="rosaryGlow" x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="4.5" result="blur" />
        <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      ${illum ? ILLUM_ROSARY_DEFS : ''}
    </defs>
    ${loop}
    ${dropLine}
    ${beads}
    ${med}
    ${dropBeads}
    ${cross}
  `;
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

  // Populate Irish Penal Rosary selector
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
    if (cur.chime === 'decade') playRosaryBell(0.5);
    else if (cur.chime === 'end') playRosaryBell(0.62);
    else if (cur.chime === 'start') playRosaryBell(0.45);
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
