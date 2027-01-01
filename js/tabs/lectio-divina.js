import { getLiturgicalDayKey, dayOfYear } from '../core/computus-math.js';
import { renderDropCapParagraph } from '../core/dropcap.js';
import { isChimesEnabled, getActiveBellProfile, synthesizeBell, playChime } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';
import { switchTab } from '../core/nav.js';
import {
  getBibleVersion,
  setBibleVersion,
  KJV_BOOK_IDS,
  getPsalmCrossRefLabel
} from '../core/psalm-map.js';

const LECTIO_STATE_KEY = 'abbey_lectio_divina_state';
const TIMER_PRESETS = [3, 5, 10, 15, 20];

const scrCache = { cpdv: new Map(), kjv: new Map() };
let lectionaryCache = null;
let curatedCache = null;

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadLectioState() {
  try {
    const raw = localStorage.getItem(LECTIO_STATE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      source: parsed.source === 'curated' ? 'curated' : 'lectionary',
      mode: parsed.mode === 'freeform' ? 'freeform' : 'guided',
      timerMinutes: TIMER_PRESETS.includes(Number(parsed.timerMinutes)) ? Number(parsed.timerMinutes) : 5,
      notes: (parsed.notes && typeof parsed.notes === 'object') ? parsed.notes : {}
    };
  } catch (e) {
    return { source: 'lectionary', mode: 'guided', timerMinutes: 5, notes: {} };
  }
}

function saveLectioState(st) {
  try { localStorage.setItem(LECTIO_STATE_KEY, JSON.stringify(st)); } catch (e) {}
}

async function fetchJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return res.json();
}

async function ensureLectionary() {
  if (!lectionaryCache) lectionaryCache = await fetchJson('./assets/data/library/lectionary_index.json');
  return lectionaryCache;
}

async function ensureCurated() {
  if (!curatedCache) curatedCache = await fetchJson('./assets/data/library/lectio_divina_daily.json');
  return curatedCache;
}

async function ensureBook(bookId, version = 'cpdv') {
  const ver = version === 'kjv' && KJV_BOOK_IDS.has(bookId) ? 'kjv' : 'cpdv';
  const cache = scrCache[ver];
  if (cache.has(bookId)) return cache.get(bookId);
  const path = ver === 'kjv'
    ? `./assets/data/library/kjv_${bookId}.json`
    : `./assets/data/scripture/${bookId}.json`;
  const data = await fetchJson(path);
  cache.set(bookId, data);
  return data;
}

async function resolvePassageText(ref, lectionary, version = 'cpdv') {
  if (!ref) return null;
  if (ref.canticleId) {
    const c = lectionary && lectionary.canticles && lectionary.canticles[ref.canticleId];
    if (!c) return null;
    return {
      ref: ref.ref || c.ref,
      response: ref.response || c.response || '',
      verses: c.verses || [],
      bookId: null,
      chapter: null,
      version: null
    };
  }
  const activeVer = version === 'kjv' && KJV_BOOK_IDS.has(ref.bookId) ? 'kjv' : 'cpdv';
  const book = await ensureBook(ref.bookId, activeVer);
  const ch = (book.chapters && book.chapters[ref.chapter - 1]) || [];
  const start = Math.max(1, ref.vStart || 1);
  const end = Math.min(ch.length, ref.vEnd || ch.length);
  const crossRef = ref.bookId === 'psalms' ? getPsalmCrossRefLabel(ref.chapter) : null;
  const baseRef = ref.ref || `${book.title} ${ref.chapter}:${start}${end > start ? `–${end}` : ''}`;
  return {
    ref: crossRef && !baseRef.includes('Vulgate') ? `${baseRef} (${crossRef.replace(/^Psalm \d+ · /, '')})` : baseRef,
    response: ref.response || '',
    verses: ch.slice(start - 1, end),
    bookId: ref.bookId,
    chapter: ref.chapter,
    version: activeVer
  };
}

function resolveLectionaryEntry(dayKey, lex) {
  if (dayKey.solemnityKey && lex.solemnities && lex.solemnities[dayKey.solemnityKey]) {
    const s = lex.solemnities[dayKey.solemnityKey];
    return { ...s, title: s.title || dayKey.title };
  }
  const season = dayKey.season === 'triduum' ? 'lent' : dayKey.season;
  if (dayKey.dayOfWeek === 0) {
    const arr = (lex.sundays && lex.sundays[season]) || lex.sundays.ordinary;
    const idx = Math.max(0, (dayKey.weekNumber - 1) % arr.length);
    const entry = arr[idx];
    const gRef = entry.gospel[dayKey.sundayCycle] || entry.gospel.A;
    return {
      title: dayKey.title,
      firstReading: entry.firstReading || null,
      firstReadingRef: entry.firstReadingRef || null,
      secondReadingRef: entry.secondReadingRef || null,
      psalm: entry.psalm,
      gospel: gRef
    };
  }
  const arr = (lex.weekdays && lex.weekdays[season]) || lex.weekdays.ordinary;
  const cycleOffset = dayKey.weekdayCycle === 'II' ? 3 : 0;
  const idx = (Math.max(0, dayKey.weekNumber - 1) * 6 + Math.max(0, dayKey.dayOfWeek - 1) + cycleOffset) % arr.length;
  const entry = arr[idx];
  return {
    title: dayKey.title,
    firstReading: entry.firstReading || null,
    firstReadingRef: entry.firstReadingRef || null,
    secondReadingRef: null,
    psalm: entry.psalm,
    gospel: entry.gospel
  };
}

const COLOR_HEX = {
  white: '#e0a826',
  purple: '#8e5aa3',
  red: '#c43e22',
  green: '#2e8b67'
};

let modalEl = null;
let state = loadLectioState();
let currentDate = new Date();
let customPassage = null; // { bookId, chapter, vStart, vEnd, refLabel, title }
let timerInterval = null;
let timerRemainingSec = 0;
let timerRunning = false;
let activeStepIdx = 0;

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerRunning = false;
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function ringSoftBelfryChime() {
  if (!isChimesEnabled()) return;
  try {
    const profile = getActiveBellProfile();
    synthesizeBell(profile, 0.55);
  } catch (e) {
    playChime(523.25, 1.4, 0.03);
  }
}

function ensureModal() {
  if (modalEl) return modalEl;
  modalEl = document.createElement('div');
  modalEl.id = 'lectioModalBackdrop';
  modalEl.className = 'modal-backdrop hidden';
  modalEl.setAttribute('role', 'dialog');
  modalEl.setAttribute('aria-modal', 'true');
  modalEl.setAttribute('aria-label', 'Lectio Divina');
  modalEl.innerHTML = `<div class="modal-card lectio-modal-card" id="lectioModalCard"></div>`;
  document.body.appendChild(modalEl);

  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeLectio();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) closeLectio();
  });
  return modalEl;
}

export function closeLectio() {
  stopTimer();
  if (modalEl) modalEl.classList.add('hidden');
}

function noteKeyForCurrent(dayKey, curatedEntry) {
  if (customPassage) return `passage:${customPassage.bookId}:${customPassage.chapter}:${customPassage.vStart || 1}`;
  if (state.source === 'curated' && curatedEntry) return `curated:day-${curatedEntry.day}`;
  return `lectio:${dayKey.dateKey}`;
}

async function renderModal() {
  const wrap = ensureModal();
  const card = wrap.querySelector('#lectioModalCard');
  card.innerHTML = `<div class="library-empty" style="padding:28px;">Gathering today’s sacred readings…</div>`;

  try {
    const [lex, curated] = await Promise.all([ensureLectionary(), ensureCurated()]);
    const dayKey = getLiturgicalDayKey(currentDate);
    const curatedEntries = curated.entries || [];
    const curatedEntry = curatedEntries[dayOfYear(currentDate) % curatedEntries.length];
    const isCustom = Boolean(customPassage);
    const activeVer = getBibleVersion();
    const verLabel = activeVer === 'kjv' ? 'KJV' : 'CPDV';

    let title = '';
    let eyebrow = '';
    let citationsHtml = '';
    let blocks = [];
    let prompts = lex.seasonPrompts[dayKey.season] || lex.seasonPrompts.ordinary;
    let libraryTarget = null;
    let noteKey = noteKeyForCurrent(dayKey, curatedEntry);

    if (isCustom) {
      const pText = await resolvePassageText(customPassage, lex, activeVer);
      title = customPassage.title || pText.ref;
      eyebrow = `Library Passage · ${pText.ref}`;
      blocks = [{ label: `Sacred Text (${(pText.version || 'cpdv').toUpperCase()})`, ...pText }];
      libraryTarget = { bookId: customPassage.bookId, chapter: customPassage.chapter };
    } else if (state.source === 'curated' && curatedEntry) {
      const pText = await resolvePassageText(curatedEntry.passage, lex, activeVer);
      title = curatedEntry.title;
      eyebrow = `Abbey Curated · Day ${curatedEntry.day} of ${curatedEntries.length} · ${curatedEntry.theme}`;
      prompts = curatedEntry.prompts || prompts;
      blocks = [{ label: `${curatedEntry.refLabel} (${(pText.version || 'cpdv').toUpperCase()})`, ...pText }];
      libraryTarget = { bookId: curatedEntry.passage.bookId, chapter: curatedEntry.passage.chapter };
    } else {
      const lexEntry = resolveLectionaryEntry(dayKey, lex);
      title = lexEntry.title;
      const swatch = COLOR_HEX[dayKey.color] || '#e0a826';
      eyebrow = `<span class="lectio-swatch" style="background:${swatch}"></span>${esc(dayKey.seasonLabel)} · Year ${dayKey.sundayCycle} / Weekday ${dayKey.weekdayCycle} · ${esc(dayKey.dateKey)}`;
      const cites = [];
      if (lexEntry.firstReadingRef && !lexEntry.firstReading) cites.push(`First Reading: ${esc(lexEntry.firstReadingRef)}`);
      if (lexEntry.secondReadingRef) cites.push(`Second Reading: ${esc(lexEntry.secondReadingRef)}`);
      if (cites.length) citationsHtml = `<div class="lectio-citations">${cites.join(' &nbsp;·&nbsp; ')}</div>`;

      if (lexEntry.firstReading) {
        const fr = await resolvePassageText(lexEntry.firstReading, lex, activeVer);
        if (fr) blocks.push({ label: `First Reading · ${fr.ref}${fr.version ? ` (${fr.version.toUpperCase()})` : ''}`, ...fr });
      }
      if (lexEntry.psalm) {
        const ps = await resolvePassageText(lexEntry.psalm, lex, activeVer);
        if (ps) blocks.push({ label: `Responsorial Psalm · ${ps.ref}${ps.version ? ` (${ps.version.toUpperCase()})` : ''}`, ...ps });
      }
      if (lexEntry.gospel) {
        const gp = await resolvePassageText(lexEntry.gospel, lex, activeVer);
        if (gp) {
          blocks.push({ label: `Gospel · ${gp.ref}${gp.version ? ` (${gp.version.toUpperCase()})` : ''}`, ...gp });
          libraryTarget = { bookId: gp.bookId, chapter: gp.chapter };
        }
      }
    }

    const supportsKjv = blocks.some(b => b.bookId && KJV_BOOK_IDS.has(b.bookId));

    const steps = [
      { key: 'lectio', label: 'I. Lectio', sub: 'Read slowly', prompt: prompts.lectio },
      { key: 'meditatio', label: 'II. Meditatio', sub: 'Listen within', prompt: prompts.meditatio },
      { key: 'oratio', label: 'III. Oratio', sub: 'Respond in prayer', prompt: prompts.oratio },
      { key: 'contemplatio', label: 'IV. Contemplatio', sub: 'Rest in stillness', prompt: prompts.contemplatio }
    ];
    if (activeStepIdx < 0 || activeStepIdx >= steps.length) activeStepIdx = 0;

    if (!timerRunning && timerRemainingSec === 0) {
      timerRemainingSec = state.timerMinutes * 60;
    }

    const savedNote = state.notes[noteKey] || '';

    card.innerHTML = `
      <div class="lectio-head">
        <div>
          <div class="lectio-eyebrow">${isCustom || state.source === 'curated' ? esc(eyebrow) : eyebrow}</div>
          <h3 class="font-title lectio-title">${esc(title)}</h3>
          ${citationsHtml}
        </div>
        <button id="lectioCloseBtn" type="button" class="pill-btn" aria-label="Close Lectio Divina">✕</button>
      </div>

      <div class="lectio-toolbar">
        ${!isCustom ? `
          <div class="lib-toggle-group" role="group" aria-label="Reading Source">
            <button type="button" class="pill-btn${state.source === 'lectionary' ? ' active' : ''}" data-lectio-source="lectionary">Daily Lectionary</button>
            <button type="button" class="pill-btn${state.source === 'curated' ? ' active' : ''}" data-lectio-source="curated">Abbey Curated</button>
          </div>
        ` : `<button id="lectioBackDailyBtn" type="button" class="pill-btn">← Today’s Lectionary</button>`}
        ${supportsKjv ? `
          <div class="lib-toggle-group lectio-ver-toggle" role="group" aria-label="Bible Translation">
            <button type="button" class="pill-btn${activeVer === 'cpdv' ? ' active' : ''}" data-lectio-ver="cpdv" aria-pressed="${activeVer === 'cpdv'}">CPDV</button>
            <button type="button" class="pill-btn${activeVer === 'kjv' ? ' active' : ''}" data-lectio-ver="kjv" aria-pressed="${activeVer === 'kjv'}">KJV</button>
          </div>
        ` : ''}
        <div class="lib-toggle-group" role="group" aria-label="Prayer Mode">
          <button type="button" class="pill-btn${state.mode === 'guided' ? ' active' : ''}" data-lectio-mode="guided">Guided</button>
          <button type="button" class="pill-btn${state.mode === 'freeform' ? ' active' : ''}" data-lectio-mode="freeform">Freeform</button>
        </div>
      </div>

      <div class="lectio-readings">
        ${blocks.map(b => `
          <div class="lectio-block">
            <div class="lectio-block-label">${esc(b.label)}</div>
            ${b.response ? `<div class="lectio-response"><strong>℟.</strong> ${esc(b.response)}</div>` : ''}
            <div class="lectio-passage-text">
              ${b.verses.map((v, i) => i === 0 ? renderDropCapParagraph(v, { tag: 'p' }) : `<p>${esc(v)}</p>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>

      ${state.mode === 'guided' ? `
        <div class="lectio-guided-box">
          <div class="lectio-steps-nav" role="tablist" aria-label="Guigo II Four Movements">
            ${steps.map((s, i) => `<button type="button" class="pill-btn${i === activeStepIdx ? ' active' : ''}" data-lectio-step="${i}">${esc(s.label)}</button>`).join('')}
          </div>
          <div class="lectio-step-card">
            <small>${esc(steps[activeStepIdx].sub)}</small>
            <p>${esc(steps[activeStepIdx].prompt)}</p>
          </div>
        </div>
      ` : ''}

      <div class="lectio-tools-grid">
        <div class="lectio-timer-box">
          <div class="lectio-tool-label">Stillness Timer</div>
          <div class="lectio-timer-presets">
            ${TIMER_PRESETS.map(m => `<button type="button" class="pill-btn${state.timerMinutes === m ? ' active' : ''}" data-lectio-min="${m}">${m}m</button>`).join('')}
          </div>
          <div class="lectio-timer-row">
            <span id="lectioClock" class="lectio-clock">${formatClock(timerRemainingSec)}</span>
            <button id="lectioTimerStartBtn" type="button" class="calm-btn">${timerRunning ? 'Pause' : 'Begin'}</button>
            <button id="lectioTimerResetBtn" type="button" class="pill-btn">Reset</button>
          </div>
        </div>

        <div class="lectio-journal-box">
          <div class="lectio-tool-label">Quiet Notes <span id="lectioSaveStatus" class="lectio-save-status">Saved locally</span></div>
          <textarea id="lectioNoteInput" class="cell-input lectio-textarea" rows="4" placeholder="Write a word, phrase, or prayer that lingered…">${esc(savedNote)}</textarea>
        </div>
      </div>

      <div class="lectio-foot">
        ${libraryTarget ? `<button id="lectioOpenLibBtn" type="button" class="pill-btn">📖 Open Full Chapter in Library →</button>` : '<span></span>'}
        <button id="lectioDoneBtn" type="button" class="pill-btn">Close</button>
      </div>
    `;

    // Bind close
    card.querySelector('#lectioCloseBtn').addEventListener('click', closeLectio);
    card.querySelector('#lectioDoneBtn').addEventListener('click', closeLectio);

    // Back to daily
    const backBtn = card.querySelector('#lectioBackDailyBtn');
    if (backBtn) backBtn.addEventListener('click', () => { customPassage = null; renderModal(); });

    // Source toggle
    card.querySelectorAll('[data-lectio-source]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.source = btn.getAttribute('data-lectio-source');
        saveLectioState(state);
        activeStepIdx = 0;
        renderModal();
      });
    });

    // Bible translation toggle (CPDV | KJV) synced with abbey_bible_version
    card.querySelectorAll('[data-lectio-ver]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextVer = btn.getAttribute('data-lectio-ver');
        setBibleVersion(nextVer);
        window.dispatchEvent(new CustomEvent('abbey:bible-version-changed', { detail: { version: nextVer } }));
        playChime(587.33, 0.25, 0.01);
        renderModal();
      });
    });

    // Mode toggle
    card.querySelectorAll('[data-lectio-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mode = btn.getAttribute('data-lectio-mode');
        saveLectioState(state);
        renderModal();
      });
    });

    // Guided step pills
    card.querySelectorAll('[data-lectio-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeStepIdx = Number(btn.getAttribute('data-lectio-step')) || 0;
        renderModal();
      });
    });

    // Timer presets
    card.querySelectorAll('[data-lectio-min]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopTimer();
        state.timerMinutes = Number(btn.getAttribute('data-lectio-min')) || 5;
        timerRemainingSec = state.timerMinutes * 60;
        saveLectioState(state);
        renderModal();
      });
    });

    // Timer start/pause/reset
    const startBtn = card.querySelector('#lectioTimerStartBtn');
    const resetBtn = card.querySelector('#lectioTimerResetBtn');
    const clockEl = card.querySelector('#lectioClock');

    if (startBtn) {
      startBtn.addEventListener('click', () => {
        if (timerRunning) {
          stopTimer();
          startBtn.textContent = 'Resume';
          return;
        }
        if (timerRemainingSec <= 0) timerRemainingSec = state.timerMinutes * 60;
        timerRunning = true;
        startBtn.textContent = 'Pause';
        ringSoftBelfryChime();
        timerInterval = setInterval(() => {
          timerRemainingSec -= 1;
          if (clockEl) clockEl.textContent = formatClock(timerRemainingSec);
          if (timerRemainingSec <= 0) {
            stopTimer();
            timerRemainingSec = 0;
            startBtn.textContent = 'Begin';
            ringSoftBelfryChime();
            showToast('Stillness concluded — peace be with you.');
          }
        }, 1000);
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        stopTimer();
        timerRemainingSec = state.timerMinutes * 60;
        if (clockEl) clockEl.textContent = formatClock(timerRemainingSec);
        if (startBtn) startBtn.textContent = 'Begin';
      });
    }

    // Journal note auto-save
    const noteEl = card.querySelector('#lectioNoteInput');
    const saveStatus = card.querySelector('#lectioSaveStatus');
    if (noteEl) {
      let saveT = null;
      const flush = () => {
        state.notes[noteKey] = noteEl.value;
        saveLectioState(state);
        if (saveStatus) saveStatus.textContent = 'Saved';
      };
      noteEl.addEventListener('input', () => {
        if (saveStatus) saveStatus.textContent = 'Saving…';
        clearTimeout(saveT);
        saveT = setTimeout(flush, 250);
      });
      noteEl.addEventListener('blur', flush);
    }

    // Open full chapter in Library
    const openLibBtn = card.querySelector('#lectioOpenLibBtn');
    if (openLibBtn && libraryTarget) {
      openLibBtn.addEventListener('click', () => {
        closeLectio();
        switchTab('library');
        window.dispatchEvent(new CustomEvent('abbey:open-scripture', {
          detail: { bookId: libraryTarget.bookId, chapter: libraryTarget.chapter }
        }));
      });
    }
  } catch (e) {
    card.innerHTML = `<div class="library-empty" style="padding:24px;">Could not load Lectio Divina readings. Ensure offline files are cached.<br><br><button type="button" class="pill-btn" id="lectioErrClose">Close</button></div>`;
    const c = card.querySelector('#lectioErrClose');
    if (c) c.addEventListener('click', closeLectio);
  }
}

export function openLectioDivina(options = {}) {
  stopTimer();
  timerRemainingSec = (state.timerMinutes || 5) * 60;
  activeStepIdx = 0;
  if (options.passage) {
    customPassage = options.passage;
    currentDate = options.date ? new Date(options.date) : new Date();
  } else {
    customPassage = null;
    currentDate = options.date ? new Date(options.date) : new Date();
    if (options.source === 'lectionary' || options.source === 'curated') {
      state.source = options.source;
      saveLectioState(state);
    }
  }
  const wrap = ensureModal();
  wrap.classList.remove('hidden');
  renderModal();
}

export function initLectioDivina() {
  window.AbbeyLectio = { open: openLectioDivina, close: closeLectio };
  window.addEventListener('abbey:open-lectio', (e) => openLectioDivina((e && e.detail) || {}));
  const cellBtn = document.getElementById('cellLectioBtn');
  if (cellBtn) {
    cellBtn.addEventListener('click', () => openLectioDivina({ date: new Date(), source: 'lectionary' }));
  }
}
