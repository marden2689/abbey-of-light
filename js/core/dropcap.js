/**
 * Reusable Drop-Cap Component Hook (Wave 4 — Illuminated WebP Drop Caps)
 *
 * - Classic Mode: displays the crisp serif typographic drop cap (zero image layout).
 * - Illuminated Mode: displays `assets/illuminated/dropcaps/dropcap_${LETTER}.webp`
 *   floated inline, with automatic graceful fallback to the serif typographic letter
 *   if any letter asset is missing or fails to load.
 * - Screen-reader text remains intact via aria-hidden on decorative elements + .sr-only.
 */
function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function extractDropCap(text) {
  const raw = String(text || '');
  const match = raw.match(/^([^A-Za-z]*)([A-Za-z])([\s\S]*)$/);
  if (!match) return { prefix: '', letter: '', rest: raw };
  return {
    prefix: match[1] || '',
    letter: match[2].toUpperCase(),
    displayLetter: match[2],
    rest: match[3] || ''
  };
}

export function renderDropCapParagraph(text, options = {}) {
  const tag = options.tag || 'p';
  const className = options.className ? ` ${options.className}` : '';
  const attrs = options.attrs ? ` ${options.attrs}` : '';
  const raw = String(text || '');
  const { prefix, letter, displayLetter, rest } = extractDropCap(raw);
  const preserveNewlines = options.preserveNewlines !== false;
  const formatRest = (s) => (preserveNewlines ? esc(s).replace(/\n/g, '<br>') : esc(s));

  if (!letter) {
    return `<${tag} class="abbey-dropcap-p${className}"${attrs}>${formatRest(raw)}</${tag}>`;
  }

  const src = `./assets/illuminated/dropcaps/dropcap_${letter}.webp`;
  const onErr = `this.style.display='none';if(this.parentNode)this.parentNode.classList.add('has-dropcap-fallback');`;

  return `<${tag} class="abbey-dropcap-p${className}" data-dropcap-host="true"${attrs}>` +
    (prefix ? `<span class="abbey-dropcap-prefix">${esc(prefix)}</span>` : '') +
    `<span class="abbey-dropcap abbey-dropcap-text" data-dropcap-letter="${letter}" aria-hidden="true">${esc(displayLetter)}</span>` +
    `<img class="abbey-dropcap-img" src="${src}" data-dropcap-letter="${letter}" alt="" aria-hidden="true" loading="lazy" decoding="async" onerror="${onErr}" />` +
    `<span class="sr-only">${esc(displayLetter)}</span>` +
    `${formatRest(rest)}` +
    `</${tag}>`;
}
