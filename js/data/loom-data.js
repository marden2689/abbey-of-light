/* ============================================================
 * THE ABBEY LOOM — Insular Natural Dyes, Knotwork & Weaving Data
 * Zero external raster assets; pure Canvas/SVG + CSS.
 * ============================================================ */

export const WOOL_PALETTE = [
  { id: 'woad', name: 'Woad Blue', hex: '#244a84', light: '#4e78b5', dark: '#142a4d' },
  { id: 'madder', name: 'Madder Red', hex: '#a63128', light: '#d05b4f', dark: '#631914' },
  { id: 'weld', name: 'Weld Gold', hex: '#d6a128', light: '#f4cd63', dark: '#87600f' },
  { id: 'lichen', name: 'Lichen Green', hex: '#2d6c53', light: '#549b7c', dark: '#183f30' },
  { id: 'heather', name: 'Heather Purple', hex: '#6b3b72', light: '#9964a1', dark: '#3e1f42' },
  { id: 'oakgall', name: 'Oak Gall Brown', hex: '#5a3d28', light: '#8a6548', dark: '#332014' },
  { id: 'fleece', name: 'Undyed Fleece', hex: '#e8dcc4', light: '#f7efe0', dark: '#b5a484' }
];

export const WOOL_MAP = Object.fromEntries(WOOL_PALETTE.map(c => [c.id, c]));

/* Dot-Grid Break-Line Celtic Knotwork Puzzles
 * Break key format:
 *   "h:c:r" -> horizontal break segment from dot (c, r) to (c+1, r), for r in 1..rows-1, c in 0..cols-1
 *   "v:c:r" -> vertical break segment from dot (c, r) to (c, r+1), for c in 1..cols-1, r in 0..rows-1
 * Outer frame edges (r=0, r=rows, c=0, c=cols) are always solid border mirrors. */
export const KNOT_PUZZLES = [
  {
    id: 'k1',
    name: '1. Simple Plait',
    cols: 4,
    rows: 4,
    color: 'woad',
    hint: 'No internal breaks — let the unbroken border plait weave freely.',
    breaks: []
  },
  {
    id: 'k2',
    name: '2. Twin Channels',
    cols: 4,
    rows: 4,
    color: 'lichen',
    hint: 'Divide the loom horizontally along the center seam.',
    breaks: ['h:0:2', 'h:1:2', 'h:2:2', 'h:3:2']
  },
  {
    id: 'k3',
    name: '3. Pillar Divide',
    cols: 4,
    rows: 4,
    color: 'madder',
    hint: 'Set two vertical center breaks to twin the descending cords.',
    breaks: ['v:2:1', 'v:2:2']
  },
  {
    id: 'k4',
    name: '4. Diamond Braid',
    cols: 4,
    rows: 4,
    color: 'weld',
    hint: 'Place a small square of breaks around the heart cell.',
    breaks: ['h:1:1', 'h:2:1', 'h:1:3', 'h:2:3']
  },
  {
    id: 'k5',
    name: "5. Solomon's Knot",
    cols: 4,
    rows: 4,
    color: 'heather',
    hint: 'Frame the inner crossing with four symmetric breaks.',
    breaks: ['h:1:2', 'h:2:2', 'v:2:1', 'v:2:2']
  },
  {
    id: 'k6',
    name: '6. Triquetra Frame',
    cols: 4,
    rows: 4,
    color: 'oakgall',
    hint: 'Anchor the four corners with short horizontal mirror bars.',
    breaks: ['h:0:1', 'h:3:1', 'h:0:3', 'h:3:3']
  },
  {
    id: 'k7',
    name: '7. Iona Cross',
    cols: 6,
    rows: 4,
    color: 'woad',
    hint: 'Shape four arms by mirroring horizontal and vertical breaks across center.',
    breaks: ['v:2:1', 'v:2:2', 'v:4:1', 'v:4:2', 'h:2:1', 'h:3:1', 'h:2:3', 'h:3:3']
  },
  {
    id: 'k8',
    name: '8. Lindisfarne Border',
    cols: 6,
    rows: 4,
    color: 'madder',
    hint: 'Alternate upper and lower step breaks to create a running Insular frieze.',
    breaks: ['h:1:1', 'h:1:3', 'h:3:2', 'h:4:1', 'h:4:3', 'v:2:1', 'v:4:2']
  }
];

/* Helper to expand compact 8x8 weaving rows using single-letter dye codes:
 *   W = woad, M = madder, G = weld (gold), L = lichen (green),
 *   H = heather (purple), B = oakgall (brown), F = fleece (undyed) */
const CODE_TO_DYE = {
  W: 'woad',
  M: 'madder',
  G: 'weld',
  L: 'lichen',
  H: 'heather',
  B: 'oakgall',
  F: 'fleece'
};

function expandPattern(rows) {
  return rows.map(row => row.split('').map(ch => CODE_TO_DYE[ch] || 'fleece'));
}

export const WEAVE_PUZZLES = [
  {
    id: 't1',
    name: '1. Chequered Braid',
    cols: 8,
    rows: 8,
    hint: 'Alternating woad and undyed fleece checks.',
    grid: expandPattern([
      'WFWFWFWF',
      'FWFWFWFW',
      'WFWFWFWF',
      'FWFWFWFW',
      'WFWFWFWF',
      'FWFWFWFW',
      'WFWFWFWF',
      'FWFWFWFW'
    ])
  },
  {
    id: 't2',
    name: '2. Abbey Step-Fret',
    cols: 8,
    rows: 8,
    hint: 'Stepped gold frets rising across madder wool.',
    grid: expandPattern([
      'MMMMMMMM',
      'MFGGGGFM',
      'MFGFFGFM',
      'MFGFFGFM',
      'MGGFFGGM',
      'MFFFFFFM',
      'MGGGGGGM',
      'MMMMMMMM'
    ])
  },
  {
    id: 't3',
    name: '3. Diamond Lozenge',
    cols: 8,
    rows: 8,
    hint: 'A centered heather diamond framed by fleece and woad.',
    grid: expandPattern([
      'WWWHHWWW',
      'WWHFFHWW',
      'WHFGGFHW',
      'HFGGGGFH',
      'HFGGGGFH',
      'WHFGGFHW',
      'WWHFFHWW',
      'WWWHHWWW'
    ])
  },
  {
    id: 't4',
    name: '4. Iona Cross Band',
    cols: 8,
    rows: 8,
    hint: 'A golden cross ringed in lichen green.',
    grid: expandPattern([
      'LLLGGLLL',
      'LLFGGFLL',
      'LFGGGGFL',
      'GGGGGGGG',
      'GGGGGGGG',
      'LFGGGGFL',
      'LLFGGFLL',
      'LLLGGLLL'
    ])
  },
  {
    id: 't5',
    name: '5. Herringbone Twill',
    cols: 8,
    rows: 8,
    hint: 'Balanced diagonal oak-gall and fleece twill weave.',
    grid: expandPattern([
      'BFFBBFFB',
      'FBFFFFBF',
      'FFBWWBFF',
      'BFFWWFFB',
      'FBFFFFBF',
      'FFBWWBFF',
      'BFFWWFFB',
      'FBFFFFBF'
    ])
  },
  {
    id: 't6',
    name: '6. Cloister Key Border',
    cols: 8,
    rows: 8,
    hint: 'Interlocking madder and fleece key turns.',
    grid: expandPattern([
      'MMMMMMMM',
      'MFFFFFFM',
      'MFMMMMFM',
      'MFMFFMFM',
      'MFMGGMFM',
      'MFMMMMFM',
      'MFFFFFFM',
      'MMMMMMMM'
    ])
  },
  {
    id: 't7',
    name: '7. Cloister Chevron',
    cols: 8,
    rows: 8,
    hint: 'Pointed lichen and weld chevrons marching upward.',
    grid: expandPattern([
      'FFFGGFFF',
      'FFGLLGFF',
      'FGLLLLGF',
      'GLLFFLLG',
      'LLFFFFLL',
      'LWWFFWWL',
      'WWFGGFWW',
      'WFGGGGFW'
    ])
  },
  {
    id: 't8',
    name: '8. Sanctuary Star',
    cols: 8,
    rows: 8,
    hint: 'Eight-pointed gold star on midnight woad.',
    grid: expandPattern([
      'WWWGMWWW',
      'WFGWGGFW',
      'WGGFFGGW',
      'MGFWWFGM',
      'MGFWWFGM',
      'WGGFFGGW',
      'WFGWGGFW',
      'WWWGMWWW'
    ])
  }
];
