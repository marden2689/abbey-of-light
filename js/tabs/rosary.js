import { onEnter } from '../core/nav.js';
import { isChimesEnabled, getActiveBellProfile, synthesizeBell } from '../core/audio.js';
import { ROSARY_PRAYERS, MYSTERY_SETS, getTodaysMysteryKey } from '../data/rosary-data.js';

function playRosaryBell(strength = 0.45) {
  if (!isChimesEnabled()) return;
  try {
    synthesizeBell(getActiveBellProfile(), strength, null, 3.6);
  } catch (e) {}
}

function buildFullSequence(setKey) {
  const set = MYSTERY_SETS[setKey] || MYSTERY_SETS.joyful;
  const steps = [];

  // Opening
  steps.push({ kind: 'cross', eyebrow: 'Opening', title: ROSARY_PRAYERS.signOfCross.title, text: ROSARY_PRAYERS.signOfCross.text, chime: 'start', beadIndex: 'open-0' });
  steps.push({ kind: 'cross', eyebrow: 'Opening', title: ROSARY_PRAYERS.apostlesCreed.title, text: ROSARY_PRAYERS.apostlesCreed.text, beadIndex: 'open-1' });
  steps.push({ kind: 'large', eyebrow: 'Opening', title: ROSARY_PRAYERS.ourFather.title, text: ROSARY_PRAYERS.ourFather.text, beadIndex: 'open-2' });
  for (let h = 1; h <= 3; h++) {
    steps.push({ kind: 'small', eyebrow: `Opening · Faith, Hope & Charity (${h}/3)`, title: `Hail Mary (${h} of 3)`, text: ROSARY_PRAYERS.hailMary.text, beadIndex: `open-hm-${h}` });
  }
  steps.push({ kind: 'large', eyebrow: 'Opening', title: ROSARY_PRAYERS.gloryBe.title, text: ROSARY_PRAYERS.gloryBe.text, beadIndex: 'open-glory' });

  // 5 Decades
  set.mysteries.forEach((m, dIdx) => {
    const decNum = dIdx + 1;
    const decLabel = `${set.name} · Decade ${decNum} of 5`;
    steps.push({
      kind: 'large',
      eyebrow: decLabel,
      title: `${decNum}. ${m.title}`,
      fruit: `${m.fruit} — ${m.cue}`,
      text: ROSARY_PRAYERS.ourFather.text,
      chime: 'decade',
      decade: dIdx,
      beadInDecade: 0
    });
    for (let b = 1; b <= 10; b++) {
      steps.push({
        kind: 'small',
        eyebrow: `${decLabel} · Bead ${b}/10`,
        title: `Hail Mary (${b} of 10)`,
        fruit: `${m.title} · ${m.fruit}`,
        text: ROSARY_PRAYERS.hailMary.text,
        decade: dIdx,
        beadInDecade: b
      });
    }
    steps.push({
      kind: 'large',
      eyebrow: decLabel,
      title: ROSARY_PRAYERS.gloryBe.title,
      fruit: m.title,
      text: ROSARY_PRAYERS.gloryBe.text,
      decade: dIdx,
      beadInDecade: 11
    });
    steps.push({
      kind: 'large',
      eyebrow: decLabel,
      title: ROSARY_PRAYERS.fatima.title,
      fruit: m.title,
      text: ROSARY_PRAYERS.fatima.text,
      decade: dIdx,
      beadInDecade: 12
    });
  });

  // Closing
  steps.push({ kind: 'medallion', eyebrow: 'Closing', title: ROSARY_PRAYERS.hailHolyQueen.title, text: ROSARY_PRAYERS.hailHolyQueen.text, chime: 'decade', beadIndex: 'close-0' });
  steps.push({ kind: 'medallion', eyebrow: 'Closing', title: ROSARY_PRAYERS.concluding.title, text: ROSARY_PRAYERS.concluding.text, beadIndex: 'close-1' });
  steps.push({ kind: 'cross', eyebrow: 'Closing', title: ROSARY_PRAYERS.signOfCross.title, text: ROSARY_PRAYERS.signOfCross.text, chime: 'end', beadIndex: 'close-2' });

  return steps;
}

function buildPenalSequence(penalChoice) {
  let heading = 'Quiet Decade';
  let fruit = 'Open contemplation — unhurried silence across ten beads.';
  if (penalChoice && penalChoice !== 'quiet') {
    const [setKey, idxStr] = penalChoice.split(':');
    const set = MYSTERY_SETS[setKey];
    const m = set && set.mysteries[Number(idxStr)];
    if (m) {
      heading = m.title;
      fruit = `${set.name} · ${m.fruit} — ${m.cue}`;
    }
  }

  const steps = [];
  steps.push({ kind: 'cross', eyebrow: 'Irish Penal Rosary', title: ROSARY_PRAYERS.signOfCross.title, text: ROSARY_PRAYERS.signOfCross.text, chime: 'start', penalIdx: 0 });
  steps.push({ kind: 'large', eyebrow: 'Irish Penal Rosary', title: heading, fruit, text: penalChoice === 'quiet' ? ROSARY_PRAYERS.quietDecade.text : ROSARY_PRAYERS.ourFather.text, penalIdx: 1 });
  for (let b = 1; b <= 10; b++) {
    steps.push({
      kind: 'small',
      eyebrow: `Irish Penal Rosary · Bead ${b} of 10`,
      title: `Hail Mary (${b} of 10)`,
      fruit: heading,
      text: penalChoice === 'quiet' ? ROSARY_PRAYERS.quietDecade.text : ROSARY_PRAYERS.hailMary.text,
      penalIdx: b + 1
    });
  }
  steps.push({ kind: 'large', eyebrow: 'Irish Penal Rosary', title: ROSARY_PRAYERS.gloryBe.title, fruit: heading, text: ROSARY_PRAYERS.gloryBe.text, chime: 'end', penalIdx: 12 });
  return steps;
}

function buildCelticCrossSvg(cx, topY, scale = 1, active = false) {
  const fill = active ? '#ffe58a' : '#c99b4d';
  const stroke = active ? '#fff6d6' : '#231a12';
  const glow = active ? ' filter="url(#rosaryGlow)"' : '';
  return `<g transform="translate(${cx}, ${topY}) scale(${scale})"${glow}>
    <circle cx="0" cy="18" r="11.5" fill="none" stroke="${fill}" stroke-width="3.6" />
    <circle cx="0" cy="18" r="11.5" fill="none" stroke="${stroke}" stroke-width="0.9" />
    <rect x="-4" y="0" width="8" height="46" rx="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
    <rect x="-15" y="13.5" width="30" height="8" rx="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
    <circle cx="0" cy="17.5" r="3.2" fill="${active ? '#fff9e0' : '#8f6928'}" />
  </g>`;
}

function renderBeadSvg(svg, mode, stepObj) {
  if (!svg) return;
  const cx = 180;

  if (mode === 'penal') {
    // Single-decade pocket ring inspired by the Irish Penal Rosary, Celtic cross anchored at bottom
    const cy = 158;
    const R = 98;
    const totalBeads = 10;
    const curPenal = stepObj.penalIdx || 0;
    const ring = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="rgba(224,168,38,0.24)" stroke-width="2" />`;
    const cord = `<line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + R + 28}" stroke="rgba(224,168,38,0.45)" stroke-width="2.2" />`;

    let beads = '';
    for (let i = 1; i <= totalBeads; i++) {
      // Distribute 10 beads gracefully around the ring starting just past the bottom anchor
      const ang = Math.PI / 2 + 0.34 + ((i - 1) / (totalBeads - 1)) * (Math.PI * 2 - 0.68);
      const x = cx + Math.cos(ang) * R;
      const y = cy + Math.sin(ang) * R;
      const active = curPenal === i + 1;
      const done = curPenal > i + 1;
      const r = active ? 12.5 : 9.2;
      const fill = active ? '#ffe58a' : (done ? '#d9a441' : '#3a3048');
      const stroke = active ? '#fff4cc' : (done ? '#f7d682' : 'rgba(224,168,38,0.45)');
      const glow = active ? ' filter="url(#rosaryGlow)"' : '';
      beads += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 2.5 : 1.5}"${glow} />`;
    }

    const claspActive = curPenal === 1 || curPenal === 12;
    const clasp = `<circle cx="${cx}" cy="${cy + R}" r="${claspActive ? 8 : 6}" fill="${claspActive ? '#ffe58a' : '#8f6c38'}" stroke="#231a12" stroke-width="1.2"${claspActive ? ' filter="url(#rosaryGlow)"' : ''} />`;
    const crossActive = curPenal === 0 || curPenal === 12;
    const crossStem = buildCelticCrossSvg(cx, cy + R + 26, 1.05, crossActive);

    svg.innerHTML = `
      <defs>
        <filter id="rosaryGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      ${ring}
      ${cord}
      ${beads}
      ${clasp}
      ${crossStem}
    `;
    return;
  }

  // Full 5-Decade Pendant Rosary: upper oval loop (55 beads), center medallion, invitatory drop & bottom Celtic cross
  const cy = 140;
  const rx = 122;
  const ry = 104;
  const loop = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(224,168,38,0.22)" stroke-width="1.6" />`;
  const dropLine = `<line x1="${cx}" y1="${cy + ry}" x2="${cx}" y2="334" stroke="rgba(224,168,38,0.42)" stroke-width="1.8" />`;

  const activeDec = Number.isInteger(stepObj.decade) ? stepObj.decade : -1;
  const activeBead = Number.isInteger(stepObj.beadInDecade) ? stepObj.beadInDecade : -1;
  const bid = typeof stepObj.beadIndex === 'string' ? stepObj.beadIndex : '';
  const isClosing = bid.startsWith('close');
  const isOpening = bid.startsWith('open');

  let beads = '';
  const totalSlots = 55;
  for (let s = 0; s < totalSlots; s++) {
    const dec = Math.floor(s / 11);
    const local = s % 11; // 0 = Our Father, 1..10 = Hail Mary
    // Start just left of the bottom medallion and travel around the crown
    const ang = Math.PI / 2 + 0.14 + (s / totalSlots) * (Math.PI * 2 - 0.28);
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * ry;
    const isLarge = local === 0;

    let done = false;
    let active = false;
    if (isClosing) {
      done = true;
    } else if (activeDec >= 0) {
      if (dec < activeDec) done = true;
      else if (dec === activeDec) {
        if (activeBead === 11 || activeBead === 12) done = true;
        else if (local < activeBead) done = true;
        else if (local === activeBead) active = true;
      }
    }

    const r = active ? (isLarge ? 10 : 7.8) : (isLarge ? 7.2 : 4.6);
    const fill = active ? '#ffe58a' : (done ? '#d9a441' : (isLarge ? '#59442e' : '#352c42'));
    const stroke = active ? '#fff4cc' : (done ? '#f7d682' : 'rgba(224,168,38,0.38)');
    const glow = active ? ' filter="url(#rosaryGlow)"' : '';
    beads += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 2.1 : 1.05}"${glow} />`;
  }

  // Center pendant medallion (between crown loop and invitatory beads)
  const medY = cy + ry;
  const medActive = isClosing && bid !== 'close-2';
  const medFill = medActive ? '#ffe58a' : (activeDec >= 0 || isClosing ? '#c99b4d' : '#7b5c30');
  const med = `<ellipse cx="${cx}" cy="${medY}" rx="8" ry="9.5" fill="${medFill}" stroke="#231a12" stroke-width="1.2"${medActive ? ' filter="url(#rosaryGlow)"' : ''} />`;

  // Invitatory pendant beads: Our Father, 3 Hail Marys, Glory Be
  const dropSpecs = [
    { key: 'open-2', y: 264, r: 6.4 },
    { key: 'open-hm-1', y: 281, r: 4.8 },
    { key: 'open-hm-2', y: 295, r: 4.8 },
    { key: 'open-hm-3', y: 309, r: 4.8 },
    { key: 'open-glory', y: 325, r: 6.2 }
  ];
  const openOrder = ['open-0', 'open-1', 'open-2', 'open-hm-1', 'open-hm-2', 'open-hm-3', 'open-glory'];
  const curOpenIdx = openOrder.indexOf(bid);

  let dropBeads = '';
  dropSpecs.forEach(sp => {
    const spIdx = openOrder.indexOf(sp.key);
    const active = bid === sp.key;
    const done = !isOpening || (curOpenIdx > spIdx && spIdx >= 0);
    const r = active ? sp.r + 2.2 : sp.r;
    const fill = active ? '#ffe58a' : (done ? '#d9a441' : '#3d3147');
    const stroke = active ? '#fff4cc' : (done ? '#f7d682' : 'rgba(224,168,38,0.42)');
    dropBeads += `<circle cx="${cx}" cy="${sp.y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 2.1 : 1.1}"${active ? ' filter="url(#rosaryGlow)"' : ''} />`;
  });

  // Ringed Celtic cross anchored at bottom of pendant
  const crossActive = bid === 'open-0' || bid === 'open-1' || bid === 'close-2';
  const cross = buildCelticCrossSvg(cx, 336, 1.05, crossActive);

  svg.innerHTML = `
    <defs>
      <filter id="rosaryGlow" x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="4.5" result="blur" />
        <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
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

  render();
}
