// Shared Chapel Beeswax Taper Economy (synced between The Chapel & The Apiary)
// Starter count: 8 tapers. Cap: 12 tapers. Persisted in localStorage['abbey_chapel_tapers'].
export const TAPERS_STORAGE_KEY = 'abbey_chapel_tapers';
export const DEFAULT_TAPERS = 8;
export const MAX_TAPERS = 12;

let pendingApiaryGame = null;

export function getTaperCount() {
  try {
    const raw = localStorage.getItem(TAPERS_STORAGE_KEY);
    if (raw === null || raw === '') {
      localStorage.setItem(TAPERS_STORAGE_KEY, String(DEFAULT_TAPERS));
      return DEFAULT_TAPERS;
    }
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 0) {
      localStorage.setItem(TAPERS_STORAGE_KEY, String(DEFAULT_TAPERS));
      return DEFAULT_TAPERS;
    }
    return Math.min(MAX_TAPERS, n);
  } catch (e) {
    return DEFAULT_TAPERS;
  }
}

export function setTaperCount(n) {
  const clamped = Math.max(0, Math.min(MAX_TAPERS, Math.floor(Number(n) || 0)));
  try {
    localStorage.setItem(TAPERS_STORAGE_KEY, String(clamped));
  } catch (e) {}
  try {
    window.dispatchEvent(new CustomEvent('abbey:tapers-changed', { detail: { count: clamped } }));
  } catch (e) {}
  return clamped;
}

export function consumeTaper(amount = 1) {
  const cur = getTaperCount();
  if (cur < amount) return { ok: false, count: cur };
  const next = setTaperCount(cur - amount);
  return { ok: true, count: next };
}

export function addTapers(amount = 2) {
  const cur = getTaperCount();
  const next = setTaperCount(cur + amount);
  return { added: next - cur, count: next, capped: cur + amount > MAX_TAPERS };
}

export function onTaperChange(cb) {
  if (typeof cb !== 'function') return;
  window.addEventListener('abbey:tapers-changed', (e) => {
    cb(e && e.detail && typeof e.detail.count === 'number' ? e.detail.count : getTaperCount());
  });
}

export function setPendingApiaryGame(gameId) {
  pendingApiaryGame = gameId || null;
}

export function consumePendingApiaryGame() {
  const g = pendingApiaryGame;
  pendingApiaryGame = null;
  return g;
}
