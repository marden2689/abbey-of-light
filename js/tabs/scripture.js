import { playChime } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { renderDropCapParagraph } from '../core/dropcap.js';

const LAST_READ_KEY = 'abbey_scripture_last_read';
const BOOKMARKS_KEY = 'abbey_scripture_bookmarks';
const CELL_KEY = 'abbey_cell_entries_v1';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadJsonLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function saveJsonLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {}
}

function highlightMatch(text, q) {
  const safe = esc(text);
  if (!q) return safe;
  const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${escapedQ})`, 'gi'), '<mark class="scr-highlight">$1</mark>');
}

function sendVerseToCell(bookTitle, chapter, verseNum, text) {
  try {
    const arr = loadJsonLS(CELL_KEY, []);
    if (!Array.isArray(arr)) return;
    const now = new Date();
    const h = now.getHours();
    const hour = h < 6 ? 'Lauds' : (h < 12 ? 'Terce' : (h < 18 ? 'None' : 'Vespers'));
    const ref = verseNum ? `${bookTitle} ${chapter}:${verseNum}` : `${bookTitle} ${chapter}`;
    arr.unshift({
      id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      title: ref,
      body: `${text}\n\n— ${ref} (CPDV)`,
      category: 'Passage',
      tags: ['scripture', bookTitle.toLowerCase()],
      createdAt: now.getTime(),
      dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      hour,
      starred: false
    });
    saveJsonLS(CELL_KEY, arr);
    playChime(587.33, 0.55, 0.018);
    showToast(`Sent to The Cell desk — ${ref}.`);
    try { checkAllUnlocks(true); } catch (e) {}
  } catch (e) {
    showToast('Could not save to The Cell.');
  }
}

export function createScriptureView() {
  let booksMeta = null;
  const bookCache = new Map();
  let mode = 'read'; // 'read' | 'bookmarks' | 'search'
  let activeBookId = 'psalms';
  let activeChapter = 23;
  let pulseVerse = null;
  let searchQuery = '';
  let searchGroup = 'all'; // 'all' | 'gospels' | 'acts' | 'psalms'
  let searchResults = [];
  let loading = false;
  let mountedContainer = null;

  async function ensureMeta() {
    if (booksMeta) return booksMeta;
    const res = await fetch('./assets/data/scripture/books.json');
    if (!res.ok) throw new Error('Could not load scripture index');
    const data = await res.json();
    booksMeta = data.books || [];
    return booksMeta;
  }

  async function ensureBook(bookId) {
    if (bookCache.has(bookId)) return bookCache.get(bookId);
    const meta = await ensureMeta();
    const info = meta.find(b => b.id === bookId);
    if (!info) throw new Error('Unknown book: ' + bookId);
    const res = await fetch(info.file);
    if (!res.ok) throw new Error('Could not load ' + bookId);
    const data = await res.json();
    bookCache.set(bookId, data);
    return data;
  }

  function getLastRead() {
    const lr = loadJsonLS(LAST_READ_KEY, null);
    return lr && lr.bookId && lr.chapter ? lr : null;
  }

  function setLastRead(bookId, chapter, verse = 1) {
    const scrollY = window.scrollY || 0;
    saveJsonLS(LAST_READ_KEY, { bookId, chapter, verse, scrollY, updatedAt: Date.now() });
  }

  function getBookmarks() {
    const bm = loadJsonLS(BOOKMARKS_KEY, []);
    return Array.isArray(bm) ? bm : [];
  }

  function toggleBookmark(bookId, bookTitle, chapter, verse, text) {
    const bm = getBookmarks();
    const id = `${bookId}_${chapter}_${verse || 0}`;
    const idx = bm.findIndex(x => x.id === id);
    if (idx >= 0) {
      bm.splice(idx, 1);
      saveJsonLS(BOOKMARKS_KEY, bm);
      showToast('Bookmark removed.');
    } else {
      const excerpt = String(text || '').slice(0, 140) + (String(text || '').length > 140 ? '…' : '');
      bm.unshift({ id, bookId, bookTitle, chapter, verse: verse || 0, excerpt, createdAt: Date.now() });
      saveJsonLS(BOOKMARKS_KEY, bm);
      playChime(587.33, 0.35, 0.015);
      showToast(verse ? `Bookmarked ${bookTitle} ${chapter}:${verse}.` : `Bookmarked ${bookTitle} ${chapter}.`);
    }
    if (mountedContainer) render(mountedContainer);
  }

  function isBookmarked(bookId, chapter, verse) {
    const id = `${bookId}_${chapter}_${verse || 0}`;
    return getBookmarks().some(x => x.id === id);
  }

  async function jumpTo(bookId, chapter, verse = 1, container = mountedContainer) {
    mode = 'read';
    activeBookId = bookId;
    activeChapter = chapter;
    pulseVerse = verse || null;
    setLastRead(bookId, chapter, verse || 1);
    if (container) await render(container);
    if (pulseVerse) {
      setTimeout(() => {
        const el = container && container.querySelector(`[data-scr-verse="${pulseVerse}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('scr-pulse');
          setTimeout(() => el.classList.remove('scr-pulse'), 2200);
        }
        pulseVerse = null;
      }, 60);
    }
  }

  async function runSearch(q, group, container) {
    searchQuery = q;
    searchGroup = group;
    const trimmed = q.trim().toLowerCase();
    if (!trimmed) {
      searchResults = [];
      render(container);
      return;
    }
    loading = true;
    render(container);
    try {
      const meta = await ensureMeta();
      const targets = meta.filter(b => searchGroup === 'all' || b.group === searchGroup);
      const matches = [];
      for (const b of targets) {
        const book = await ensureBook(b.id);
        for (let ci = 0; ci < book.chapters.length; ci++) {
          const verses = book.chapters[ci];
          for (let vi = 0; vi < verses.length; vi++) {
            const text = verses[vi];
            if (text.toLowerCase().includes(trimmed)) {
              matches.push({ bookId: b.id, bookTitle: b.title, chapter: ci + 1, verse: vi + 1, text });
            }
          }
        }
      }
      searchResults = matches;
    } catch (e) {
      searchResults = [];
      showToast('Could not search Scripture offline.');
    } finally {
      loading = false;
      render(container);
    }
  }

  async function render(container) {
    mountedContainer = container;
    let meta;
    try {
      meta = await ensureMeta();
    } catch (e) {
      container.innerHTML = `<div class="library-empty">Could not load Scripture index. Check offline cache.</div>`;
      return;
    }

    const last = getLastRead();
    const lastBook = last ? meta.find(b => b.id === last.bookId) : null;
    const bookmarks = getBookmarks();

    const continueHtml = (last && lastBook)
      ? `<button type="button" class="scr-continue-card" id="scrContinueBtn">
          <span class="scr-continue-eyebrow">Continue Reading</span>
          <strong class="scr-continue-ref">${esc(lastBook.title)} ${last.chapter}${last.verse ? ` · v. ${last.verse}` : ''}</strong>
          <span class="scr-continue-arrow" aria-hidden="true">→</span>
        </button>`
      : '';

    const modeTabsHtml = `
      <div class="scr-mode-bar" role="tablist" aria-label="Scripture View">
        <button type="button" class="pill-btn${mode === 'read' ? ' active' : ''}" data-scr-mode="read">Read</button>
        <button type="button" class="pill-btn${mode === 'search' ? ' active' : ''}" data-scr-mode="search">Search</button>
        <button type="button" class="pill-btn${mode === 'bookmarks' ? ' active' : ''}" data-scr-mode="bookmarks">Bookmarks (${bookmarks.length})</button>
      </div>
    `;

    let bodyHtml = '';

    if (mode === 'bookmarks') {
      if (bookmarks.length === 0) {
        bodyHtml = `<div class="library-empty">No saved passages yet. Tap any verse or chapter header while reading to bookmark it.</div>`;
      } else {
        bodyHtml = `<div class="scr-bm-list">` + bookmarks.map(bm => `
          <div class="scr-bm-item">
            <button type="button" class="scr-bm-jump" data-scr-jump-book="${esc(bm.bookId)}" data-scr-jump-ch="${bm.chapter}" data-scr-jump-v="${bm.verse || 1}">
              <strong>${esc(bm.bookTitle || bm.bookId)} ${bm.chapter}${bm.verse ? `:${bm.verse}` : ''}</strong>
              <span>${esc(bm.excerpt || '')}</span>
            </button>
            <button type="button" class="pill-btn scr-bm-remove" data-scr-rm-bm="${esc(bm.id)}" aria-label="Remove bookmark">✕</button>
          </div>
        `).join('') + `</div>`;
      }
    } else if (mode === 'search') {
      const shown = searchResults.slice(0, 120);
      bodyHtml = `
        <div class="scr-search-panel">
          <div class="scr-search-row">
            <input id="scrSearchInput" type="search" class="cell-input library-search-input" value="${esc(searchQuery)}" placeholder="Search shepherd, light, peace, grace, mercy…" aria-label="Search Scripture" />
            <button id="scrSearchGoBtn" type="button" class="calm-btn">Search</button>
          </div>
          <div class="scr-filter-row" role="group" aria-label="Filter books">
            ${['all', 'gospels', 'acts', 'psalms'].map(g => {
              const label = g === 'all' ? 'All' : (g === 'gospels' ? 'Gospels' : (g === 'acts' ? 'Acts' : 'Psalms'));
              return `<button type="button" class="pill-btn${searchGroup === g ? ' active' : ''}" data-scr-group="${g}">${label}</button>`;
            }).join('')}
          </div>
          ${loading ? `<div class="library-empty">Searching Scripture…</div>` : (
            searchQuery.trim()
              ? `<div class="scr-search-count">${searchResults.length} ${searchResults.length === 1 ? 'match' : 'matches'}${searchResults.length > 120 ? ' (showing first 120)' : ''}</div>
                 <div class="scr-results-list">${
                   shown.length
                     ? shown.map(m => `
                       <button type="button" class="scr-result-item" data-scr-jump-book="${esc(m.bookId)}" data-scr-jump-ch="${m.chapter}" data-scr-jump-v="${m.verse}">
                         <strong>${esc(m.bookTitle)} ${m.chapter}:${m.verse}</strong>
                         <span>${highlightMatch(m.text, searchQuery.trim())}</span>
                       </button>
                     `).join('')
                     : `<div class="library-empty">No verses match “${esc(searchQuery.trim())}”.</div>`
                 }</div>`
              : `<div class="library-empty">Type a word or phrase to search across the Gospels, Acts, and all 150 Psalms.</div>`
          )}
        </div>
      `;
    } else {
      const bookInfo = meta.find(b => b.id === activeBookId) || meta[0];
      activeBookId = bookInfo.id;
      let book;
      try {
        book = await ensureBook(activeBookId);
      } catch (e) {
        container.innerHTML = `<div class="library-empty">Could not load ${esc(bookInfo.title)}.</div>`;
        return;
      }
      if (activeChapter < 1 || activeChapter > book.chapters.length) activeChapter = 1;
      const verses = book.chapters[activeChapter - 1] || [];
      const chBookmarked = isBookmarked(activeBookId, activeChapter, 0);

      bodyHtml = `
        <div class="scr-reader-controls">
          <label class="scr-select-wrap">
            <span class="sr-only">Choose Book</span>
            <select id="scrBookSelect" class="cell-input scr-select">
              ${meta.map(b => `<option value="${esc(b.id)}"${b.id === activeBookId ? ' selected' : ''}>${esc(b.title)} (${b.chapterCount})</option>`).join('')}
            </select>
          </label>
          <label class="scr-select-wrap">
            <span class="sr-only">Choose Chapter</span>
            <select id="scrChSelect" class="cell-input scr-select scr-ch-select">
              ${book.chapters.map((_, i) => `<option value="${i + 1}"${i + 1 === activeChapter ? ' selected' : ''}>${book.id === 'psalms' ? 'Psalm' : 'Ch.'} ${i + 1}</option>`).join('')}
            </select>
          </label>
          <div class="scr-nav-arrows">
            <button id="scrPrevChBtn" type="button" class="pill-btn"${activeChapter <= 1 ? ' disabled' : ''}>← Prev</button>
            <button id="scrNextChBtn" type="button" class="pill-btn"${activeChapter >= book.chapters.length ? ' disabled' : ''}>Next →</button>
          </div>
        </div>
        <div class="scr-ch-head">
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="scr-ch-title-btn" id="scrChBookmarkBtn" title="Bookmark chapter">
              <h3 class="font-title lib-reader-title">${esc(book.id === 'psalms' ? `Psalm ${activeChapter}` : `${book.title} ${activeChapter}`)}</h3>
              <span class="scr-bm-star${chBookmarked ? ' is-saved' : ''}">${chBookmarked ? '★ Saved' : '☆ Bookmark chapter'}</span>
            </button>
            <button id="scrPrayPassageBtn" type="button" class="pill-btn" style="border-color:rgba(224,168,38,0.55); color:var(--gold-light);">✠ Pray with this Passage</button>
          </div>
          ${book.numbering ? `<span class="scr-numbering-note">${esc(book.numbering)}</span>` : ''}
        </div>
        <div class="scr-verses">
          ${verses.map((text, idx) => {
            const vNum = idx + 1;
            const saved = isBookmarked(activeBookId, activeChapter, vNum);
            const content = vNum === 1
              ? renderDropCapParagraph(text, { tag: 'span', className: 'scr-verse-text', preserveNewlines: false })
              : `<span class="scr-verse-text">${esc(text)}</span>`;
            return `<div class="scr-verse${saved ? ' is-bookmarked' : ''}" data-scr-verse="${vNum}" tabindex="0" role="button" aria-label="Verse ${vNum}. Tap to bookmark.">
              <span class="scr-vnum">${vNum}</span>
              ${content}
              <span class="scr-v-actions">
                <span class="scr-bm-dot" aria-hidden="true">${saved ? '★' : '☆'}</span>
                <button type="button" class="scr-send-v" data-scr-send-v="${vNum}" title="Send to Cell desk" aria-label="Send to Cell desk">📜</button>
              </span>
            </div>`;
          }).join('')}
        </div>
        <div class="scr-translation-note">Catholic Public Domain Version (CPDV) · Tap any verse to toggle a bookmark.</div>
      `;
    }

    container.innerHTML = `
      <div class="scr-wrap">
        ${continueHtml}
        ${modeTabsHtml}
        ${bodyHtml}
      </div>
    `;

    // Bind Continue Reading
    const contBtn = container.querySelector('#scrContinueBtn');
    if (contBtn && last) {
      contBtn.addEventListener('click', () => jumpTo(last.bookId, last.chapter, last.verse || 1, container));
    }

    // Bind mode tabs
    container.querySelectorAll('[data-scr-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.getAttribute('data-scr-mode');
        render(container);
      });
    });

    // Bind jumps (bookmarks + search results)
    container.querySelectorAll('[data-scr-jump-book]').forEach(btn => {
      btn.addEventListener('click', () => {
        jumpTo(
          btn.getAttribute('data-scr-jump-book'),
          Number(btn.getAttribute('data-scr-jump-ch')) || 1,
          Number(btn.getAttribute('data-scr-jump-v')) || 1,
          container
        );
      });
    });

    // Bind bookmark removals
    container.querySelectorAll('[data-scr-rm-bm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-scr-rm-bm');
        const next = getBookmarks().filter(x => x.id !== id);
        saveJsonLS(BOOKMARKS_KEY, next);
        showToast('Bookmark removed.');
        render(container);
      });
    });

    // Bind search controls
    const searchInput = container.querySelector('#scrSearchInput');
    const searchGoBtn = container.querySelector('#scrSearchGoBtn');
    if (searchInput && searchGoBtn) {
      searchGoBtn.addEventListener('click', () => runSearch(searchInput.value, searchGroup, container));
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          runSearch(searchInput.value, searchGroup, container);
        }
      });
    }
    container.querySelectorAll('[data-scr-group]').forEach(btn => {
      btn.addEventListener('click', () => {
        const grp = btn.getAttribute('data-scr-group');
        const q = searchInput ? searchInput.value : searchQuery;
        runSearch(q, grp, container);
      });
    });

    // Bind reading controls
    const bookSel = container.querySelector('#scrBookSelect');
    const chSel = container.querySelector('#scrChSelect');
    const prevBtn = container.querySelector('#scrPrevChBtn');
    const nextBtn = container.querySelector('#scrNextChBtn');
    const chBmBtn = container.querySelector('#scrChBookmarkBtn');

    if (bookSel) {
      bookSel.addEventListener('change', () => {
        activeBookId = bookSel.value;
        activeChapter = 1;
        setLastRead(activeBookId, 1, 1);
        render(container);
      });
    }
    if (chSel) {
      chSel.addEventListener('change', () => {
        activeChapter = Number(chSel.value) || 1;
        setLastRead(activeBookId, activeChapter, 1);
        render(container);
      });
    }
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (activeChapter > 1) {
          activeChapter -= 1;
          setLastRead(activeBookId, activeChapter, 1);
          render(container);
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const b = bookCache.get(activeBookId);
        if (b && activeChapter < b.chapters.length) {
          activeChapter += 1;
          setLastRead(activeBookId, activeChapter, 1);
          render(container);
        }
      });
    }
    if (chBmBtn) {
      chBmBtn.addEventListener('click', () => {
        const b = bookCache.get(activeBookId);
        const firstText = (b && b.chapters[activeChapter - 1] && b.chapters[activeChapter - 1][0]) || '';
        const info = meta.find(x => x.id === activeBookId);
        toggleBookmark(activeBookId, info ? info.title : activeBookId, activeChapter, 0, firstText);
      });
    }

    // Bind verse tap-to-bookmark & Send to Cell
    container.querySelectorAll('[data-scr-verse]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-scr-send-v]')) return;
        const vNum = Number(el.getAttribute('data-scr-verse'));
        const b = bookCache.get(activeBookId);
        const info = meta.find(x => x.id === activeBookId);
        const text = (b && b.chapters[activeChapter - 1] && b.chapters[activeChapter - 1][vNum - 1]) || '';
        setLastRead(activeBookId, activeChapter, vNum);
        toggleBookmark(activeBookId, info ? info.title : activeBookId, activeChapter, vNum, text);
      });
    });
    container.querySelectorAll('[data-scr-send-v]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vNum = Number(btn.getAttribute('data-scr-send-v'));
        const b = bookCache.get(activeBookId);
        const info = meta.find(x => x.id === activeBookId);
        const text = (b && b.chapters[activeChapter - 1] && b.chapters[activeChapter - 1][vNum - 1]) || '';
        sendVerseToCell(info ? info.title : activeBookId, activeChapter, vNum, text);
      });
    });
    const prayPassageBtn = container.querySelector('#scrPrayPassageBtn');
    if (prayPassageBtn) {
      prayPassageBtn.addEventListener('click', () => {
        const b = bookCache.get(activeBookId);
        const info = meta.find(x => x.id === activeBookId);
        const label = info ? (info.id === 'psalms' ? `Psalm ${activeChapter}` : `${info.title} ${activeChapter}`) : `${activeBookId} ${activeChapter}`;
        window.dispatchEvent(new CustomEvent('abbey:open-lectio', {
          detail: {
            passage: {
              bookId: activeBookId,
              chapter: activeChapter,
              vStart: 1,
              vEnd: (b && b.chapters[activeChapter - 1] && b.chapters[activeChapter - 1].length) || 20,
              title: label
            }
          }
        }));
      });
    }
  }

  return { render, jumpTo };
}
