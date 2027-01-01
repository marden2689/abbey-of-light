import { switchTab } from '../core/nav.js';
import { playChime } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { renderDropCapParagraph } from '../core/dropcap.js';
import { dayOfYear } from '../core/computus-math.js';
import { emitGardenEvent } from '../core/garden-events.js';

const CELL_KEY = 'abbey_cell_entries_v1';
const dataCache = new Map();

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isFeastToday(feastMonth, feastDay) {
  if (!feastMonth || !feastDay) return false;
  const now = new Date();
  return (now.getMonth() + 1) === Number(feastMonth) && now.getDate() === Number(feastDay);
}

function feastBadge(entry) {
  if (!isFeastToday(entry.feastMonth, entry.feastDay)) return '';
  return `<span class="lib-feast-badge" title="Celebrated today">✦ Feast Day Today</span>`;
}

function sendEntryToCell(title, body, tags = ['library']) {
  try {
    const arr = JSON.parse(localStorage.getItem(CELL_KEY) || '[]');
    if (!Array.isArray(arr)) return;
    const now = new Date();
    const h = now.getHours();
    const hour = h < 6 ? 'Lauds' : (h < 12 ? 'Terce' : (h < 18 ? 'None' : 'Vespers'));
    arr.unshift({
      id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title,
      body,
      category: 'Passage',
      tags,
      createdAt: now.getTime(),
      dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      hour,
      starred: false
    });
    localStorage.setItem(CELL_KEY, JSON.stringify(arr));
    playChime(587.33, 0.55, 0.018);
    showToast(`Sent “${title}” to The Cell.`);
    try { checkAllUnlocks(true); } catch (e) {}
  } catch (e) {
    showToast('Could not save to The Cell.');
  }
}

export async function loadCollection(name) {
  emitGardenEvent('library_read', { collection: name });
  if (dataCache.has(name)) return dataCache.get(name);
  const res = await fetch(`./assets/data/library/${name}.json`);
  if (!res.ok) throw new Error(`Could not load ${name}`);
  const data = await res.json();
  dataCache.set(name, data);
  return data;
}

export function createCollectionsView({ onCrossRef }) {
  let activeSaintGroup = 'patrons-ireland';
  let activeGlossaryTab = 'symbols';
  let glossaryQuery = '';
  let activeSayingsTab = 'desert';

  function bindSendButtons(container) {
    container.querySelectorAll('[data-col-send]').forEach(btn => {
      btn.addEventListener('click', () => {
        const title = btn.getAttribute('data-send-title') || 'Library Passage';
        const body = btn.getAttribute('data-send-body') || '';
        const tag = btn.getAttribute('data-send-tag') || 'library';
        sendEntryToCell(title, body, ['library', tag]);
      });
    });
  }

  function bindCrossRefs(container) {
    container.querySelectorAll('[data-col-xref]').forEach(btn => {
      btn.addEventListener('click', () => {
        const col = btn.getAttribute('data-col-xref');
        const id = btn.getAttribute('data-col-xref-id');
        if (onCrossRef) onCrossRef(col, id);
      });
    });
  }

  async function renderApostles(indexEl, readerEl, activeId, setActive) {
    const data = await loadCollection('apostles_of_ireland');
    const list = data.entries || [];
    if (indexEl) {
      indexEl.innerHTML = list.map(s => `
        <button type="button" class="lib-index-item${s.id === activeId ? ' active' : ''}" data-col-id="${esc(s.id)}">
          <span class="lib-item-icon" aria-hidden="true">✠</span>
          <span class="lib-item-copy">
            <strong>${esc(s.name)} ${feastBadge(s)}</strong>
            <small>${esc(s.feast)} · ${esc(s.gaelicName || '')}</small>
          </span>
        </button>
      `).join('');
      indexEl.querySelectorAll('[data-col-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          setActive(btn.getAttribute('data-col-id'));
          playChime(523.25, 0.25, 0.01);
        });
      });
    }

    const item = list.find(x => x.id === activeId) || list[0];
    if (!readerEl || !item) return;
    const intro = data.intro;
    readerEl.innerHTML = `
      <div class="lib-intro-callout">
        <div class="lib-eyebrow">✠ Introductory Header · ${esc(intro.epithet)} · Feast: ${esc(intro.feast)} ${feastBadge(intro)}</div>
        <strong>${esc(intro.name)}</strong> <span class="lib-gaelic">(${esc(intro.gaelicName)} · ${esc(intro.dates)})</span>
        <p>${esc(intro.note)}</p>
      </div>
      <div class="lib-reader-head">
        <div>
          <div class="lib-eyebrow">✠ ${esc(data.title)} · Feast: ${esc(item.feast)} ${feastBadge(item)}</div>
          <h3 class="font-title lib-reader-title">${esc(item.name)}</h3>
          <div class="lib-reader-sub">${esc(item.gaelicName)} · ${esc(item.abbey)} (${esc(item.dates)})</div>
        </div>
        <button type="button" class="calm-btn lib-send-btn" data-col-send="1" data-send-title="${esc(item.name)}" data-send-body="${esc(item.bio[0] + '\n\n' + item.prayer)}" data-send-tag="apostles">📜 Send to Cell</button>
      </div>
      <div class="lib-reader-body">
        ${item.bio.map((p, i) => i === 0 ? renderDropCapParagraph(p) : `<p>${esc(p)}</p>`).join('')}
        <div class="lib-meta-box"><strong>Patronage:</strong> ${esc(item.patronage)}</div>
        <blockquote class="lib-prayer-callout"><strong>Monastic Prayer:</strong> ${esc(item.prayer)}</blockquote>
      </div>
    `;
    bindSendButtons(readerEl);
  }

  async function renderSaints(indexEl, readerEl, activeId, setActive, subBarEl) {
    const data = await loadCollection('saints_british_isles');
    const groups = data.collections || [];
    const activeGroup = groups.find(g => g.id === activeSaintGroup) || groups[0];
    const entries = activeGroup.entries || [];
    const item = entries.find(x => x.id === activeId) || entries[0];

    const groupTabsHtml = `
      <div class="lib-group-tabs" role="tablist" aria-label="Saint Lineages">
        ${groups.map(g => `<button type="button" class="pill-btn${g.id === activeGroup.id ? ' active' : ''}" data-saint-grp="${esc(g.id)}">${esc(g.title)}</button>`).join('')}
      </div>
    `;
    const bindGroupTabs = (root) => {
      if (!root) return;
      root.querySelectorAll('[data-saint-grp]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeSaintGroup = btn.getAttribute('data-saint-grp');
          const nextGrp = groups.find(g => g.id === activeSaintGroup);
          setActive(nextGrp && nextGrp.entries[0] ? nextGrp.entries[0].id : null);
        });
      });
    };

    if (subBarEl) {
      subBarEl.innerHTML = groupTabsHtml;
      subBarEl.classList.remove('hidden');
      bindGroupTabs(subBarEl);
    }

    if (indexEl) {
      indexEl.innerHTML = (subBarEl ? '' : groupTabsHtml) + entries.map(s => `
        <button type="button" class="lib-index-item${item && s.id === item.id ? ' active' : ''}" data-col-id="${esc(s.id)}">
          <span class="lib-item-icon" aria-hidden="true">✦</span>
          <span class="lib-item-copy">
            <strong>${esc(s.name)} ${feastBadge(s)}</strong>
            <small>${esc(s.feast)} · ${esc(s.region || '')}</small>
          </span>
        </button>
      `).join('');

      if (!subBarEl) bindGroupTabs(indexEl);
      indexEl.querySelectorAll('[data-col-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          setActive(btn.getAttribute('data-col-id'));
          playChime(523.25, 0.25, 0.01);
        });
      });
    }

    if (!readerEl || !item) return;
    readerEl.innerHTML = `
      <div class="lib-reader-head">
        <div>
          <div class="lib-eyebrow">✦ ${esc(activeGroup.title)} · Feast: ${esc(item.feast)} ${feastBadge(item)}</div>
          <h3 class="font-title lib-reader-title">${esc(item.name)}</h3>
          <div class="lib-reader-sub">${esc(item.epithet ? item.epithet + ' · ' : '')}${esc(item.region || '')}${item.dates ? ` (${esc(item.dates)})` : ''}</div>
        </div>
        <button type="button" class="calm-btn lib-send-btn" data-col-send="1" data-send-title="${esc(item.name)}" data-send-body="${esc(item.bio[0] + '\n\n' + item.prayer)}" data-send-tag="saints">📜 Send to Cell</button>
      </div>
      <div class="lib-reader-body">
        ${item.bio.map((p, i) => i === 0 ? renderDropCapParagraph(p) : `<p>${esc(p)}</p>`).join('')}
        ${item.crossRef ? `<div class="lib-next-door"><button type="button" class="pill-btn lib-jump-btn" data-col-xref="${esc(item.crossRef.collection)}" data-col-xref-id="${esc(item.crossRef.id)}">${esc(item.crossRef.label)} →</button></div>` : ''}
        <blockquote class="lib-prayer-callout"><strong>Prayer:</strong> ${esc(item.prayer)}</blockquote>
      </div>
    `;
    bindSendButtons(readerEl);
    bindCrossRefs(readerEl);
  }

  async function renderSacredYear(indexEl, readerEl, subBarEl) {
    const data = await loadCollection('liturgical_and_gaelic_year');
    const noteHtml = `
      <div class="lib-index-note">
        <strong>${esc(data.title)}</strong>
        <small>Liturgical Calendar, Four Gaelic Festivals &amp; Inculturation Essay</small>
      </div>
    `;
    if (subBarEl) {
      subBarEl.innerHTML = noteHtml;
      subBarEl.classList.remove('hidden');
    }
    if (indexEl) {
      indexEl.innerHTML = `
        ${subBarEl ? '' : noteHtml}
        <a class="lib-index-item" href="#sy-part1"><span class="lib-item-icon">I</span><span class="lib-item-copy"><strong>Liturgical Calendar</strong><small>Seasons, Colors &amp; Hours</small></span></a>
        <a class="lib-index-item" href="#sy-part2"><span class="lib-item-icon">II</span><span class="lib-item-copy"><strong>Four Gaelic Festivals</strong><small>Imbolc · Beltane · Lughnasadh · Samhain</small></span></a>
        <a class="lib-index-item" href="#sy-part3"><span class="lib-item-icon">III</span><span class="lib-item-copy"><strong>Why They Remained Vital</strong><small>Historical Essay</small></span></a>
      `;
    }
    if (!readerEl) return;
    readerEl.innerHTML = `
      <div class="lib-reader-head">
        <div>
          <div class="lib-eyebrow">☉ Reference Folio</div>
          <h3 class="font-title lib-reader-title">${esc(data.title)}</h3>
          <div class="lib-reader-sub">${esc(data.subtitle)}</div>
        </div>
        <button type="button" class="pill-btn lib-jump-btn" id="syOpenComputusBtn">Open Computus →</button>
      </div>
      <div class="lib-reader-body">
        <div id="sy-part1" class="lib-section">
          <h4>Part 1 — The Liturgical Calendar</h4>
          <div class="sy-grid">
            ${data.liturgicalSeasons.map(s => `
              <div class="sy-card">
                <div class="sy-card-head"><span class="sy-swatch" style="background:${esc(s.colorHex)}"></span><strong>${esc(s.name)}</strong></div>
                <small>${esc(s.color)} · ${esc(s.timing)}</small>
                <p>${esc(s.note)}</p>
              </div>
            `).join('')}
          </div>
          <h4>The Four Liturgical Colors</h4>
          <div class="sy-grid">
            ${data.liturgicalColors.map(c => `
              <div class="sy-card">
                <div class="sy-card-head"><span class="sy-swatch" style="background:${esc(c.hex)}"></span><strong>${esc(c.name)}</strong></div>
                <p>${esc(c.meaning)}</p>
              </div>
            `).join('')}
          </div>
          <h4>Fixed vs. Movable Feasts</h4>
          ${data.feastTypes.map(ft => `<p><strong>${esc(ft.heading)}:</strong> ${esc(ft.body)}</p>`).join('')}
          <h4>The Daily Canonical Hours</h4>
          <div class="sy-hours-list">
            ${data.canonicalHours.map(h => `<div class="sy-hour-row"><strong>${esc(h.name)}</strong> <span>${esc(h.time)}</span><p>${esc(h.note)}</p></div>`).join('')}
          </div>
        </div>

        <div id="sy-part2" class="lib-section">
          <h4>Part 2 — The Four Gaelic Festivals</h4>
          <div class="sy-grid">
            ${data.gaelicFestivals.map(f => `
              <div class="sy-card">
                <div class="sy-card-head"><strong>${esc(f.name)}</strong> <span class="lib-gaelic">${esc(f.date)}</span></div>
                <small>${esc(f.gaelicName)} · ${esc(f.christian)}</small>
                <p>${esc(f.body)}</p>
              </div>
            `).join('')}
          </div>
        </div>

        <div id="sy-part3" class="lib-section">
          <h4>Part 3 — ${esc(data.essay.title)}</h4>
          ${data.essay.sections.map((sec, idx) => `
            <div class="sy-essay-sec">
              <strong>${esc(sec.heading)}</strong>
              ${idx === 0 ? renderDropCapParagraph(sec.body) : `<p>${esc(sec.body)}</p>`}
            </div>
          `).join('')}
          <div class="lib-next-door">
            <span class="lib-next-label">Explore Live Wheel:</span>
            <button type="button" class="pill-btn lib-jump-btn" id="syOpenComputusBtn2">Open Computus →</button>
          </div>
        </div>
      </div>
    `;
    readerEl.querySelectorAll('#syOpenComputusBtn, #syOpenComputusBtn2').forEach(b => {
      b.addEventListener('click', () => switchTab('computus'));
    });
  }

  async function renderGlossaries(indexEl, readerEl, rerender, subBarEl) {
    const data = await loadCollection('glossaries');
    const items = (activeGlossaryTab === 'symbols' ? data.symbols : data.glossary) || [];
    const q = glossaryQuery.trim().toLowerCase();
    const filtered = q ? items.filter(x => x.term.toLowerCase().includes(q) || x.def.toLowerCase().includes(q)) : items;

    const noteHtml = `
      <div class="lib-index-note">
        <strong>A–Z Reference</strong>
        <small>${data.symbols.length} Christian Symbols · ${data.glossary.length} Monastic Terms</small>
      </div>
    `;
    if (subBarEl) {
      subBarEl.innerHTML = noteHtml;
      subBarEl.classList.remove('hidden');
    }
    if (indexEl) {
      indexEl.innerHTML = `
        ${subBarEl ? '' : noteHtml}
        <button type="button" class="lib-index-item${activeGlossaryTab === 'symbols' ? ' active' : ''}" data-gl-tab="symbols"><span class="lib-item-icon">❖</span><span class="lib-item-copy"><strong>Christian Symbols</strong><small>${data.symbols.length} entries</small></span></button>
        <button type="button" class="lib-index-item${activeGlossaryTab === 'glossary' ? ' active' : ''}" data-gl-tab="glossary"><span class="lib-item-icon">✒</span><span class="lib-item-copy"><strong>Monastic Glossary</strong><small>${data.glossary.length} entries</small></span></button>
      `;
      indexEl.querySelectorAll('[data-gl-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeGlossaryTab = btn.getAttribute('data-gl-tab');
          rerender();
        });
      });
    }

    if (!readerEl) return;
    readerEl.innerHTML = `
      <div class="lib-reader-head">
        <div>
          <div class="lib-eyebrow">📖 ${activeGlossaryTab === 'symbols' ? 'Christian Symbols' : 'Celtic & British Isles Monastic Glossary'}</div>
          <h3 class="font-title lib-reader-title">${esc(data.title)}</h3>
          <div class="lib-reader-sub">${filtered.length} of ${items.length} entries shown</div>
        </div>
      </div>
      <div class="gl-toolbar">
        <div class="lib-toggle-group">
          <button type="button" class="pill-btn${activeGlossaryTab === 'symbols' ? ' active' : ''}" data-gl-tab="symbols">Christian Symbols (${data.symbols.length})</button>
          <button type="button" class="pill-btn${activeGlossaryTab === 'glossary' ? ' active' : ''}" data-gl-tab="glossary">Monastic Glossary (${data.glossary.length})</button>
        </div>
        <input id="glFilterInput" type="search" class="cell-input library-search-input gl-filter" value="${esc(glossaryQuery)}" placeholder="Filter terms…" aria-label="Filter glossary terms" />
      </div>
      <div class="gl-list">
        ${filtered.length
          ? filtered.map(entry => `
            <div class="gl-item">
              <strong>${esc(entry.term)}</strong>
              <p>${esc(entry.def)}</p>
            </div>
          `).join('')
          : `<div class="library-empty">No terms match “${esc(glossaryQuery)}”.</div>`
        }
      </div>
    `;
    readerEl.querySelectorAll('[data-gl-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeGlossaryTab = btn.getAttribute('data-gl-tab');
        rerender();
      });
    });
    const fInput = readerEl.querySelector('#glFilterInput');
    if (fInput) {
      fInput.addEventListener('input', () => {
        glossaryQuery = fInput.value || '';
        const listEl = readerEl.querySelector('.gl-list');
        const subEl = readerEl.querySelector('.lib-reader-sub');
        const ql = glossaryQuery.trim().toLowerCase();
        const next = ql ? items.filter(x => x.term.toLowerCase().includes(ql) || x.def.toLowerCase().includes(ql)) : items;
        if (subEl) subEl.textContent = `${next.length} of ${items.length} entries shown`;
        if (listEl) {
          listEl.innerHTML = next.length
            ? next.map(e => `<div class="gl-item"><strong>${esc(e.term)}</strong><p>${esc(e.def)}</p></div>`).join('')
            : `<div class="library-empty">No terms match “${esc(glossaryQuery)}”.</div>`;
        }
      });
    }
  }

  async function renderLegends(indexEl, readerEl, activeId, setActive) {
    const data = await loadCollection('legends_of_the_isles');
    const list = data.entries || [];
    if (indexEl) {
      indexEl.innerHTML = list.map(l => `
        <button type="button" class="lib-index-item${l.id === activeId ? ' active' : ''}" data-col-id="${esc(l.id)}">
          <span class="lib-item-icon" aria-hidden="true">🜲</span>
          <span class="lib-item-copy">
            <strong>${esc(l.title)} ${feastBadge(l)}</strong>
            <small>${esc(l.region)} · ${esc(l.feast)}</small>
          </span>
        </button>
      `).join('');
      indexEl.querySelectorAll('[data-col-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          setActive(btn.getAttribute('data-col-id'));
          playChime(523.25, 0.25, 0.01);
        });
      });
    }

    const item = list.find(x => x.id === activeId) || list[0];
    if (!readerEl || !item) return;
    readerEl.innerHTML = `
      <div class="lib-reader-head">
        <div>
          <div class="lib-eyebrow">🜲 Legend Folio · ${esc(item.region)} · Feast: ${esc(item.feast)} ${feastBadge(item)}</div>
          <h3 class="font-title lib-reader-title">${esc(item.title)}</h3>
          <div class="lib-reader-sub">${esc(item.saints)}</div>
        </div>
        <button type="button" class="calm-btn lib-send-btn" data-col-send="1" data-send-title="${esc(item.title)}" data-send-body="${esc(item.narrative.join('\n\n'))}" data-send-tag="legends">📜 Send to Cell</button>
      </div>
      <div class="lib-reader-body">
        ${item.narrative.map((p, i) => i === 0 ? renderDropCapParagraph(p) : `<p>${esc(p)}</p>`).join('')}
        <div class="lib-lore-note"><strong>History &amp; Lore Note:</strong> ${esc(item.historyNote)}</div>
        ${item.saintRefId ? `<div class="lib-next-door"><button type="button" class="pill-btn lib-jump-btn" data-col-xref="saints_lookup" data-col-xref-id="${esc(item.saintRefId)}">Read ${esc(item.saints)} Biography →</button></div>` : ''}
      </div>
    `;
    bindSendButtons(readerEl);
    bindCrossRefs(readerEl);
  }

  async function renderSayings(indexEl, readerEl, rerender, subBarEl) {
    const data = await loadCollection('sayings_of_the_elders');
    const all = [...(data.desert || []), ...(data.insular || [])];
    const doy = dayOfYear(new Date());
    const daily = all[doy % all.length];
    const list = activeSayingsTab === 'desert' ? data.desert : data.insular;

    const noteHtml = `
      <div class="lib-index-note">
        <strong>${esc(data.title)}</strong>
        <small>12 Desert Sayings · 12 Insular Proverbs &amp; Triads</small>
      </div>
    `;
    if (subBarEl) {
      subBarEl.innerHTML = noteHtml;
      subBarEl.classList.remove('hidden');
    }
    if (indexEl) {
      indexEl.innerHTML = `
        ${subBarEl ? '' : noteHtml}
        <button type="button" class="lib-index-item${activeSayingsTab === 'desert' ? ' active' : ''}" data-say-tab="desert"><span class="lib-item-icon">☼</span><span class="lib-item-copy"><strong>Desert Fathers &amp; Mothers</strong><small>12 sayings</small></span></button>
        <button type="button" class="lib-index-item${activeSayingsTab === 'insular' ? ' active' : ''}" data-say-tab="insular"><span class="lib-item-icon">☘</span><span class="lib-item-copy"><strong>Insular Proverbs &amp; Triads</strong><small>12 entries</small></span></button>
      `;
      indexEl.querySelectorAll('[data-say-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeSayingsTab = btn.getAttribute('data-say-tab');
          rerender();
        });
      });
    }

    if (!readerEl) return;
    readerEl.innerHTML = `
      <div class="saying-daily-card">
        <div class="lib-eyebrow">✦ Saying of the Day · <span class="saying-theme-pill">${esc(daily.theme)}</span></div>
        ${renderDropCapParagraph(daily.text, { tag: 'blockquote', className: 'saying-daily-text' })}
        <div class="saying-attr">— ${esc(daily.attribution)}</div>
        <p class="saying-refl">${esc(daily.reflection)}</p>
        <button type="button" class="pill-btn lib-send-btn" data-col-send="1" data-send-title="Saying of the Day — ${esc(daily.attribution)}" data-send-body="${esc(`“${daily.text}”\n— ${daily.attribution}\n\n${daily.reflection}`)}" data-send-tag="sayings">📜 Send to Cell</button>
      </div>
      <div class="lib-toggle-bar">
        <div class="lib-toggle-group">
          <button type="button" class="pill-btn${activeSayingsTab === 'desert' ? ' active' : ''}" data-say-tab="desert">Desert Fathers &amp; Mothers (12)</button>
          <button type="button" class="pill-btn${activeSayingsTab === 'insular' ? ' active' : ''}" data-say-tab="insular">Insular Proverbs &amp; Triads (12)</button>
        </div>
      </div>
      <div class="sayings-list">
        ${list.map(s => `
          <div class="saying-card">
            <div class="saying-card-head">
              <strong>${esc(s.attribution)}</strong>
              <span class="saying-theme-pill">${esc(s.theme)}</span>
            </div>
            ${renderDropCapParagraph(s.text, { tag: 'blockquote', className: 'saying-text' })}
            <p class="saying-refl">${esc(s.reflection)}</p>
            <button type="button" class="pill-btn" data-col-send="1" data-send-title="${esc(s.attribution)} (${esc(s.theme)})" data-send-body="${esc(`“${s.text}”\n— ${s.attribution}\n\n${s.reflection}`)}" data-send-tag="sayings">📜 Send to Cell</button>
          </div>
        `).join('')}
      </div>
    `;
    readerEl.querySelectorAll('[data-say-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSayingsTab = btn.getAttribute('data-say-tab');
        rerender();
      });
    });
    bindSendButtons(readerEl);
  }

  return {
    renderApostles,
    renderSaints,
    renderSacredYear,
    renderGlossaries,
    renderLegends,
    renderSayings,
    setSaintGroup(g) { activeSaintGroup = g; }
  };
}
