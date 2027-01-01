export const VISUAL_MODE_KEY = 'abbey_visual_mode_v1';
export const VISUAL_MODE_EVENT = 'abbey:visual-mode-change';

const CAPTIONS = {
  classic: 'Classic: clean minimal sanctuary',
  illuminated: 'Illuminated: Celtic monastic stone, vellum & candlelight'
};

const listeners = [];

function normalizeMode(val) {
  return val === 'classic' ? 'classic' : 'illuminated';
}

export function getVisualMode() {
  try {
    const raw = localStorage.getItem(VISUAL_MODE_KEY);
    if (raw === 'illuminated' || raw === 'classic') return raw;
  } catch (e) {}
  if (typeof document !== 'undefined' && document.documentElement) {
    const attr = document.documentElement.getAttribute('data-visual');
    if (attr === 'illuminated' || attr === 'classic') return attr;
  }
  return 'illuminated';
}

export function isIlluminated() {
  return getVisualMode() === 'illuminated';
}

function syncToggleUI(mode) {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-visual-mode-btn]').forEach(btn => {
    const active = btn.getAttribute('data-visual-mode-btn') === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('[data-visual-mode-caption]').forEach(el => {
    el.textContent = CAPTIONS[mode] || CAPTIONS.illuminated;
  });
}

export function applyVisualMode(mode, { persist = false, emit = true } = {}) {
  const next = normalizeMode(mode);
  if (typeof document !== 'undefined') {
    if (document.documentElement) document.documentElement.setAttribute('data-visual', next);
    if (document.body) document.body.setAttribute('data-visual', next);
  }
  if (persist) {
    try { localStorage.setItem(VISUAL_MODE_KEY, next); } catch (e) {}
  }
  syncToggleUI(next);
  if (emit) {
    listeners.forEach(fn => {
      try { fn(next); } catch (e) {}
    });
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent(VISUAL_MODE_EVENT, { detail: { mode: next } }));
      } catch (e) {}
    }
  }
  return next;
}

export function setVisualMode(mode) {
  return applyVisualMode(mode, { persist: true, emit: true });
}

export function toggleVisualMode() {
  return setVisualMode(isIlluminated() ? 'classic' : 'illuminated');
}

export function onVisualModeChange(fn) {
  if (typeof fn === 'function') listeners.push(fn);
}

export function initVisualMode() {
  const current = getVisualMode();
  applyVisualMode(current, { persist: false, emit: false });
  document.querySelectorAll('[data-visual-mode-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = normalizeMode(btn.getAttribute('data-visual-mode-btn'));
      if (target !== getVisualMode()) setVisualMode(target);
      else syncToggleUI(target);
    });
  });
}
