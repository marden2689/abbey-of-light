/* ============================================================
 * BOOK OF ILLUMINATIONS — IndexedDB Multi-Save Snapshot Store
 * Stores independent completed Scriptorium plate snapshots
 * (never overwritten on repaint or reset) plus the active
 * edition pointer hung in The Cell.
 * ============================================================ */

const DB_NAME = 'abbey_illuminations_db';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const CELL_HUNG_KEY = 'abbey_cell_hung_illumination_v1';
const LS_FALLBACK_KEY = 'abbey_illuminations_fallback_v1';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
  return dbPromise;
}

function readFallback() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_FALLBACK_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (_) {
    return [];
  }
}

function writeFallback(arr) {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(arr));
    return true;
  } catch (_) {
    return false;
  }
}

function formatDateLabel(ts) {
  try {
    const d = new Date(ts);
    const datePart = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    const timePart = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    return `${datePart} · ${timePart}`;
  } catch (_) {
    return '';
  }
}

export function slugifyPlateName(name) {
  return String(name || 'folio')
    .replace(/^\d+\.\s*/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'folio';
}

export function downloadIlluminationPng(dataUrl, plateName, createdAt = Date.now()) {
  if (!dataUrl) return;
  const d = new Date(createdAt);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const filename = `abbey-of-light-${slugifyPlateName(plateName)}-${yyyy}-${mm}-${dd}.png`;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function getHungIlluminationId() {
  try {
    return localStorage.getItem(CELL_HUNG_KEY) || null;
  } catch (_) {
    return null;
  }
}

export function setHungIlluminationId(id) {
  try {
    if (id) localStorage.setItem(CELL_HUNG_KEY, id);
    else localStorage.removeItem(CELL_HUNG_KEY);
  } catch (_) {}
  window.dispatchEvent(new CustomEvent('abbey:cell-illumination-changed', { detail: { id: id || null } }));
}

export function clearHungIllumination() {
  setHungIlluminationId(null);
}

function notifyUpdated(detail = {}) {
  window.dispatchEvent(new CustomEvent('abbey:illuminations-updated', { detail }));
}

export async function saveIlluminationSnapshot({ plateId, plateName, motto = '', mode = 'illuminated', dataUrl }) {
  if (!dataUrl) throw new Error('No snapshot image data provided.');
  const now = Date.now();
  const record = {
    id: `illum_${now}_${Math.random().toString(36).slice(2, 7)}`,
    plateId: String(plateId || ''),
    plateName: String(plateName || 'Illuminated Folio'),
    motto: String(motto || ''),
    mode: mode === 'classic' ? 'classic' : 'illuminated',
    createdAt: now,
    dateLabel: formatDateLabel(now),
    dataUrl
  };

  const db = await openDb();
  if (db) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).add(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
    });
  } else {
    const arr = readFallback();
    arr.unshift(record);
    if (!writeFallback(arr)) {
      throw new Error('Storage full — please export or delete older editions.');
    }
  }
  notifyUpdated({ addedId: record.id });
  return record;
}

export async function listIlluminationSnapshots() {
  const db = await openDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(rows);
        };
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }
  return readFallback().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getIlluminationSnapshot(id) {
  if (!id) return null;
  const db = await openDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }
  return readFallback().find(r => r.id === id) || null;
}

export async function deleteIlluminationSnapshot(id) {
  if (!id) return;
  const db = await openDb();
  if (db) {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
    });
  } else {
    const arr = readFallback().filter(r => r.id !== id);
    writeFallback(arr);
  }
  if (getHungIlluminationId() === id) {
    clearHungIllumination();
  }
  notifyUpdated({ deletedId: id });
}
