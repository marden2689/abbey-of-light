/* ============================================================
 * Lightweight Marian Garden Grace & Unlock Event Bridge
 * Never mutates other tabs' localStorage keys; only updates
 * abbey_garden_state counters & watering cooldown refreshes.
 * ============================================================ */

export const GARDEN_STATE_KEY = 'abbey_garden_state';

export const GRACE_REFRESH_TRIGGERS = [
  'rosary_decade_complete',
  'labyrinth_walk_complete',
  'chapel_candle_lit',
  'canonical_hour_change'
];

export function loadGardenRaw() {
  try {
    const raw = JSON.parse(localStorage.getItem(GARDEN_STATE_KEY) || '{}');
    return (raw && typeof raw === 'object') ? raw : {};
  } catch (e) {
    return {};
  }
}

export function saveGardenRaw(obj) {
  try { localStorage.setItem(GARDEN_STATE_KEY, JSON.stringify(obj)); } catch (e) {}
}

export function emitGardenEvent(eventName, meta = {}) {
  if (!eventName || typeof eventName !== 'string') return false;
  const st = loadGardenRaw();
  if (!st.events || typeof st.events !== 'object') st.events = {};
  st.events[eventName] = (Number(st.events[eventName]) || 0) + 1;

  if (eventName === 'library_read' && meta && meta.collection) {
    if (!st.libraryReads || typeof st.libraryReads !== 'object') st.libraryReads = {};
    const key = String(meta.collection);
    st.libraryReads[key] = (Number(st.libraryReads[key]) || 0) + 1;
  }

  let refreshedCount = 0;
  if (GRACE_REFRESH_TRIGGERS.includes(eventName) && st.beds && typeof st.beds === 'object') {
    Object.values(st.beds).forEach(bed => {
      if (bed && bed.plantId && (Number(bed.stage) || 0) < 3 && Number(bed.readyAt) > 0) {
        bed.readyAt = 0;
        refreshedCount += 1;
      }
    });
    if (refreshedCount > 0) {
      st.lastGraceRefresh = { trigger: eventName, at: Date.now(), count: refreshedCount };
    }
  }

  saveGardenRaw(st);
  try {
    window.dispatchEvent(new CustomEvent('abbey:garden-update', {
      detail: { eventName, meta, refreshedCount }
    }));
  } catch (e) {}
  return refreshedCount > 0;
}

export function getBloomingGardenSpeciesIds() {
  const st = loadGardenRaw();
  const ids = new Set();
  if (Array.isArray(st.bloomedSpecies)) {
    st.bloomedSpecies.forEach(id => { if (typeof id === 'string') ids.add(id); });
  }
  if (st.beds && typeof st.beds === 'object') {
    Object.values(st.beds).forEach(bed => {
      if (bed && bed.plantId && Number(bed.stage) >= 3) ids.add(bed.plantId);
    });
  }
  return [...ids];
}
