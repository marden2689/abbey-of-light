import { switchTab } from '../core/nav.js';
import { playChime } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';
import {
  listIlluminationSnapshots,
  deleteIlluminationSnapshot,
  getHungIlluminationId,
  setHungIlluminationId,
  clearHungIllumination,
  downloadIlluminationPng
} from '../core/illuminations-store.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createIlluminationsGalleryView() {
  let snapshots = [];
  let activeIdx = 0;
  let viewMode = 'page'; // 'page' | 'grid'
  let fsOpen = false;
  let fsZoom = 1;
  let fsPanX = 0;
  let fsPanY = 0;
  let fsOverlayEl = null;

  function ensureFsOverlay() {
    if (fsOverlayEl) return fsOverlayEl;
    const el = document.createElement('div');
    el.id = 'illumGalleryFsOverlay';
    el.className = 'illum-gal-fs hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Illuminated plate full-screen viewer');
    el.innerHTML = `
      <div class="abbey-fs-header illum-gal-fs-head">
        <div class="abbey-fs-title-wrap">
          <span id="igFsTitle" class="font-title abbey-fs-title"></span>
          <span id="igFsDate" class="badge abbey-fs-badge"></span>
        </div>
        <div class="abbey-fs-actions">
          <button type="button" id="igFsZoomBtn" class="pill-btn">Zoom: 1×</button>
          <button type="button" id="igFsExitBtn" class="calm-btn abbey-fs-exit">✕ Exit Full Screen</button>
        </div>
      </div>
      <div class="illum-gal-fs-stage" id="igFsStage">
        <img id="igFsImg" class="illum-gal-fs-img" alt="Saved illuminated plate" draggable="false" />
      </div>
      <div class="abbey-fs-dock illum-gal-fs-dock">
        <button type="button" id="igFsPrevBtn" class="pill-btn">‹ Prev</button>
        <button type="button" id="igFsHangBtn" class="pill-btn">Hang in Cell</button>
        <button type="button" id="igFsExportBtn" class="pill-btn">⬇ Export PNG</button>
        <button type="button" id="igFsNextBtn" class="pill-btn">Next ›</button>
      </div>
    `;
    document.body.appendChild(el);
    fsOverlayEl = el;

    let dragging = false, startX = 0, startY = 0, pStartX = 0, pStartY = 0;
    const img = el.querySelector('#igFsImg');
    const stage = el.querySelector('#igFsStage');

    const applyTransform = () => {
      if (fsZoom <= 1) { fsPanX = 0; fsPanY = 0; }
      else {
        const rect = stage.getBoundingClientRect();
        const maxX = Math.max(0, (rect.width * (fsZoom - 1)) / 2);
        const maxY = Math.max(0, (rect.height * (fsZoom - 1)) / 2);
        fsPanX = Math.max(-maxX, Math.min(maxX, fsPanX));
        fsPanY = Math.max(-maxY, Math.min(maxY, fsPanY));
      }
      img.style.transform = `translate(${fsPanX.toFixed(1)}px, ${fsPanY.toFixed(1)}px) scale(${fsZoom})`;
      const zb = el.querySelector('#igFsZoomBtn');
      if (zb) {
        zb.classList.toggle('active', fsZoom > 1);
        zb.textContent = `Zoom: ${fsZoom}×`;
      }
    };

    stage.addEventListener('pointerdown', (e) => {
      if (fsZoom <= 1) return;
      dragging = true;
      startX = e.clientX; startY = e.clientY;
      pStartX = fsPanX; pStartY = fsPanY;
      stage.setPointerCapture?.(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging || fsZoom <= 1) return;
      fsPanX = pStartX + (e.clientX - startX);
      fsPanY = pStartY + (e.clientY - startY);
      applyTransform();
    });
    stage.addEventListener('pointerup', () => { dragging = false; });
    stage.addEventListener('pointercancel', () => { dragging = false; });

    el.querySelector('#igFsZoomBtn').addEventListener('click', () => {
      fsZoom = fsZoom === 1 ? 2 : (fsZoom === 2 ? 3 : 1);
      applyTransform();
    });
    el.querySelector('#igFsExitBtn').addEventListener('click', closeFs);
    el.querySelector('#igFsPrevBtn').addEventListener('click', () => {
      if (snapshots.length < 2) return;
      activeIdx = (activeIdx - 1 + snapshots.length) % snapshots.length;
      fsZoom = 1; syncFsContent(); applyTransform();
    });
    el.querySelector('#igFsNextBtn').addEventListener('click', () => {
      if (snapshots.length < 2) return;
      activeIdx = (activeIdx + 1) % snapshots.length;
      fsZoom = 1; syncFsContent(); applyTransform();
    });
    el.querySelector('#igFsHangBtn').addEventListener('click', () => {
      const snap = snapshots[activeIdx];
      if (!snap) return;
      const isHung = getHungIlluminationId() === snap.id;
      if (isHung) {
        clearHungIllumination();
        showToast('Removed edition from The Cell.');
      } else {
        setHungIlluminationId(snap.id);
        showToast(`✦ Hung “${snap.plateName}” in The Cell.`);
        playChime(659.25, 0.45, 0.02);
      }
      syncFsContent();
    });
    el.querySelector('#igFsExportBtn').addEventListener('click', () => {
      const snap = snapshots[activeIdx];
      if (!snap) return;
      downloadIlluminationPng(snap.dataUrl, snap.plateName, snap.createdAt);
      showToast(`Exported ${snap.plateName} as PNG.`);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && fsOpen) closeFs();
    });

    return el;
  }

  function syncFsContent() {
    if (!fsOverlayEl) return;
    const snap = snapshots[activeIdx];
    if (!snap) { closeFs(); return; }
    fsOverlayEl.querySelector('#igFsTitle').textContent = snap.plateName;
    fsOverlayEl.querySelector('#igFsDate').textContent = snap.dateLabel || '';
    fsOverlayEl.querySelector('#igFsImg').src = snap.dataUrl;
    const hb = fsOverlayEl.querySelector('#igFsHangBtn');
    const isHung = getHungIlluminationId() === snap.id;
    hb.classList.toggle('active', isHung);
    hb.textContent = isHung ? '✦ Hung in Cell' : 'Hang in Cell';
    fsOverlayEl.querySelector('#igFsPrevBtn').disabled = snapshots.length < 2;
    fsOverlayEl.querySelector('#igFsNextBtn').disabled = snapshots.length < 2;
  }

  function openFs(idx) {
    activeIdx = Math.max(0, Math.min(snapshots.length - 1, idx));
    const el = ensureFsOverlay();
    fsOpen = true;
    fsZoom = 1; fsPanX = 0; fsPanY = 0;
    el.classList.remove('hidden');
    document.body.classList.add('abbey-fs-locked');
    syncFsContent();
    const img = el.querySelector('#igFsImg');
    if (img) img.style.transform = 'translate(0px, 0px) scale(1)';
  }

  function closeFs() {
    if (!fsOverlayEl) return;
    fsOpen = false;
    fsOverlayEl.classList.add('hidden');
    document.body.classList.toggle('abbey-fs-locked', Boolean(document.querySelector('.abbey-workspace.is-fullscreen')));
  }

  async function render(indexEl, readerEl) {
    snapshots = await listIlluminationSnapshots();
    if (activeIdx >= snapshots.length) activeIdx = Math.max(0, snapshots.length - 1);
    const hungId = getHungIlluminationId();

    if (indexEl) {
      if (!snapshots.length) {
        indexEl.innerHTML = `<div class="lib-index-empty">No saved plates yet</div>`;
      } else {
        indexEl.innerHTML = snapshots.map((snap, i) => `
          <button type="button" class="lib-index-item${i === activeIdx ? ' active' : ''}" data-ig-idx="${i}">
            <span class="lib-item-icon" aria-hidden="true">${snap.id === hungId ? '✦' : '📘'}</span>
            <span class="lib-item-copy">
              <strong>${escapeHtml(snap.plateName)}</strong>
              <small>${escapeHtml(snap.dateLabel || '')}${snap.id === hungId ? ' · In Cell' : ''}</small>
            </span>
          </button>
        `).join('');
        indexEl.querySelectorAll('[data-ig-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            activeIdx = Number(btn.getAttribute('data-ig-idx')) || 0;
            viewMode = 'page';
            render(indexEl, readerEl);
            playChime(523.25, 0.22, 0.012);
          });
        });
      }
    }

    if (!readerEl) return;

    if (!snapshots.length) {
      readerEl.innerHTML = `
        <div class="illum-gal-empty">
          <div class="illum-gal-empty-icon" aria-hidden="true">📘</div>
          <h3 class="font-title lib-reader-title">Book of Illuminations</h3>
          <p class="font-body" style="color:var(--ivory); max-width:420px; margin:8px auto 16px;">
            Your personal bound volume of completed Scriptorium plates. Finish illuminating any folio and tap
            <strong>Save to Book of Illuminations</strong> to preserve each edition here, export PNGs, or hang your favorite in The Cell.
          </p>
          <button type="button" id="igOpenScriptoriumBtn" class="calm-btn active">Open The Scriptorium →</button>
        </div>
      `;
      readerEl.querySelector('#igOpenScriptoriumBtn')?.addEventListener('click', () => switchTab('scriptorium'));
      return;
    }

    const headerBar = `
      <div class="illum-gal-head">
        <div>
          <div class="lib-eyebrow">📘 Completed Folios Archive</div>
          <h3 class="font-title lib-reader-title">Book of Illuminations</h3>
        </div>
        <div class="lib-toggle-group" role="group" aria-label="Gallery view">
          <button type="button" class="pill-btn${viewMode === 'page' ? ' active' : ''}" data-ig-view="page">Page View</button>
          <button type="button" class="pill-btn${viewMode === 'grid' ? ' active' : ''}" data-ig-view="grid">Grid (${snapshots.length})</button>
        </div>
      </div>
    `;

    if (viewMode === 'grid') {
      readerEl.innerHTML = `
        ${headerBar}
        <div class="illum-gal-grid">
          ${snapshots.map((snap, i) => `
            <button type="button" class="illum-gal-thumb${i === activeIdx ? ' active' : ''}" data-ig-open="${i}">
              <img src="${snap.dataUrl}" alt="${escapeHtml(snap.plateName)}" loading="lazy" />
              <div class="illum-gal-thumb-meta">
                <strong>${escapeHtml(snap.plateName)}</strong>
                <small>${escapeHtml(snap.dateLabel || '')}${snap.id === hungId ? ' · ✦ In Cell' : ''}</small>
              </div>
            </button>
          `).join('')}
        </div>
      `;
    } else {
      const snap = snapshots[activeIdx];
      const isHung = snap.id === hungId;
      readerEl.innerHTML = `
        ${headerBar}
        <div class="illum-gal-page">
          <div class="illum-gal-nav">
            <button type="button" class="pill-btn" id="igPrevBtn" ${snapshots.length < 2 ? 'disabled' : ''}>‹ Prev</button>
            <span class="badge">${activeIdx + 1} / ${snapshots.length}</span>
            <button type="button" class="pill-btn" id="igNextBtn" ${snapshots.length < 2 ? 'disabled' : ''}>Next ›</button>
          </div>
          <div class="illum-gal-frame">
            <img src="${snap.dataUrl}" alt="${escapeHtml(snap.plateName)}" class="illum-gal-plate-img" id="igPlateImg" />
          </div>
          <div class="illum-gal-caption">
            <div class="font-title illum-gal-title">${escapeHtml(snap.plateName)}</div>
            <div class="illum-gal-meta">${escapeHtml(snap.dateLabel || '')} · ${snap.mode === 'classic' ? 'Classic Mode' : 'Illuminated Mode'}${isHung ? ' · <span class="illum-gal-hung-tag">✦ Hung in The Cell</span>' : ''}</div>
            ${snap.motto ? `<div class="illum-gal-motto">“${escapeHtml(snap.motto)}”</div>` : ''}
          </div>
          <div class="illum-gal-actions">
            <button type="button" class="pill-btn" id="igFsBtn">⛶ Full Screen</button>
            <button type="button" class="pill-btn${isHung ? ' active' : ''}" id="igHangBtn">${isHung ? '✦ Remove from Cell' : 'Hang in Cell'}</button>
            <button type="button" class="pill-btn" id="igExportBtn">⬇ Export PNG</button>
            <button type="button" class="pill-btn illum-gal-del" id="igDeleteBtn">Delete</button>
          </div>
        </div>
      `;
    }

    readerEl.querySelectorAll('[data-ig-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        viewMode = btn.getAttribute('data-ig-view');
        render(indexEl, readerEl);
      });
    });
    readerEl.querySelectorAll('[data-ig-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeIdx = Number(btn.getAttribute('data-ig-open')) || 0;
        viewMode = 'page';
        render(indexEl, readerEl);
      });
    });
    readerEl.querySelector('#igPrevBtn')?.addEventListener('click', () => {
      activeIdx = (activeIdx - 1 + snapshots.length) % snapshots.length;
      render(indexEl, readerEl);
      playChime(493.88, 0.2, 0.012);
    });
    readerEl.querySelector('#igNextBtn')?.addEventListener('click', () => {
      activeIdx = (activeIdx + 1) % snapshots.length;
      render(indexEl, readerEl);
      playChime(523.25, 0.2, 0.012);
    });
    readerEl.querySelector('#igPlateImg')?.addEventListener('click', () => openFs(activeIdx));
    readerEl.querySelector('#igFsBtn')?.addEventListener('click', () => openFs(activeIdx));
    readerEl.querySelector('#igHangBtn')?.addEventListener('click', () => {
      const snap = snapshots[activeIdx];
      if (!snap) return;
      if (getHungIlluminationId() === snap.id) {
        clearHungIllumination();
        showToast('Removed edition from The Cell.');
      } else {
        setHungIlluminationId(snap.id);
        showToast(`✦ Hung “${snap.plateName}” in The Cell.`);
        playChime(659.25, 0.5, 0.022);
      }
      render(indexEl, readerEl);
    });
    readerEl.querySelector('#igExportBtn')?.addEventListener('click', () => {
      const snap = snapshots[activeIdx];
      if (!snap) return;
      downloadIlluminationPng(snap.dataUrl, snap.plateName, snap.createdAt);
      showToast(`Exported ${snap.plateName} as PNG.`);
    });
    readerEl.querySelector('#igDeleteBtn')?.addEventListener('click', async () => {
      const snap = snapshots[activeIdx];
      if (!snap) return;
      if (!window.confirm(`Delete this saved edition of “${snap.plateName}” from the Book of Illuminations?`)) return;
      await deleteIlluminationSnapshot(snap.id);
      showToast('Deleted saved edition.');
      render(indexEl, readerEl);
    });
  }

  return {
    render,
    getCount: async () => (await listIlluminationSnapshots()).length
  };
}
