/**
 * Shared Bible translation & BCP edition preferences, plus bidirectional
 * Latin Vulgate (Douay-Rheims / traditional CPDV) <-> Hebrew/Masoretic (KJV / Roman Lectionary)
 * Psalm numbering helper.
 *
 * Note: assets/data/scripture/psalms.json in this repository is already normalized to
 * Hebrew / Roman Lectionary 1–150 numbering (matching KJV 1:1). This helper preserves
 * exact cross-reference display and supports Vulgate <-> Hebrew conversion anywhere needed.
 */

export const BIBLE_VERSION_KEY = 'abbey_bible_version';
export const BCP_EDITION_KEY = 'abbey_bcp_edition';

export const KJV_BOOK_IDS = new Set([
  'psalms',
  'matthew',
  'mark',
  'luke',
  'john',
  'acts'
]);

export function getBibleVersion() {
  try {
    const v = localStorage.getItem(BIBLE_VERSION_KEY);
    return v === 'kjv' ? 'kjv' : 'cpdv';
  } catch (e) {
    return 'cpdv';
  }
}

export function setBibleVersion(ver) {
  const clean = ver === 'kjv' ? 'kjv' : 'cpdv';
  try {
    localStorage.setItem(BIBLE_VERSION_KEY, clean);
  } catch (e) {}
  return clean;
}

export function getBcpEdition() {
  try {
    const ed = localStorage.getItem(BCP_EDITION_KEY);
    return ed === '1979' ? '1979' : '1928';
  } catch (e) {
    return '1928';
  }
}

export function setBcpEdition(ed) {
  const clean = ed === '1979' ? '1979' : '1928';
  try {
    localStorage.setItem(BCP_EDITION_KEY, clean);
  } catch (e) {}
  return clean;
}

/**
 * Convert a Latin Vulgate psalm number (1–150) to Hebrew/Masoretic numbering (1–150).
 * Returns { primary, range, paired, note }.
 */
export function vulgateToHebrew(vulgateNum) {
  const n = Math.floor(Number(vulgateNum));
  if (!Number.isFinite(n) || n < 1 || n > 150) return null;

  if (n <= 8 || n >= 148) {
    return { primary: n, range: [n], paired: null, note: null };
  }
  if (n === 9) {
    return { primary: 9, range: [9, 10], paired: 10, note: 'Vulgate 9 spans Hebrew Psalms 9 & 10' };
  }
  if (n >= 10 && n <= 112) {
    return { primary: n + 1, range: [n + 1], paired: null, note: null };
  }
  if (n === 113) {
    return { primary: 114, range: [114, 115], paired: 115, note: 'Vulgate 113 spans Hebrew Psalms 114 & 115' };
  }
  if (n === 114 || n === 115) {
    return { primary: 116, range: [116], paired: null, note: 'Vulgate 114–115 are combined as Hebrew Psalm 116' };
  }
  if (n >= 116 && n <= 145) {
    return { primary: n + 1, range: [n + 1], paired: null, note: null };
  }
  // n === 146 || n === 147
  return { primary: 147, range: [147], paired: null, note: 'Vulgate 146–147 are combined as Hebrew Psalm 147' };
}

/**
 * Convert a Hebrew/Masoretic psalm number (1–150) to Latin Vulgate numbering (1–150).
 * Returns { primary, label, range, pairedHebrew, note }.
 */
export function hebrewToVulgate(hebrewNum) {
  const n = Math.floor(Number(hebrewNum));
  if (!Number.isFinite(n) || n < 1 || n > 150) return null;

  if (n <= 8 || n >= 148) {
    return { primary: n, label: String(n), range: [n], pairedHebrew: null, note: null };
  }
  if (n === 9) {
    return { primary: 9, label: '9A', range: [9], pairedHebrew: 10, note: 'Combined with Psalm 10 as Vulgate 9' };
  }
  if (n === 10) {
    return { primary: 9, label: '9B', range: [9], pairedHebrew: 9, note: 'Combined with Psalm 9 as Vulgate 9' };
  }
  if (n >= 11 && n <= 113) {
    return { primary: n - 1, label: String(n - 1), range: [n - 1], pairedHebrew: null, note: null };
  }
  if (n === 114) {
    return { primary: 113, label: '113A', range: [113], pairedHebrew: 115, note: 'Combined with Psalm 115 as Vulgate 113' };
  }
  if (n === 115) {
    return { primary: 113, label: '113B', range: [113], pairedHebrew: 114, note: 'Combined with Psalm 114 as Vulgate 113' };
  }
  if (n === 116) {
    return { primary: 114, label: '114–115', range: [114, 115], pairedHebrew: null, note: 'Split into Vulgate 114 & 115' };
  }
  if (n >= 117 && n <= 146) {
    return { primary: n - 1, label: String(n - 1), range: [n - 1], pairedHebrew: null, note: null };
  }
  // n === 147
  return { primary: 146, label: '146–147', range: [146, 147], pairedHebrew: null, note: 'Split into Vulgate 146 & 147' };
}

/**
 * Returns the concise secondary Psalm header label when Hebrew and Vulgate numbers differ,
 * e.g. "Psalm 23 · Vulgate 22". Returns null when both systems agree (1–8, 148–150).
 */
export function getPsalmCrossRefLabel(hebrewNum) {
  const info = hebrewToVulgate(hebrewNum);
  if (!info || (info.label === String(hebrewNum) && !info.pairedHebrew)) return null;
  return `Psalm ${hebrewNum} · Vulgate ${info.label}`;
}

/**
 * For split psalms (9/10 and 114/115), returns { chapter, label } for a one-tap link.
 */
export function getPsalmPairLink(hebrewNum) {
  const info = hebrewToVulgate(hebrewNum);
  if (!info || !info.pairedHebrew) return null;
  return {
    chapter: info.pairedHebrew,
    label: `See paired Psalm ${info.pairedHebrew} (Vulgate ${info.primary})`
  };
}
