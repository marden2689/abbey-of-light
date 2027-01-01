// Single source of truth for app version metadata shown in the Directory drawer footer.
// Keep SW_CODE_CACHE synced with CODE_CACHE in sw.js.
export const APP_VERSION = 'v1.14.0';
export const SW_CODE_CACHE = 'abbey-of-light-code-v84';
export const SW_CODE_LABEL = SW_CODE_CACHE.replace(/^abbey-of-light-code-/, 'sw-code-');

export function renderDevVersionBadge() {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('abbeyDevVersionBadge');
  if (!el) return;
  el.textContent = `Abbey of Light · ${APP_VERSION} · ${SW_CODE_LABEL}`;
}
