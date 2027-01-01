import { playChime } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { renderDropCapParagraph } from '../core/dropcap.js';
import { getBcpEdition, setBcpEdition } from '../core/psalm-map.js';

const CELL_KEY = 'abbey_cell_entries_v1';

const bcpCache = {
  '1928': null,
  '1979': null
};

// Sections that exist only in 1979 BCP with graceful 1928 equivalents
const EXCLUSIVE_1979_FALLBACK = {
  noonday: {
    officeName: 'Noonday Prayer',
    targetId: 'morning',
    targetLabel: '1928 Daily Morning Prayer',
    altId: 'family',
    altLabel: '1928 Family Prayer',
    reason: 'An Order of Service for Noonday was introduced as a standalone office in the 1979 Book of Common Prayer.'
  },
  vespers: {
    officeName: 'An Order of Worship for the Evening',
    targetId: 'evening',
    targetLabel: '1928 Daily Evening Prayer',
    altId: 'family',
    altLabel: '1928 Family Prayer',
    reason: 'This standalone candle-lighting service (Lucernarium / Phos Hilaron) was introduced in the 1979 Book of Common Prayer.'
  },
  compline: {
    officeName: 'An Order for Compline',
    targetId: 'evening',
    targetLabel: '1928 Daily Evening Prayer',
    altId: 'family',
    altLabel: '1928 Family Prayer at Night',
    reason: 'Compline was restored as a standalone night office in the 1979 Book of Common Prayer. In the 1928 BCP, its prayers ("Lighten our darkness", Nunc Dimittis, and evening collects) are woven into Evening Prayer and Family Prayer.'
  }
};

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function ensureEdition(ed) {
  const key = ed === '1979' ? '1979' : '1928';
  if (bcpCache[key]) return bcpCache[key];
  const res = await fetch(`./assets/data/library/bcp_${key}.json`);
  if (!res.ok) throw new Error(`Could not load BCP ${key}`);
  const data = await res.json();
  bcpCache[key] = data;
  return data;
}

function sendSectionToCell(edition, sec) {
  try {
    const raw = localStorage.getItem(CELL_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return;
    const now = new Date();
    const h = now.getHours();
    const hour = h < 6 ? 'Lauds' : (h < 12 ? 'Terce' : (h < 18 ? 'None' : 'Vespers'));
    const previewBlocks = (sec.blocks || [])
      .filter(b => b.type === 'text' || b.type === 'versicle' || b.type === 'response')
      .slice(0, 6)
      .map(b => (b.label ? `${b.label}: ` : '') + b.text)
      .join('\n\n');
    const title = `${sec.title} (${edition} BCP)`;
    arr.unshift({
      id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title,
      body: `${previewBlocks}\n\n— ${title} (Public Domain)`,
      category: 'Passage',
      tags: ['bcp', `bcp-${edition}`, sec.id],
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

function renderBlocksHtml(blocks) {
  let dropUsed = false;
  return (blocks || []).map(bl => {
    if (bl.type === 'heading') {
      return `<h4 class="bcp-heading">${esc(bl.text)}</h4>`;
    }
    if (bl.type === 'title') {
      return `<h5 class="bcp-title">${esc(bl.text)}</h5>`;
    }
    if (bl.type === 'rubric') {
      return `<p class="bcp-rubric">${esc(bl.text)}</p>`;
    }
    if (bl.type === 'versicle') {
      return `<p class="bcp-vr bcp-versicle"><strong>${esc(bl.label || 'V.')}</strong> ${esc(bl.text)}</p>`;
    }
    if (bl.type === 'response') {
      return `<p class="bcp-vr bcp-response"><strong>${esc(bl.label || 'R.')}</strong> <em>${esc(bl.text)}</em></p>`;
    }
    // Plain liturgical text — render a drop cap on the very first substantial text block
    if (!dropUsed && bl.text && bl.text.length > 40) {
      dropUsed = true;
      return renderDropCapParagraph(bl.text, { tag: 'p', className: 'bcp-text', preserveNewlines: true });
    }
    return `<p class="bcp-text">${esc(bl.text).replace(/\n/g, '<br>')}</p>`;
  }).join('');
}

export function createBcpView({ onBackToPrayers } = {}) {
  let edition = getBcpEdition();
  let activeSectionId = 'morning';
  let fallbackNotice = null; // set when toggling 1979-only office -> 1928

  async function render(indexEl, readerEl) {
    if (!readerEl) return;
    readerEl.innerHTML = `<div class="library-empty">Opening the ${esc(edition)} Book of Common Prayer…</div>`;

    let bcpData;
    try {
      bcpData = await ensureEdition(edition);
    } catch (e) {
      readerEl.innerHTML = `<div class="library-empty">Could not load the ${esc(edition)} Book of Common Prayer offline. Check cached files.</div>`;
      return;
    }

    const sections = bcpData.sections || [];
    let current = sections.find(s => s.id === activeSectionId);
    if (!current) {
      if (edition === '1928' && EXCLUSIVE_1979_FALLBACK[activeSectionId]) {
        fallbackNotice = EXCLUSIVE_1979_FALLBACK[activeSectionId];
        current = null;
      } else {
        fallbackNotice = null;
        current = sections[0];
        activeSectionId = current ? current.id : 'morning';
      }
    } else {
      fallbackNotice = null;
    }

    // Sidebar index list (offices & sections)
    if (indexEl) {
      indexEl.innerHTML = sections.map(sec => `
        <button type="button" class="lib-index-item${current && sec.id === current.id ? ' active' : ''}" data-bcp-sec="${esc(sec.id)}">
          <span class="lib-item-icon" aria-hidden="true">${sec.id === 'collects' ? '✠' : (sec.id === 'litany' ? '✟' : (sec.id === 'prayers' ? '🙏' : (sec.id === 'compline' ? '☽' : (sec.id === 'noonday' ? '☀' : '📖'))))}</span>
          <span class="lib-item-copy">
            <strong>${esc(sec.title)}</strong>
            <small>${esc(sec.group || '')}</small>
          </span>
        </button>
      `).join('');

      indexEl.querySelectorAll('[data-bcp-sec]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeSectionId = btn.getAttribute('data-bcp-sec');
          fallbackNotice = null;
          playChime(523.25, 0.25, 0.01);
          render(indexEl, readerEl);
        });
      });
    }

    // Header switcher bar (Prayers quick-switch + 1928 | 1979 edition pill)
    const switcherBar = `
      <div class="bcp-head-controls">
        ${typeof onBackToPrayers === 'function' ? `
          <div class="lib-toggle-group bcp-book-switch" role="group" aria-label="Prayer Book">
            <button type="button" class="pill-btn" data-bcp-goto-prayers="1">Abbey Prayers</button>
            <button type="button" class="pill-btn active" aria-pressed="true">Book of Common Prayer</button>
          </div>
        ` : ''}
        <div class="lib-toggle-group bcp-edition-switch" role="group" aria-label="BCP Edition">
          <button type="button" class="pill-btn${edition === '1928' ? ' active' : ''}" data-bcp-ed="1928" aria-pressed="${edition === '1928'}">1928 BCP</button>
          <button type="button" class="pill-btn${edition === '1979' ? ' active' : ''}" data-bcp-ed="1979" aria-pressed="${edition === '1979'}">1979 BCP</button>
        </div>
      </div>
    `;

    // Section quick pills (compact mobile navigation inside reader)
    const secPills = `
      <div class="bcp-section-pills" role="tablist" aria-label="BCP Offices and Sections">
        ${sections.map(s => `<button type="button" class="pill-btn${current && s.id === current.id ? ' active' : ''}" data-bcp-pill="${esc(s.id)}">${esc(s.title.replace(/^Daily /, '').replace(/^An Order (of Service )?for /, '').replace(/ \(Rite I\)/, '').replace(/ \(Traditional\)/, ''))}</button>`).join('')}
      </div>
    `;

    let bodyHtml = '';
    if (fallbackNotice) {
      bodyHtml = `
        <div class="bcp-fallback-card">
          <div class="lib-eyebrow">1979 BCP Standalone Office</div>
          <h3 class="font-title lib-reader-title">${esc(fallbackNotice.officeName)}</h3>
          <p class="bcp-fallback-text">${esc(fallbackNotice.reason)}</p>
          <div class="bcp-fallback-actions">
            <button type="button" class="calm-btn" data-bcp-jump-sec="${esc(fallbackNotice.targetId)}">Open ${esc(fallbackNotice.targetLabel)} →</button>
            <button type="button" class="pill-btn" data-bcp-jump-sec="${esc(fallbackNotice.altId)}">Open ${esc(fallbackNotice.altLabel)} →</button>
            <button type="button" class="pill-btn" data-bcp-ed="1979">← Return to ${esc(fallbackNotice.officeName)} (1979)</button>
          </div>
        </div>
      `;
    } else if (current) {
      bodyHtml = `
        <div class="lib-reader-head">
          <div>
            <div class="lib-eyebrow">✝ ${esc(bcpData.shortTitle)} · ${esc(current.group || 'Office')}</div>
            <h3 class="font-title lib-reader-title">${esc(current.title)}</h3>
            <div class="lib-reader-sub">${esc(current.subtitle || '')}</div>
          </div>
          <button id="bcpSendToCellBtn" type="button" class="calm-btn lib-send-btn">📜 Send to Cell</button>
        </div>
        <div class="lib-reader-body bcp-reader-body">${renderBlocksHtml(current.blocks)}</div>
      `;
    }

    readerEl.innerHTML = `
      <div class="bcp-wrap">
        ${switcherBar}
        ${secPills}
        ${bodyHtml}
        <div class="scr-translation-note bcp-attribution">Public Domain — 1928 &amp; 1979 US Books of Common Prayer.</div>
      </div>
    `;

    // Bind edition toggle
    readerEl.querySelectorAll('[data-bcp-ed]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextEd = btn.getAttribute('data-bcp-ed');
        if (nextEd === edition && !fallbackNotice) return;
        edition = setBcpEdition(nextEd);
        fallbackNotice = null;
        window.dispatchEvent(new CustomEvent('abbey:bcp-edition-changed', { detail: { edition } }));
        playChime(587.33, 0.25, 0.01);
        render(indexEl, readerEl);
      });
    });

    // Bind section pills
    readerEl.querySelectorAll('[data-bcp-pill]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSectionId = btn.getAttribute('data-bcp-pill');
        fallbackNotice = null;
        render(indexEl, readerEl);
      });
    });

    // Bind fallback jumps
    readerEl.querySelectorAll('[data-bcp-jump-sec]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeSectionId = btn.getAttribute('data-bcp-jump-sec');
        fallbackNotice = null;
        render(indexEl, readerEl);
      });
    });

    // Bind back to Abbey Prayers
    const backBtn = readerEl.querySelector('[data-bcp-goto-prayers]');
    if (backBtn && typeof onBackToPrayers === 'function') {
      backBtn.addEventListener('click', () => onBackToPrayers());
    }

    // Bind Send to Cell
    const sendBtn = readerEl.querySelector('#bcpSendToCellBtn');
    if (sendBtn && current) {
      sendBtn.addEventListener('click', () => sendSectionToCell(edition, current));
    }
  }

  function setSection(secId) {
    if (secId) activeSectionId = secId;
  }

  function getEdition() {
    return edition;
  }

  return { render, setSection, getEdition };
}
