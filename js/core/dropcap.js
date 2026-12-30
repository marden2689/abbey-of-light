/**
 * Reusable Drop-Cap Component Hook (Wave 4 Ready)
 *
 * Extracts the first alphabetic letter A–Z (skipping leading punctuation or
 * quotation marks) and emits a styled typographic drop cap with
 * `data-dropcap-letter="X"` so Wave 4 can upgrade it to
 * `assets/illuminated/dropcaps/dropcap_${LETTER}.webp` in Illuminated Mode
 * from a single place. Screen-reader text remains intact.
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

  // Decorative drop cap is aria-hidden while full reading order stays intact for assistive tech
  return `<${tag} class="abbey-dropcap-p${className}" data-dropcap-host="true"${attrs}>` +
    (prefix ? `<span class="abbey-dropcap-prefix">${esc(prefix)}</span>` : '') +
    `<span class="abbey-dropcap" data-dropcap-letter="${letter}" aria-hidden="true">${esc(displayLetter)}</span>` +
    `<span class="sr-only">${esc(displayLetter)}</span>` +
    `${formatRest(rest)}` +
    `</${tag}>`;
}
