import { onEnter, switchTab } from '../core/nav.js';
import { playChime } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { LIBRARY_ITEMS } from '../data/library-data.js';
import { createScriptureView } from './scripture.js';
import { createBcpView } from './bcp.js';
import { createIlluminationsGalleryView } from './illuminations-gallery.js';
import { createCollectionsView, loadCollection } from './library-collections.js';
import { renderDropCapParagraph } from '../core/dropcap.js';
import { getBibleVersion, getBcpEdition } from '../core/psalm-map.js';
import { onVisualModeChange } from '../core/visual-mode.js';

const CELL_KEY = 'abbey_cell_entries_v1';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sendToCell(item, bodyText) {
  try {
    const arr = JSON.parse(localStorage.getItem(CELL_KEY) || '[]');
    if (!Array.isArray(arr)) return;
    const now = new Date();
    const h = now.getHours();
    const hour = h < 6 ? 'Lauds' : (h < 12 ? 'Terce' : (h < 18 ? 'None' : 'Vespers'));
    const entryTags = ['library', item.category];
    if (item.subcat) entryTags.push(item.subcat);

    arr.unshift({
      id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title: item.title,
      body: bodyText,
      category: 'Passage',
      tags: entryTags,
      createdAt: now.getTime(),
      dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      hour,
      starred: false
    });
    localStorage.setItem(CELL_KEY, JSON.stringify(arr));
    playChime(587.33, 0.55, 0.018);
    showToast(`Sent “${item.title}” to The Cell.`);
    try { checkAllUnlocks(true); } catch (e) {}
  } catch (err) {
    showToast('Could not save to The Cell.');
  }
}

export function initLibrary() {
  const panel = document.getElementById('tab-library');
  if (!panel) return;

  const searchInput = document.getElementById('librarySearchInput');
  const searchClear = document.getElementById('librarySearchClear');
  const catPills = document.querySelectorAll('#libraryCatPills [data-lib-cat]');
  const subPillsWrap = document.getElementById('librarySubPills');
  const colSubBar = document.getElementById('libraryColSubBar');
  const subPills = document.querySelectorAll('#librarySubPills [data-lib-sub]');
  const indexEl = document.getElementById('libraryIndexList');
  const readerEl = document.getElementById('libraryReaderPane');
  const countBadge = document.getElementById('libraryCountBadge');
  const layoutEl = panel.querySelector('.library-layout');
  const searchWrap = panel.querySelector('.library-search-wrap');

  let activeCat = 'all';
  let activeSub = 'all';
  let query = '';
  let activeId = LIBRARY_ITEMS[0] ? LIBRARY_ITEMS[0].id : null;
  let activeColId = null;
  let langMode = 'en'; // 'en' | 'la'
  let loricaMode = 'full'; // 'full' | 'short'

  const scriptureView = createScriptureView();
  const openCategory = (cat) => {
    activeCat = cat;
    activeColId = null;
    if (indexEl) indexEl.scrollTop = 0;
    catPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-lib-cat') === cat));
    render();
  };
  const bcpView = createBcpView({
    onBackToPrayers: () => openCategory('prayers')
  });
  const illuminationsView = createIlluminationsGalleryView();
  const collectionsView = createCollectionsView({
    onCrossRef: async (col, targetId) => {
      if (col === 'apostles_of_ireland') {
        activeCat = 'apostles';
        activeColId = targetId;
        catPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-lib-cat') === 'apostles'));
        render();
      } else if (col === 'saints_lookup') {
        try {
          const ap = await loadCollection('apostles_of_ireland');
          if ((ap.entries || []).some(e => e.id === targetId)) {
            activeCat = 'apostles';
            activeColId = targetId;
            catPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-lib-cat') === 'apostles'));
            render();
            return;
          }
          const sb = await loadCollection('saints_british_isles');
          for (const g of (sb.collections || [])) {
            if ((g.entries || []).some(e => e.id === targetId)) {
              collectionsView.setSaintGroup(g.id);
              activeCat = 'saints';
              activeColId = targetId;
              catPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-lib-cat') === 'saints'));
              render();
              return;
            }
          }
        } catch (e) {}
      }
    }
  });

  function getFiltered() {
    const q = query.trim().toLowerCase();
    return LIBRARY_ITEMS.filter(item => {
      if (activeCat !== 'all' && item.category !== activeCat) return false;
      if (activeCat === 'prayers' && activeSub !== 'all' && item.subcat !== activeSub) return false;
      if (!q) return true;
      const hay = [
        item.title,
        item.subtitle,
        item.excerpt,
        (item.tags || []).join(' '),
        item.textEn || '',
        item.textEnShort || '',
        item.textLa || '',
        (item.sections || []).map(s => s.heading + ' ' + s.body).join(' ')
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function renderReader(item) {
    if (!readerEl) return;
    if (!item) {
      readerEl.innerHTML = `<div class="library-empty">No folios match your search. Try clearing the filter or searching another word.</div>`;
      return;
    }

    const catLabel = item.category === 'monasteries'
      ? 'Monastic Foundation'
      : (item.category === 'craft' ? 'Craft & Reference' : 'Traditional Prayer');

    const toggleRowParts = [];
    if (item.textLa) {
      toggleRowParts.push(`
        <div class="lib-toggle-group" role="group" aria-label="Language">
          <button type="button" class="pill-btn${langMode === 'en' ? ' active' : ''}" data-lib-lang="en">English</button>
          <button type="button" class="pill-btn${langMode === 'la' ? ' active' : ''}" data-lib-lang="la">Latin</button>
        </div>
      `);
    }
    if (item.hasExcerptToggle) {
      toggleRowParts.push(`
        <div class="lib-toggle-group" role="group" aria-label="Prayer length">
          <button type="button" class="pill-btn${loricaMode === 'full' ? ' active' : ''}" data-lib-lorica="full">${escapeHtml(item.fullLabel || 'Full')}</button>
          <button type="button" class="pill-btn${loricaMode === 'short' ? ' active' : ''}" data-lib-lorica="short">${escapeHtml(item.shortLabel || 'Short Excerpt')}</button>
        </div>
      `);
    }

    let bodyHtml = '';
    if (item.sections && item.sections.length > 0) {
      bodyHtml = item.sections.map((sec, idx) => `
        <div class="lib-section">
          <h4>${escapeHtml(sec.heading)}</h4>
          ${idx === 0 ? renderDropCapParagraph(sec.body) : `<p>${escapeHtml(sec.body).replace(/\n/g, '<br>')}</p>`}
        </div>
      `).join('');
    } else {
      let chosen = item.textEn || '';
      if (item.textLa && langMode === 'la') {
        chosen = item.textLa;
      } else if (item.hasExcerptToggle && loricaMode === 'short') {
        chosen = item.textEnShort || item.excerpt || item.textEn || '';
      }
      bodyHtml = renderDropCapParagraph(chosen, { tag: 'div', className: `lib-prayer-text${item.textLa && langMode === 'la' ? ' is-latin' : ''}` });
    }

    const nextDoorHtml = (item.nextDoor && item.nextDoor.length)
      ? `<div class="lib-next-door">
          <span class="lib-next-label">Next Door:</span>
          ${item.nextDoor.map(nd => `<button type="button" class="pill-btn lib-jump-btn" data-lib-jump="${nd.tab}">${escapeHtml(nd.label)} →</button>`).join('')}
        </div>`
      : '';

    const prayerSwitcherHtml = activeCat === 'prayers'
      ? `<div class="bcp-head-controls" style="margin-bottom:10px;">
          <div class="lib-toggle-group bcp-book-switch" role="group" aria-label="Prayer Book">
            <button type="button" class="pill-btn active" aria-pressed="true">Abbey Prayers</button>
            <button type="button" class="pill-btn" data-lib-goto-bcp="1">Book of Common Prayer</button>
          </div>
        </div>`
      : '';

    readerEl.innerHTML = `
      ${prayerSwitcherHtml}
      <div class="lib-reader-head">
        <div>
          <div class="lib-eyebrow">${escapeHtml(item.icon || '📖')} ${escapeHtml(catLabel)}${item.subcat ? ' · ' + escapeHtml(item.subcat.charAt(0).toUpperCase() + item.subcat.slice(1)) : ''}</div>
          <h3 class="font-title lib-reader-title">${escapeHtml(item.title)}</h3>
          <div class="lib-reader-sub">${escapeHtml(item.subtitle || '')}</div>
        </div>
        <button id="libSendToCellBtn" type="button" class="calm-btn lib-send-btn">📜 Send to Cell</button>
      </div>
      ${toggleRowParts.length ? `<div class="lib-toggle-bar">${toggleRowParts.join('')}</div>` : ''}
      <div class="lib-reader-body">${bodyHtml}</div>
      ${nextDoorHtml}
    `;

    // Wire Prayers <-> BCP quick switcher
    const gotoBcp = readerEl.querySelector('[data-lib-goto-bcp]');
    if (gotoBcp) {
      gotoBcp.addEventListener('click', () => openCategory('bcp'));
    }

    // Wire language toggles
    readerEl.querySelectorAll('[data-lib-lang]').forEach(btn => {
      btn.addEventListener('click', () => {
        langMode = btn.getAttribute('data-lib-lang');
        renderReader(item);
      });
    });

    // Wire St. Patrick's Breastplate Full / Short Excerpt toggle
    readerEl.querySelectorAll('[data-lib-lorica]').forEach(btn => {
      btn.addEventListener('click', () => {
        loricaMode = btn.getAttribute('data-lib-lorica');
        renderReader(item);
      });
    });

    // Wire Next Door jump chips
    readerEl.querySelectorAll('[data-lib-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        switchTab(btn.getAttribute('data-lib-jump'));
      });
    });

    // Wire Send to Cell
    const sendBtn = document.getElementById('libSendToCellBtn');
    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        let titleToSend = item.title;
        let snippet = item.excerpt || item.textEn || '';
        if (item.hasExcerptToggle) {
          if (loricaMode === 'short' && item.textEnShort) {
            titleToSend = `${item.title} (${item.shortLabel || 'Short Version'})`;
            snippet = item.textEnShort;
          } else if (item.textEn) {
            titleToSend = `${item.title} (${item.fullLabel || 'Full Text'})`;
            snippet = item.textEn;
          }
        } else if (item.textLa && langMode === 'la') {
          titleToSend = `${item.title} (Latin)`;
          snippet = item.textLa;
        }
        sendToCell({ ...item, title: titleToSend }, snippet);
      });
    }
  }

  function render() {
    const isScripture = activeCat === 'scripture';
    const isBcp = activeCat === 'bcp';
    const isIlluminations = activeCat === 'illuminations';
    const isColCat = ['apostles', 'saints', 'sacred-year', 'glossaries', 'legends', 'sayings'].includes(activeCat);
    if (subPillsWrap) subPillsWrap.classList.toggle('hidden', activeCat !== 'prayers');
    if (colSubBar) {
      colSubBar.classList.add('hidden');
      colSubBar.innerHTML = '';
    }
    if (searchWrap) searchWrap.classList.toggle('hidden', isScripture || isColCat || isBcp || isIlluminations);
    if (layoutEl) layoutEl.classList.toggle('library-layout--full', isScripture);

    const bcpCard = document.getElementById('bcpCompanionCard');
    if (bcpCard) bcpCard.classList.toggle('is-active', isBcp);

    if (isScripture) {
      if (countBadge) countBadge.textContent = `6 Books · ${getBibleVersion().toUpperCase()}`;
      if (indexEl) indexEl.innerHTML = '';
      scriptureView.render(readerEl);
      return;
    }

    if (isBcp) {
      if (countBadge) countBadge.textContent = `${getBcpEdition()} BCP`;
      bcpView.render(indexEl, readerEl);
      return;
    }

    if (isIlluminations) {
      illuminationsView.getCount().then(n => {
        if (activeCat === 'illuminations' && countBadge) {
          countBadge.textContent = `${n} ${n === 1 ? 'Plate' : 'Plates'}`;
        }
      });
      illuminationsView.render(indexEl, readerEl);
      return;
    }

    if (isColCat) {
      const setActive = (id) => { activeColId = id; render(); };
      const labels = {
        apostles: '12 Apostles',
        saints: '5 Lineages',
        'sacred-year': 'Sacred Year',
        glossaries: '46 Entries',
        legends: '12 Tales',
        sayings: '24 Sayings'
      };
      if (countBadge) countBadge.textContent = labels[activeCat] || 'Folios';
      const handleErr = () => {
        if (readerEl) readerEl.innerHTML = `<div class="library-empty">Could not load this offline collection. Check your connection or cached files.</div>`;
      };
      if (activeCat === 'apostles') collectionsView.renderApostles(indexEl, readerEl, activeColId, setActive).catch(handleErr);
      else if (activeCat === 'saints') collectionsView.renderSaints(indexEl, readerEl, activeColId, setActive, colSubBar).catch(handleErr);
      else if (activeCat === 'sacred-year') collectionsView.renderSacredYear(indexEl, readerEl, colSubBar).catch(handleErr);
      else if (activeCat === 'glossaries') collectionsView.renderGlossaries(indexEl, readerEl, render, colSubBar).catch(handleErr);
      else if (activeCat === 'legends') collectionsView.renderLegends(indexEl, readerEl, activeColId, setActive).catch(handleErr);
      else if (activeCat === 'sayings') collectionsView.renderSayings(indexEl, readerEl, render, colSubBar).catch(handleErr);
      return;
    }

    const list = getFiltered();
    if (countBadge) countBadge.textContent = `${list.length} ${list.length === 1 ? 'Folio' : 'Folios'}`;
    if (searchClear) searchClear.classList.toggle('hidden', !query);

    if (list.length > 0 && !list.some(x => x.id === activeId)) {
      activeId = list[0].id;
    }

    if (indexEl) {
      if (list.length === 0) {
        indexEl.innerHTML = `<div class="lib-index-empty">No matching folios</div>`;
      } else {
        indexEl.innerHTML = list.map(item => `
          <button type="button" class="lib-index-item${item.id === activeId ? ' active' : ''}" data-lib-id="${item.id}">
            <span class="lib-item-icon" aria-hidden="true">${escapeHtml(item.icon || '📖')}</span>
            <span class="lib-item-copy">
              <strong>${escapeHtml(item.title)}</strong>
              <small>${escapeHtml(item.subtitle || '')}</small>
            </span>
          </button>
        `).join('');

        indexEl.querySelectorAll('[data-lib-id]').forEach(btn => {
          btn.addEventListener('click', () => {
            activeId = btn.getAttribute('data-lib-id');
            const selected = LIBRARY_ITEMS.find(x => x.id === activeId);
            indexEl.querySelectorAll('.lib-index-item').forEach(b => {
              b.classList.toggle('active', b.getAttribute('data-lib-id') === activeId);
            });
            renderReader(selected);
            playChime(523.25, 0.25, 0.01);
          });
        });
      }
    }

    const activeItem = list.find(x => x.id === activeId) || null;
    renderReader(activeItem);
  }

  catPills.forEach(btn => {
    btn.addEventListener('click', () => {
      openCategory(btn.getAttribute('data-lib-cat'));
    });
  });

  subPills.forEach(btn => {
    btn.addEventListener('click', () => {
      activeSub = btn.getAttribute('data-lib-sub');
      if (indexEl) indexEl.scrollTop = 0;
      subPills.forEach(b => b.classList.toggle('active', b === btn));
      render();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      query = searchInput.value || '';
      render();
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', () => {
      query = '';
      if (searchInput) searchInput.value = '';
      render();
      if (searchInput) searchInput.focus();
    });
  }

  const bcpCompanionCard = document.getElementById('bcpCompanionCard');
  if (bcpCompanionCard) {
    bcpCompanionCard.addEventListener('click', () => {
      openCategory('bcp');
      playChime(523.25, 0.28, 0.012);
    });
  }

  window.addEventListener('abbey:bible-version-changed', () => {
    if (activeCat === 'scripture' && countBadge) {
      countBadge.textContent = `6 Books · ${getBibleVersion().toUpperCase()}`;
    }
  });

  window.addEventListener('abbey:bcp-edition-changed', () => {
    if (activeCat === 'bcp' && countBadge) {
      countBadge.textContent = `${getBcpEdition()} BCP`;
    }
  });

  window.addEventListener('abbey:illuminations-updated', () => {
    if (activeCat === 'illuminations') render();
  });

  window.addEventListener('abbey:open-scripture', (e) => {
    const det = (e && e.detail) || {};
    if (!det.bookId) return;
    activeCat = 'scripture';
    catPills.forEach(b => b.classList.toggle('active', b.getAttribute('data-lib-cat') === 'scripture'));
    if (subPillsWrap) subPillsWrap.classList.add('hidden');
    if (searchWrap) searchWrap.classList.add('hidden');
    if (layoutEl) layoutEl.classList.add('library-layout--full');
    if (countBadge) countBadge.textContent = `6 Books · ${getBibleVersion().toUpperCase()}`;
    if (indexEl) indexEl.innerHTML = '';
    scriptureView.jumpTo(det.bookId, Number(det.chapter) || 1, Number(det.verse) || 1, readerEl);
  });

  window.addEventListener('abbey:open-bcp', (e) => {
    const det = (e && e.detail) || {};
    if (det.section) bcpView.setSection(det.section);
    openCategory('bcp');
  });

  const shelfEl = document.getElementById('libraryBookshelf');
  if (shelfEl) {
    const setActiveSpine = (activeBtn) => {
      shelfEl.querySelectorAll('.lib-spine-btn').forEach(b => {
        const isAct = b === activeBtn;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });
    };
    shelfEl.querySelectorAll('[data-shelf-book]').forEach(btn => {
      btn.addEventListener('click', () => {
        setActiveSpine(btn);
        const bookId = btn.getAttribute('data-shelf-book');
        window.dispatchEvent(new CustomEvent('abbey:open-scripture', {
          detail: { bookId, chapter: bookId === 'psalms' ? 23 : 1, verse: 1 }
        }));
      });
    });
    shelfEl.querySelectorAll('[data-shelf-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        setActiveSpine(btn);
        const cat = btn.getAttribute('data-shelf-cat');
        const target = panel.querySelector(`#libraryCatPills [data-lib-cat="${cat}"]`);
        if (target) target.click();
      });
    });
  }

  function buildBalancedTwoLineText(raw) {
    const words = raw.trim().split(/\s+/).filter(Boolean);
    if (words.length < 2) return raw.trim();
    let bestIdx = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ').length;
      const b = words.slice(i).join(' ').length;
      const diff = Math.abs(a - b);
      if (diff <= bestDiff) { bestDiff = diff; bestIdx = i; }
    }
    return `${words.slice(0, bestIdx).join(' ')}\n${words.slice(bestIdx).join(' ')}`;
  }

  function fitBookcaseSpineTitles() {
    if (!shelfEl) return;
    const shelfW = shelfEl.clientWidth;
    if (shelfW < 40) return; // tab hidden
    const illum = document.documentElement.getAttribute('data-visual') === 'illuminated';
    const basePx = Math.min(11.5, Math.max(illum ? 6.4 : 7.4, shelfW * (illum ? 0.0195 : 0.0185)));
    const minPx = 4.0;

    const fitWithContent = (btn, span, maxH, maxW, isTwoLine) => {
      span.style.maxHeight = 'none';
      span.style.maxWidth = 'none';
      const lsSteps = ['0.025em', '0.01em', '0em'];
      let chosen = minPx;
      let chosenLs = '0em';
      for (let li = 0; li < lsSteps.length; li++) {
        span.style.letterSpacing = lsSteps[li];
        const start = isTwoLine ? Math.min(basePx * 1.08, maxW * 0.44) : basePx;
        for (let fs = start; fs >= minPx; fs -= 0.25) {
          span.style.fontSize = `${fs.toFixed(2)}px`;
          if (span.scrollHeight <= maxH + 0.5 && span.scrollWidth <= maxW + 0.5) {
            chosen = fs;
            chosenLs = lsSteps[li];
            span.style.maxHeight = '';
            span.style.maxWidth = '';
            return { fs: chosen, ls: chosenLs, fits: true };
          }
        }
      }
      span.style.fontSize = `${minPx.toFixed(2)}px`;
      span.style.letterSpacing = '0em';
      span.style.maxHeight = '';
      span.style.maxWidth = '';
      return { fs: minPx, ls: '0em', fits: false };
    };

    shelfEl.querySelectorAll('.lib-spine-btn').forEach(btn => {
      const span = btn.querySelector('span');
      if (!span) return;
      const btnH = btn.clientHeight;
      const btnW = btn.clientWidth;
      if (btnH < 12 || btnW < 6) return;

      if (!span.dataset.rawTitle) {
        span.dataset.rawTitle = span.textContent.trim();
      }
      const raw = span.dataset.rawTitle;
      const maxH = btnH * 0.88;
      const maxW = btnW * 0.86;
      const isMulti = /\s+/.test(raw);

      if (isMulti) {
        // Measure single-line vs balanced 2-line vertical wrapping and pick whichever reads larger
        span.classList.remove('is-multi');
        span.textContent = raw;
        const single = fitWithContent(btn, span, maxH, maxW, false);

        span.classList.add('is-multi');
        span.textContent = buildBalancedTwoLineText(raw);
        const two = fitWithContent(btn, span, maxH, maxW, true);

        if (single.fits && (!two.fits || single.fs >= two.fs - 0.1)) {
          span.classList.remove('is-multi');
          span.textContent = raw;
          span.style.fontSize = `${single.fs.toFixed(2)}px`;
          span.style.letterSpacing = single.ls;
        } else {
          span.style.fontSize = `${two.fs.toFixed(2)}px`;
          span.style.letterSpacing = two.ls;
        }
      } else {
        span.classList.remove('is-multi');
        span.textContent = raw;
        const res = fitWithContent(btn, span, maxH, maxW, false);
        span.style.fontSize = `${res.fs.toFixed(2)}px`;
        span.style.letterSpacing = res.ls;
      }
    });
  }

  let spineFitRaf = null;
  function scheduleSpineFit() {
    if (spineFitRaf !== null) cancelAnimationFrame(spineFitRaf);
    spineFitRaf = requestAnimationFrame(() => {
      spineFitRaf = null;
      fitBookcaseSpineTitles();
    });
  }

  if (shelfEl && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(scheduleSpineFit).observe(shelfEl);
  } else {
    window.addEventListener('resize', scheduleSpineFit);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleSpineFit).catch(() => {});
  }
  onVisualModeChange(() => scheduleSpineFit());

  onEnter.library = () => {
    render();
    scheduleSpineFit();
  };

  render();
  scheduleSpineFit();
}
