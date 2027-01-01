import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { isChimesEnabled, playChime, playWoodPlace, playWoodMove, playWoodCapture } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';

const GAMES_STATS_KEY = 'abbey_games_stats_v1';

const ILLUM_ASSETS = {
  boardOak: './assets/illuminated/games/board_oak.webp',
  boardSlate: './assets/illuminated/games/board_slate.webp',
  ivory: './assets/illuminated/games/piece_ivory.webp',
  oak: './assets/illuminated/games/piece_oak.webp',
  fox: './assets/illuminated/games/piece_fox.webp',
  kingHnef: './assets/illuminated/games/piece_king_hnefatafl.webp',
  kingIvory: './assets/illuminated/games/piece_king_ivory.webp',
  kingOak: './assets/illuminated/games/piece_king_oak.webp'
};

const GAME_META = [
  {
    id: 'morris',
    label: "Nine Men's Morris",
    short: 'Morris',
    board: 'oak',
    pieces: 'Ivory vs. Bog Oak',
    rules: 'Place 9 stones each, then slide along lines to form mills (3 in a row). Each mill removes one opponent stone. Reduce your rival to 2 stones or block all moves to win.'
  },
  {
    id: 'fox',
    label: 'Fox & Geese',
    short: 'Fox & Geese',
    board: 'oak',
    pieces: 'Fox vs. 13 Geese',
    rules: 'Geese move along lines (no backward steps) to hem in the Fox. The Fox moves any direction and jumps over adjacent Geese to capture them (multi-jumps allowed). Fox wins by reducing Geese below 4.'
  },
  {
    id: 'hnefatafl',
    label: 'Brandubh (Hnefatafl)',
    short: 'Hnefatafl',
    board: 'slate',
    pieces: 'King & 4 Defenders vs. 8 Attackers',
    rules: 'Attackers strike first. Pieces move like rooks (any distance orthogonally) and capture by sandwiching an enemy between two foes or a corner. The King escapes by reaching any corner refuge.'
  },
  {
    id: 'draughts',
    label: 'Draughts (Checkers)',
    short: 'Draughts',
    board: 'oak',
    pieces: 'Ivory vs. Bog Oak (Crowned Kings)',
    rules: 'Move diagonally on dark squares. Jump an adjacent opponent to capture (multi-jumps continue automatically). Reach the far rank to crown a King who moves both forward and backward.'
  },
  {
    id: 'achi',
    label: 'Achi',
    short: 'Achi',
    board: 'slate',
    pieces: 'Ivory vs. Bog Oak',
    rules: 'Place 3 stones each on the 9 intersections, then slide along any connected line into the open space. Align 3 in a row horizontally, vertically, or diagonally to win.'
  }
];

const SIDE_OPTIONS = {
  morris: {
    defaultSide: 'W',
    options: [
      { id: 'W', label: 'First (Ivory)', badge: 'Ivory · 1st' },
      { id: 'B', label: 'Second (Oak)', badge: 'Oak · 2nd' }
    ]
  },
  fox: {
    defaultSide: 'F',
    options: [
      { id: 'F', label: 'Fox', badge: 'Fox · 1st' },
      { id: 'G', label: 'Geese', badge: 'Geese · 2nd' }
    ]
  },
  hnefatafl: {
    defaultSide: 'D',
    options: [
      { id: 'D', label: 'Defenders', badge: 'Defenders · 2nd' },
      { id: 'A', label: 'Attackers', badge: 'Attackers · 1st' }
    ]
  },
  draughts: {
    defaultSide: 'w',
    options: [
      { id: 'w', label: 'First (Ivory)', badge: 'Ivory · 1st' },
      { id: 'b', label: 'Second (Oak)', badge: 'Oak · 2nd' }
    ]
  },
  achi: {
    defaultSide: 'W',
    options: [
      { id: 'W', label: 'First (Ivory)', badge: 'Ivory · 1st' },
      { id: 'B', label: 'Second (Oak)', badge: 'Oak · 2nd' }
    ]
  }
};

function loadStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(GAMES_STATS_KEY) || '{}');
    return {
      wins: Number(raw.wins) || 0,
      played: Number(raw.played) || 0,
      byGame: (raw.byGame && typeof raw.byGame === 'object') ? raw.byGame : {}
    };
  } catch {
    return { wins: 0, played: 0, byGame: {} };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(GAMES_STATS_KEY, JSON.stringify(stats));
  } catch { /* ignore storage errors */ }
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function softChime(freq, dur = 0.22, gain = 0.018) {
  if (!isChimesEnabled()) return;
  try { playChime(freq, dur, gain); } catch { /* ignore */ }
}

/* ============================================================
 * 1. NINE MEN'S MORRIS (24 nodes, 3 concentric squares)
 * ============================================================ */
const MORRIS_COORDS = [
  // Outer square 0..7
  [68, 68], [200, 68], [332, 68], [332, 200], [332, 332], [200, 332], [68, 332], [68, 200],
  // Mid square 8..15
  [112, 112], [200, 112], [288, 112], [288, 200], [288, 288], [200, 288], [112, 288], [112, 200],
  // Inner square 16..23
  [156, 156], [200, 156], [244, 156], [244, 200], [244, 244], [200, 244], [156, 244], [156, 200]
];

const MORRIS_EDGES = [
  [0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,0],
  [8,9],[9,10],[10,11],[11,12],[12,13],[13,14],[14,15],[15,8],
  [16,17],[17,18],[18,19],[19,20],[20,21],[21,22],[22,23],[23,16],
  [1,9],[9,17],[3,11],[11,19],[5,13],[13,21],[7,15],[15,23]
];

const MORRIS_MILLS = [
  [0,1,2],[2,3,4],[4,5,6],[6,7,0],
  [8,9,10],[10,11,12],[12,13,14],[14,15,8],
  [16,17,18],[18,19,20],[20,21,22],[22,23,16],
  [1,9,17],[3,11,19],[5,13,21],[7,15,23]
];

const MORRIS_ADJ = (() => {
  const adj = Array.from({ length: 24 }, () => []);
  MORRIS_EDGES.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  return adj;
})();

function morrisInit() {
  return {
    board: Array(24).fill(null), // 'W' (ivory) | 'B' (oak) | null
    turn: 'W',
    placed: { W: 0, B: 0 },
    captured: { W: 0, B: 0 },
    removing: false,
    selected: null,
    lastMove: null,
    winner: null,
    status: 'Ivory to place a stone (9 left).'
  };
}

function morrisFormsMill(board, idx, color) {
  return MORRIS_MILLS.some(m => m.includes(idx) && m.every(i => board[i] === color));
}

function morrisRemovable(board, opp) {
  const all = [];
  for (let i = 0; i < 24; i++) if (board[i] === opp) all.push(i);
  const nonMill = all.filter(i => !morrisFormsMill(board, i, opp));
  return nonMill.length ? nonMill : all;
}

function morrisCount(board, color) {
  return board.filter(c => c === color).length;
}

function morrisHasLegalMove(state, color) {
  if (state.placed[color] < 9) return state.board.some(c => !c);
  const cnt = morrisCount(state.board, color);
  if (cnt <= 2) return false;
  if (cnt === 3) return state.board.some(c => !c);
  for (let i = 0; i < 24; i++) {
    if (state.board[i] === color && MORRIS_ADJ[i].some(n => !state.board[n])) return true;
  }
  return false;
}

function morrisTargetsFor(state, fromIdx) {
  const color = state.turn;
  const cnt = morrisCount(state.board, color);
  if (cnt === 3) {
    const res = [];
    for (let i = 0; i < 24; i++) if (!state.board[i]) res.push(i);
    return res;
  }
  return MORRIS_ADJ[fromIdx].filter(n => !state.board[n]);
}

function morrisAfterAction(state, placedOrMovedIdx) {
  const color = state.turn;
  const opp = color === 'W' ? 'B' : 'W';
  const name = color === 'W' ? 'Ivory' : 'Bog Oak';
  const oppName = opp === 'W' ? 'Ivory' : 'Bog Oak';

  if (morrisFormsMill(state.board, placedOrMovedIdx, color)) {
    state.removing = true;
    state.selected = null;
    state.status = `${name} formed a mill! Remove an ${oppName} stone.`;
    softChime(587.33, 0.35, 0.022);
    return;
  }

  state.turn = opp;
  state.selected = null;
  if (state.placed[opp] >= 9 && (morrisCount(state.board, opp) <= 2 || !morrisHasLegalMove(state, opp))) {
    state.winner = color;
    state.status = `${name} wins the game!`;
    softChime(523.25, 0.65, 0.028);
  } else if (state.placed[opp] < 9) {
    state.status = `${oppName} to place a stone (${9 - state.placed[opp]} left).`;
  } else {
    const fly = morrisCount(state.board, opp) === 3 ? ' (may fly)' : '';
    state.status = `${oppName} to move${fly}.`;
  }
}

/* ============================================================
 * 2. FOX & GEESE (33-node cross board, 1 Fox vs. 13 Geese)
 * ============================================================ */
const FOX_GRID = (() => {
  const nodes = [];
  const keyMap = {};
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const inCross = (r >= 2 && r <= 4) || (c >= 2 && c <= 4);
      if (!inCross) continue;
      const id = nodes.length;
      nodes.push({ id, r, c, x: 74 + c * 42, y: 74 + r * 42 });
      keyMap[`${r},${c}`] = id;
    }
  }
  const adj = nodes.map(() => []);
  const dirs = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
  nodes.forEach(n => {
    dirs.forEach(([dr, dc]) => {
      // Allow diagonals only on even-parity intersections for classic cross lines
      const isDiag = Math.abs(dr) === 1 && Math.abs(dc) === 1;
      if (isDiag && ((n.r + n.c) % 2 !== 0)) return;
      const nid = keyMap[`${n.r + dr},${n.c + dc}`];
      if (nid !== undefined) adj[n.id].push(nid);
    });
  });
  return { nodes, keyMap, adj };
})();

function foxInit() {
  const board = Array(FOX_GRID.nodes.length).fill(null);
  // 13 Geese on top arms (rows 0, 1, 2)
  FOX_GRID.nodes.forEach(n => {
    if (n.r <= 2 && !(n.r === 2 && (n.c === 2 || n.c === 3 || n.c === 4) && false)) {
      if (n.r <= 2) board[n.id] = 'G';
    }
  });
  // Keep standard 13 geese on rows 0..2
  // Wait: row 0 has 3, row 1 has 3, row 2 has 7 -> 13 geese total!
  const foxId = FOX_GRID.keyMap['4,3'];
  board[foxId] = 'F';
  return {
    board,
    turn: 'F', // Fox moves first
    selected: foxId,
    captured: 0,
    mustJump: false,
    lastMove: null,
    winner: null,
    status: 'Fox to move or jump a Goose.'
  };
}

function foxJumpsFrom(board, id) {
  const n = FOX_GRID.nodes[id];
  const jumps = [];
  FOX_GRID.adj[id].forEach(midId => {
    if (board[midId] !== 'G') return;
    const m = FOX_GRID.nodes[midId];
    const lr = m.r + (m.r - n.r);
    const lc = m.c + (m.c - n.c);
    const landId = FOX_GRID.keyMap[`${lr},${lc}`];
    if (landId !== undefined && !board[landId] && FOX_GRID.adj[midId].includes(landId)) {
      jumps.push({ to: landId, cap: midId });
    }
  });
  return jumps;
}

function foxMovesFor(state, id) {
  const piece = state.board[id];
  if (!piece) return [];
  if (piece === 'F') {
    const jumps = foxJumpsFrom(state.board, id);
    if (state.mustJump) return jumps;
    const steps = FOX_GRID.adj[id].filter(t => !state.board[t]).map(t => ({ to: t, cap: null }));
    return jumps.concat(steps);
  }
  // Goose moves along connected lines, never backward (r decreases blocked)
  const n = FOX_GRID.nodes[id];
  return FOX_GRID.adj[id]
    .filter(t => !state.board[t] && FOX_GRID.nodes[t].r >= n.r)
    .map(t => ({ to: t, cap: null }));
}

function foxHasAnyMoves(state, role) {
  for (let i = 0; i < state.board.length; i++) {
    if (state.board[i] === role && foxMovesFor(state, i).length > 0) return true;
  }
  return false;
}

/* ============================================================
 * 3. BRANDUBH — 7×7 HNEFATAFL (King + 4 Defenders vs. 8 Attackers)
 * ============================================================ */
const HNEF_SIZE = 7;
const HNEF_CELL = 38;
const HNEF_ORIGIN = 67;
const HNEF_CORNERS = new Set(['0,0', '0,6', '6,0', '6,6']);
const HNEF_THRONE = '3,3';

function hnefInit() {
  const grid = Array.from({ length: 7 }, () => Array(7).fill(null));
  grid[3][3] = 'K';
  [[2,3],[4,3],[3,2],[3,4]].forEach(([r, c]) => { grid[r][c] = 'D'; });
  [[0,3],[1,3],[5,3],[6,3],[3,0],[3,1],[3,5],[3,6]].forEach(([r, c]) => { grid[r][c] = 'A'; });
  return {
    grid,
    turn: 'A', // Attackers move first
    selected: null,
    captured: { D: 0, A: 0 },
    lastMove: null,
    winner: null,
    status: 'Attackers (Bog Oak) to move first.'
  };
}

function hnefMovesFor(state, r, c) {
  const p = state.grid[r][c];
  if (!p) return [];
  const res = [];
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr, dc]) => {
    let nr = r + dr, nc = c + dc;
    while (nr >= 0 && nr < 7 && nc >= 0 && nc < 7) {
      if (state.grid[nr][nc]) break;
      const key = `${nr},${nc}`;
      if (p !== 'K' && (HNEF_CORNERS.has(key) || key === HNEF_THRONE)) {
        // Non-kings may pass over throne but never land on corners/throne
        if (HNEF_CORNERS.has(key)) break;
        nr += dr; nc += dc; continue;
      }
      res.push([nr, nc]);
      nr += dr; nc += dc;
    }
  });
  return res;
}

function hnefApplyMove(state, fr, fc, tr, tc) {
  const p = state.grid[fr][fc];
  state.grid[fr][fc] = null;
  state.grid[tr][tc] = p;
  state.lastMove = { from: [fr, fc], to: [tr, tc] };

  const isHostileFor = (targetType, r, c) => {
    if (r < 0 || r >= 7 || c < 0 || c >= 7) return false;
    const key = `${r},${c}`;
    if (HNEF_CORNERS.has(key)) return true;
    if (key === HNEF_THRONE && !state.grid[r][c]) return true;
    const cell = state.grid[r][c];
    if (!cell) return false;
    if (targetType === 'A') return cell === 'D' || cell === 'K';
    return cell === 'A';
  };

  // Custodian captures around destination
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr, dc]) => {
    const ar = tr + dr, ac = tc + dc;
    if (ar < 0 || ar >= 7 || ac < 0 || ac >= 7) return;
    const adj = state.grid[ar][ac];
    if (!adj) return;
    if ((p === 'A' && adj === 'D') || ((p === 'D' || p === 'K') && adj === 'A')) {
      const br = ar + dr, bc = ac + dc;
      if (isHostileFor(adj, br, bc)) {
        state.grid[ar][ac] = null;
        state.captured[adj]++;
        softChime(440, 0.25, 0.02);
      }
    } else if (p === 'A' && adj === 'K') {
      // King captured if surrounded on 4 sides (or 3 + throne/edge)
      let hits = 0;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([kr, kc]) => {
        const rr = ar + kr, cc = ac + kc;
        if (rr < 0 || rr >= 7 || cc < 0 || cc >= 7 || isHostileFor('K', rr, cc)) hits++;
      });
      if (hits >= 4) {
        state.grid[ar][ac] = null;
        state.winner = 'A';
        state.status = 'Attackers captured the King!';
        softChime(293.66, 0.6, 0.026);
      }
    }
  });

  if (!state.winner && p === 'K' && HNEF_CORNERS.has(`${tr},${tc}`)) {
    state.winner = 'D';
    state.status = 'The King escaped to sanctuary! Defenders win!';
    softChime(587.33, 0.65, 0.028);
  }

  if (!state.winner) {
    state.turn = state.turn === 'A' ? 'D' : 'A';
    state.status = state.turn === 'A'
      ? 'Attackers (Bog Oak) to move.'
      : 'Defenders & King (Ivory) to move.';
  }
  state.selected = null;
}

/* ============================================================
 * 4. DRAUGHTS (8×8 Checkers with Crowning & Multi-Jump)
 * ============================================================ */
const DR_CELL = 33;
const DR_ORIGIN = 68;

function draughtsInit() {
  const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 !== 1) continue;
      if (r <= 2) grid[r][c] = 'b';
      else if (r >= 5) grid[r][c] = 'w';
    }
  }
  return {
    grid,
    turn: 'w', // 'w' (ivory) moves up first
    selected: null,
    mustJumpFrom: null,
    captured: { w: 0, b: 0 },
    lastMove: null,
    winner: null,
    status: 'Ivory to move diagonally.'
  };
}

function draughtsMovesFor(grid, r, c, onlyJumps = false) {
  const p = grid[r][c];
  if (!p) return [];
  const isWhite = p === 'w' || p === 'W';
  const isKing = p === 'W' || p === 'B';
  const dirs = isKing
    ? [[-1,-1],[-1,1],[1,-1],[1,1]]
    : isWhite ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]];

  const jumps = [];
  const steps = [];
  dirs.forEach(([dr, dc]) => {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) return;
    const mid = grid[nr][nc];
    if (!mid) {
      if (!onlyJumps) steps.push({ to: [nr, nc], cap: null });
    } else {
      const midIsWhite = mid === 'w' || mid === 'W';
      if (midIsWhite !== isWhite) {
        const jr = nr + dr, jc = nc + dc;
        if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !grid[jr][jc]) {
          jumps.push({ to: [jr, jc], cap: [nr, nc] });
        }
      }
    }
  });
  return jumps.length ? jumps : (onlyJumps ? [] : steps);
}

function draughtsAllMoves(state, side) {
  const isWhite = side === 'w';
  const jumps = [];
  const steps = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.grid[r][c];
      if (!p || ((p === 'w' || p === 'W') !== isWhite)) continue;
      if (state.mustJumpFrom && (state.mustJumpFrom[0] !== r || state.mustJumpFrom[1] !== c)) continue;
      const ms = draughtsMovesFor(state.grid, r, c, Boolean(state.mustJumpFrom));
      ms.forEach(m => {
        if (m.cap) jumps.push({ from: [r, c], ...m });
        else steps.push({ from: [r, c], ...m });
      });
    }
  }
  return jumps.length ? jumps : steps;
}

/* ============================================================
 * 5. ACHI (3×3 Celtic Mill with diagonals)
 * ============================================================ */
const ACHI_COORDS = [
  [92, 92], [200, 92], [308, 92],
  [92, 200], [200, 200], [308, 200],
  [92, 308], [200, 308], [308, 308]
];
const ACHI_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];
const ACHI_ADJ = [
  [1,3,4], [0,2,4], [1,4,5],
  [0,4,6], [0,1,2,3,5,6,7,8], [2,4,8],
  [3,4,7], [4,6,8], [4,5,7]
];

function achiInit() {
  return {
    board: Array(9).fill(null),
    turn: 'W',
    placed: { W: 0, B: 0 },
    selected: null,
    lastMove: null,
    winner: null,
    status: 'Ivory to place a stone (3 left).'
  };
}

function achiCheckWin(board, color) {
  return ACHI_LINES.some(line => line.every(i => board[i] === color));
}

/* ============================================================
 * 6. SHARED SVG BOARD + PIECE RENDERER (CLASSIC & ILLUMINATED)
 * ============================================================ */
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
  return el;
}

function renderClassicPiece(g, cx, cy, r, kind) {
  const isLight = kind === 'ivory' || kind === 'kingIvory' || kind === 'kingHnef';
  const isFox = kind === 'fox';
  const isKing = kind === 'kingIvory' || kind === 'kingOak' || kind === 'kingHnef';

  // Soft shadow disc
  g.appendChild(svgEl('circle', { cx, cy: cy + 2, r, fill: 'rgba(0,0,0,0.45)' }));

  // Outer stone rim
  const fill = isFox ? '#b8682c' : (isLight ? '#efe0be' : '#3a291f');
  const stroke = isFox ? '#f7c986' : (isLight ? '#9c7d48' : '#b78d4a');
  g.appendChild(svgEl('circle', { cx, cy, r, fill, stroke, 'stroke-width': 2 }));
  g.appendChild(svgEl('circle', { cx, cy, r: r * 0.72, fill: 'none', stroke: isLight ? 'rgba(92,66,30,0.45)' : 'rgba(224,182,102,0.45)', 'stroke-width': 1.2 }));

  if (isFox) {
    // Minimal geometric fox emblem
    g.appendChild(svgEl('polygon', {
      points: `${cx - r * 0.45},${cy - r * 0.35} ${cx - r * 0.12},${cy - r * 0.05} ${cx - r * 0.35},${cy + r * 0.15}`,
      fill: '#2b160a'
    }));
    g.appendChild(svgEl('polygon', {
      points: `${cx + r * 0.45},${cy - r * 0.35} ${cx + r * 0.12},${cy - r * 0.05} ${cx + r * 0.35},${cy + r * 0.15}`,
      fill: '#2b160a'
    }));
    g.appendChild(svgEl('polygon', {
      points: `${cx - r * 0.32},${cy - r * 0.02} ${cx + r * 0.32},${cy - r * 0.02} ${cx},${cy + r * 0.42}`,
      fill: '#fff0d4'
    }));
  } else if (isKing) {
    // Crown glyph
    const cw = r * 0.56;
    const ch = r * 0.42;
    g.appendChild(svgEl('path', {
      d: `M ${cx - cw} ${cy + ch * 0.65} L ${cx - cw} ${cy - ch * 0.55} L ${cx - cw * 0.35} ${cy} L ${cx} ${cy - ch * 0.85} L ${cx + cw * 0.35} ${cy} L ${cx + cw} ${cy - ch * 0.55} L ${cx + cw} ${cy + ch * 0.65} Z`,
      fill: kind === 'kingHnef' ? '#c9942a' : (isLight ? '#8c6522' : '#f0c667'),
      stroke: isLight ? '#4f3812' : '#3a250a',
      'stroke-width': 0.9
    }));
  } else if (isLight) {
    // Inner rosette dot
    g.appendChild(svgEl('circle', { cx, cy, r: r * 0.24, fill: '#8f6b32' }));
  } else {
    // Triskele dot triad
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      g.appendChild(svgEl('circle', {
        cx: cx + Math.cos(a) * r * 0.34,
        cy: cy + Math.sin(a) * r * 0.34,
        r: Math.max(1.8, r * 0.14),
        fill: '#d9b36b'
      }));
    }
  }
}

function renderPiece(parent, cx, cy, r, kind, illuminated, isSelected) {
  const g = svgEl('g', { class: `gt-piece${isSelected ? ' is-selected' : ''}` });
  if (isSelected) {
    g.appendChild(svgEl('circle', {
      cx, cy, r: r + 4.5,
      fill: 'rgba(244, 204, 108, 0.22)',
      stroke: '#f7d682',
      'stroke-width': 2.6
    }));
  }

  if (illuminated) {
    const href = ILLUM_ASSETS[kind] || ILLUM_ASSETS.ivory;
    const size = r * 2.12;
    g.appendChild(svgEl('image', {
      href,
      x: cx - size / 2,
      y: cy - size / 2,
      width: size,
      height: size,
      filter: 'url(#gtPieceShadow)',
      preserveAspectRatio: 'xMidYMid meet'
    }));
  } else {
    renderClassicPiece(g, cx, cy, r, kind);
  }
  parent.appendChild(g);
}

/* ============================================================
 * 7. MAIN CONTROLLER: initGamesTable()
 * ============================================================ */
export function initGamesTable() {
  const mount = document.getElementById('hearthGamesTable');
  if (!mount) return;

  let activeGame = 'morris';
  let vsAI = true;
  let aiTimer = null;
  let gtIdleTimer = null;
  let gtFullscreen = false;
  let slideAnim = null;
  let slideRaf = null;
  const GT_IDLE_MS = 15000;
  let stats = loadStats();

  const playerSide = {
    morris: SIDE_OPTIONS.morris.defaultSide,
    fox: SIDE_OPTIONS.fox.defaultSide,
    hnefatafl: SIDE_OPTIONS.hnefatafl.defaultSide,
    draughts: SIDE_OPTIONS.draughts.defaultSide,
    achi: SIDE_OPTIONS.achi.defaultSide
  };

  const states = {
    morris: morrisInit(),
    fox: foxInit(),
    hnefatafl: hnefInit(),
    draughts: draughtsInit(),
    achi: achiInit()
  };

  const histories = {
    morris: [],
    fox: [],
    hnefatafl: [],
    draughts: [],
    achi: []
  };

  mount.innerHTML = `
    <div class="gt-card">
      <div class="gt-head">
        <div>
          <h3 class="font-title gt-title">Games Table</h3>
          <p class="gt-sub" id="gtMetaLine"></p>
        </div>
        <div class="gt-win-badge" id="gtStatsBadge" title="Games won at this table">Wins: ${stats.wins}</div>
      </div>

      <div class="gt-pills" role="tablist" aria-label="Select board game">
        ${GAME_META.map(g => `<button type="button" class="pill-btn gt-game-btn${g.id === activeGame ? ' active' : ''}" data-gt-game="${g.id}">${g.short}</button>`).join('')}
      </div>

      <div class="gt-toolbar">
        <div class="gt-mode-wrap">
          <button type="button" id="gtAiToggle" class="pill-btn active" title="Toggle Abbey AI opponent">vs. Abbey AI</button>
          <button type="button" id="gtUndoBtn" class="pill-btn" title="Undo last move">Undo</button>
          <button type="button" id="gtResetBtn" class="pill-btn" title="Start a new game">New Game</button>
          <button type="button" id="gtFullscreenBtn" class="pill-btn" title="Open board in Full Screen">⛶ Full Screen</button>
        </div>
        <button type="button" id="gtRulesBtn" class="pill-btn" aria-expanded="false">Rules</button>
      </div>

      <div id="gtSideBar" class="gt-side-bar" aria-label="Choose your side"></div>

      <div id="gtRulesBox" class="gt-rules hidden"></div>

      <div id="gtStatus" class="gt-status" role="status" aria-live="polite"></div>

      <div id="gtWorkspace" class="abbey-workspace gt-workspace">
        <div id="gtFsHeader" class="abbey-fs-header" aria-label="Games full-screen header">
          <div class="abbey-fs-title-wrap">
            <span id="gtFsTitle" class="font-title abbey-fs-title">NINE MEN'S MORRIS</span>
            <span id="gtFsSideBadge" class="badge abbey-fs-badge">Ivory · 1st</span>
            <span id="gtFsTurnBadge" class="badge abbey-fs-badge">Your Turn</span>
          </div>
          <button id="gtFsExitBtn" type="button" class="calm-btn abbey-fs-exit" aria-label="Exit Full Screen">✕ Exit Full Screen</button>
        </div>
        <div class="abbey-fs-stage">
          <div class="gt-board-stage" id="gtBoardStage">
            <svg id="gtBoardSvg" viewBox="0 0 400 400" class="gt-board-svg" role="application" aria-label="Abbey Games Table board"></svg>
          </div>
        </div>
        <div id="gtFsDock" class="abbey-fs-dock gt-fs-dock" aria-label="Games full-screen controls">
          <div id="gtFsSideBar" class="gt-fs-dock-group"></div>
          <div class="gt-fs-dock-group">
            <button type="button" id="gtFsUndoBtn" class="pill-btn">Undo</button>
            <button type="button" id="gtFsResetBtn" class="pill-btn">New Game</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const svg = mount.querySelector('#gtBoardSvg');
  const workspace = mount.querySelector('#gtWorkspace');
  const statusEl = mount.querySelector('#gtStatus');
  const metaLineEl = mount.querySelector('#gtMetaLine');
  const statsBadge = mount.querySelector('#gtStatsBadge');
  const rulesBtn = mount.querySelector('#gtRulesBtn');
  const rulesBox = mount.querySelector('#gtRulesBox');
  const aiToggle = mount.querySelector('#gtAiToggle');
  const undoBtn = mount.querySelector('#gtUndoBtn');
  const resetBtn = mount.querySelector('#gtResetBtn');
  const fsBtn = mount.querySelector('#gtFullscreenBtn');
  const fsExitBtn = mount.querySelector('#gtFsExitBtn');
  const fsTitleEl = mount.querySelector('#gtFsTitle');
  const fsSideBadge = mount.querySelector('#gtFsSideBadge');
  const fsTurnBadge = mount.querySelector('#gtFsTurnBadge');
  const fsUndoBtn = mount.querySelector('#gtFsUndoBtn');
  const fsResetBtn = mount.querySelector('#gtFsResetBtn');
  const sideBar = mount.querySelector('#gtSideBar');
  const fsSideBar = mount.querySelector('#gtFsSideBar');

  function prefersReducedMotion() {
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch { return false; }
  }

  function pushHistory(gameId) {
    histories[gameId].push(deepClone(states[gameId]));
    if (histories[gameId].length > 60) histories[gameId].shift();
  }

  function getMeta() {
    return GAME_META.find(g => g.id === activeGame) || GAME_META[0];
  }

  function getWinnerLabel(gameId, winner) {
    if (gameId === 'fox') return winner === 'F' ? 'Fox' : 'Geese';
    if (gameId === 'hnefatafl') return winner === 'D' ? 'Defenders' : 'Attackers';
    if (gameId === 'draughts') return winner === 'w' ? 'Ivory' : 'Bog Oak';
    return winner === 'W' ? 'Ivory' : 'Bog Oak';
  }

  function recordWinIfNeeded(gameId, winner) {
    if (!winner) return;
    const meta = GAME_META.find(g => g.id === gameId) || getMeta();
    const humanWon = !vsAI || winner === playerSide[gameId];
    stats.played++;
    if (humanWon) {
      stats.wins++;
      stats.byGame[gameId] = (stats.byGame[gameId] || 0) + 1;
    }
    saveStats(stats);
    statsBadge.textContent = `Wins: ${stats.wins}`;

    if (!vsAI) {
      showToast(`✦ ${getWinnerLabel(gameId, winner)} wins ${meta.label}!`, false, 3000);
    } else if (humanWon) {
      let msg = `✦ Victory in ${meta.label}!`;
      if (gameId === 'hnefatafl' && winner === 'D') msg = '✦ The King escaped! Defenders win!';
      else if (gameId === 'hnefatafl' && winner === 'A') msg = '✦ The King is captured! Attackers win!';
      else if (gameId === 'fox' && winner === 'F') msg = '✦ The Fox triumphs!';
      else if (gameId === 'fox' && winner === 'G') msg = '✦ The Geese trapped the Fox!';
      showToast(msg, false, 3000);
    } else {
      showToast('Better luck next time!', false, 2800);
    }
  }

  function clearGtIdleHint() {
    if (gtIdleTimer) { clearTimeout(gtIdleTimer); gtIdleTimer = null; }
    svg.querySelectorAll('.gt-idle-hint').forEach(el => el.remove());
  }

  function drawIdleRing(cx, cy, r, isTarget = false) {
    svg.appendChild(svgEl('circle', {
      cx, cy, r,
      fill: isTarget ? 'rgba(247, 214, 130, 0.24)' : 'none',
      stroke: isTarget ? '#ffe89c' : '#f7d682',
      'stroke-width': isTarget ? 2.4 : 2.8,
      'stroke-dasharray': isTarget ? 'none' : '5 3',
      class: 'gt-idle-hint'
    }));
  }

  function showGtIdleHint() {
    const hearthTab = document.getElementById('tab-hearth');
    if (!gtFullscreen && hearthTab && !hearthTab.classList.contains('active')) return;
    const s = states[activeGame];
    if (!s || s.winner || isAITurn()) return;
    clearGtIdleHint();

    if (activeGame === 'morris') {
      if (s.removing) {
        const opp = s.turn === 'W' ? 'B' : 'W';
        morrisRemovable(s.board, opp).forEach(i => {
          const [x, y] = MORRIS_COORDS[i];
          drawIdleRing(x, y, 21, true);
        });
      } else if (s.placed[s.turn] < 9) {
        MORRIS_COORDS.forEach(([x, y], i) => {
          if (!s.board[i]) drawIdleRing(x, y, 13, true);
        });
      } else if (s.selected !== null) {
        morrisTargetsFor(s, s.selected).forEach(i => {
          const [x, y] = MORRIS_COORDS[i];
          drawIdleRing(x, y, 14, true);
        });
      } else {
        MORRIS_COORDS.forEach(([x, y], i) => {
          if (s.board[i] === s.turn && morrisTargetsFor(s, i).length > 0) drawIdleRing(x, y, 20, false);
        });
      }
    } else if (activeGame === 'fox') {
      if (s.selected !== null) {
        foxMovesFor(s, s.selected).forEach(m => {
          const n = FOX_GRID.nodes[m.to];
          drawIdleRing(n.x, n.y, 14, true);
        });
      } else {
        FOX_GRID.nodes.forEach(n => {
          if (s.board[n.id] === s.turn && foxMovesFor(s, n.id).length > 0) drawIdleRing(n.x, n.y, 20, false);
        });
      }
    } else if (activeGame === 'hnefatafl') {
      if (s.selected) {
        hnefMovesFor(s, s.selected[0], s.selected[1]).forEach(([r, c]) => {
          drawIdleRing(HNEF_ORIGIN + c * HNEF_CELL + HNEF_CELL / 2, HNEF_ORIGIN + r * HNEF_CELL + HNEF_CELL / 2, 11, true);
        });
      } else {
        for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
          const p = s.grid[r][c];
          const mine = (s.turn === 'A' && p === 'A') || (s.turn === 'D' && (p === 'D' || p === 'K'));
          if (mine && hnefMovesFor(s, r, c).length > 0) {
            drawIdleRing(HNEF_ORIGIN + c * HNEF_CELL + HNEF_CELL / 2, HNEF_ORIGIN + r * HNEF_CELL + HNEF_CELL / 2, 18.5, false);
          }
        }
      }
    } else if (activeGame === 'draughts') {
      if (s.selected) {
        draughtsMovesFor(s.grid, s.selected[0], s.selected[1], Boolean(s.mustJumpFrom)).forEach(m => {
          drawIdleRing(DR_ORIGIN + m.to[1] * DR_CELL + DR_CELL / 2, DR_ORIGIN + m.to[0] * DR_CELL + DR_CELL / 2, 10.5, true);
        });
      } else {
        const seen = new Set();
        draughtsAllMoves(s, s.turn).forEach(m => {
          const key = `${m.from[0]},${m.from[1]}`;
          if (seen.has(key)) return;
          seen.add(key);
          drawIdleRing(DR_ORIGIN + m.from[1] * DR_CELL + DR_CELL / 2, DR_ORIGIN + m.from[0] * DR_CELL + DR_CELL / 2, 16.5, false);
        });
      }
    } else if (activeGame === 'achi') {
      if (s.placed[s.turn] < 3) {
        ACHI_COORDS.forEach(([x, y], i) => {
          if (!s.board[i]) drawIdleRing(x, y, 18, true);
        });
      } else if (s.selected !== null) {
        ACHI_ADJ[s.selected].filter(n => !s.board[n]).forEach(i => {
          const [x, y] = ACHI_COORDS[i];
          drawIdleRing(x, y, 19, true);
        });
      } else {
        ACHI_COORDS.forEach(([x, y], i) => {
          if (s.board[i] === s.turn && ACHI_ADJ[i].some(n => !s.board[n])) drawIdleRing(x, y, 25, false);
        });
      }
    }
  }

  function scheduleGtIdleHint() {
    clearGtIdleHint();
    const s = states[activeGame];
    if (!s || s.winner || isAITurn()) return;
    gtIdleTimer = setTimeout(showGtIdleHint, GT_IDLE_MS);
  }

  function startSlide(fromX, fromY, toX, toY, kind, r) {
    if (slideRaf) { cancelAnimationFrame(slideRaf); slideRaf = null; }
    if (prefersReducedMotion()) { slideAnim = null; return; }
    slideAnim = { fromX, fromY, toX, toY, kind, r, startAt: performance.now(), dur: 205 };
  }

  function renderSlideGhostIfActive(illum) {
    if (!slideAnim) return;
    const anim = slideAnim;
    const ghostWrap = svgEl('g', { class: 'gt-slide-ghost' });
    renderPiece(ghostWrap, anim.fromX, anim.fromY, anim.r, anim.kind, illum, false);
    svg.appendChild(ghostWrap);
    const step = (now) => {
      if (slideAnim !== anim) return;
      const t = Math.min(1, (now - anim.startAt) / anim.dur);
      const ease = 1 - Math.pow(1 - t, 3);
      const dx = (anim.toX - anim.fromX) * ease;
      const dy = (anim.toY - anim.fromY) * ease;
      ghostWrap.setAttribute('transform', `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`);
      if (t < 1) {
        slideRaf = requestAnimationFrame(step);
      } else {
        slideAnim = null;
        slideRaf = null;
        renderBoard();
      }
    };
    slideRaf = requestAnimationFrame(step);
  }

  function renderSideSelectors() {
    const cfg = SIDE_OPTIONS[activeGame];
    if (!cfg) return;
    const cur = playerSide[activeGame];
    const renderInto = (el) => {
      if (!el) return;
      el.innerHTML = `<span class="gt-side-label">Play as</span>` + cfg.options.map(opt =>
        `<button type="button" class="pill-btn gt-side-btn${cur === opt.id ? ' active' : ''}" data-gt-side="${opt.id}" ${vsAI ? '' : 'title="Switch back to vs. Abbey AI to pick side"'}>${opt.label}</button>`
      ).join('');
      el.querySelectorAll('[data-gt-side]').forEach(btn => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-gt-side');
          if (playerSide[activeGame] === next) return;
          playerSide[activeGame] = next;
          resetActiveGame(true);
        });
      });
    };
    renderInto(sideBar);
    renderInto(fsSideBar);
  }

  function resetActiveGame(scheduleAI = true) {
    clearTimeout(aiTimer);
    if (slideRaf) { cancelAnimationFrame(slideRaf); slideRaf = null; }
    slideAnim = null;
    histories[activeGame] = [];
    if (activeGame === 'morris') states.morris = morrisInit();
    else if (activeGame === 'fox') states.fox = foxInit();
    else if (activeGame === 'hnefatafl') states.hnefatafl = hnefInit();
    else if (activeGame === 'draughts') states.draughts = draughtsInit();
    else if (activeGame === 'achi') states.achi = achiInit();
    renderSideSelectors();
    renderBoard();
    if (scheduleAI) maybeScheduleAI(500);
  }

  function setGtFullscreen(next) {
    gtFullscreen = Boolean(next);
    workspace.classList.toggle('is-fullscreen', gtFullscreen);
    document.body.classList.toggle('abbey-fs-locked', gtFullscreen || Boolean(document.querySelector('.abbey-workspace.is-fullscreen')));
    if (gtFullscreen) renderBoard();
  }

  function addBoardBackdrop(illuminated, boardType) {
    const defs = svgEl('defs');
    const flt = svgEl('filter', { id: 'gtPieceShadow', x: '-20%', y: '-20%', width: '140%', height: '140%' });
    flt.appendChild(svgEl('feDropShadow', { dx: '0', dy: '2.5', stdDeviation: '2.4', 'flood-color': '#000', 'flood-opacity': '0.68' }));
    defs.appendChild(flt);
    svg.appendChild(defs);

    if (illuminated) {
      const href = boardType === 'slate' ? ILLUM_ASSETS.boardSlate : ILLUM_ASSETS.boardOak;
      svg.appendChild(svgEl('image', {
        href, x: 0, y: 0, width: 400, height: 400, preserveAspectRatio: 'xMidYMid slice'
      }));
      svg.appendChild(svgEl('rect', {
        x: 52, y: 52, width: 296, height: 296, rx: 4,
        fill: boardType === 'slate' ? 'rgba(12, 16, 22, 0.22)' : 'rgba(18, 10, 4, 0.22)'
      }));
    } else {
      const bg = boardType === 'slate' ? '#1c2430' : '#2a1f16';
      const frame = boardType === 'slate' ? '#8ea0b5' : '#c9a04a';
      svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 400, height: 400, rx: 14, fill: bg }));
      svg.appendChild(svgEl('rect', { x: 16, y: 16, width: 368, height: 368, rx: 10, fill: 'none', stroke: frame, 'stroke-width': 2.4, opacity: 0.72 }));
      svg.appendChild(svgEl('rect', { x: 26, y: 26, width: 348, height: 348, rx: 6, fill: 'none', stroke: frame, 'stroke-width': 1, opacity: 0.36 }));
    }
  }

  function addLegalDot(cx, cy, r = 9, isCapture = false) {
    svg.appendChild(svgEl('circle', {
      cx, cy, r,
      fill: isCapture ? 'rgba(214, 72, 58, 0.42)' : 'rgba(247, 214, 130, 0.35)',
      stroke: isCapture ? '#ff9d8d' : '#f7d682',
      'stroke-width': 2,
      class: 'gt-legal-dot'
    }));
  }

  function addHitCircle(cx, cy, r, onClick) {
    const c = svgEl('circle', { cx, cy, r, fill: 'transparent', class: 'gt-hit' });
    c.addEventListener('click', onClick);
    svg.appendChild(c);
  }

  function shouldHideSlideDest(x, y) {
    return slideAnim && Math.abs(slideAnim.toX - x) < 1 && Math.abs(slideAnim.toY - y) < 1;
  }

  function renderMorris(illum) {
    const s = states.morris;
    const lineColor = illum ? 'rgba(245, 222, 170, 0.78)' : '#d9b56c';
    const lineShadow = illum ? 'rgba(0,0,0,0.65)' : 'none';

    MORRIS_EDGES.forEach(([a, b]) => {
      const [x1, y1] = MORRIS_COORDS[a];
      const [x2, y2] = MORRIS_COORDS[b];
      if (illum) {
        svg.appendChild(svgEl('line', { x1, y1, x2, y2, stroke: lineShadow, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      }
      svg.appendChild(svgEl('line', { x1, y1, x2, y2, stroke: lineColor, 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
    });

    const removable = s.removing ? new Set(morrisRemovable(s.board, s.turn === 'W' ? 'B' : 'W')) : new Set();
    const legalMoves = (!s.removing && s.selected !== null && s.placed[s.turn] >= 9)
      ? new Set(morrisTargetsFor(s, s.selected))
      : new Set();

    MORRIS_COORDS.forEach(([x, y], i) => {
      svg.appendChild(svgEl('circle', { cx: x, cy: y, r: 5.5, fill: illum ? '#23160c' : '#141118', stroke: lineColor, 'stroke-width': 1.8 }));
      if (legalMoves.has(i)) addLegalDot(x, y, 11, false);
      if (s.board[i] && !shouldHideSlideDest(x, y)) {
        const kind = s.board[i] === 'W' ? 'ivory' : 'oak';
        renderPiece(svg, x, y, 15.5, kind, illum, s.selected === i);
        if (removable.has(i)) addLegalDot(x, y, 19, true);
      }
      addHitCircle(x, y, 22, () => { if (!isAITurn()) handleMorrisClick(i); });
    });
  }

  function renderFox(illum) {
    const s = states.fox;
    const lineColor = illum ? 'rgba(245, 222, 170, 0.8)' : '#d9b56c';

    FOX_GRID.nodes.forEach(n => {
      FOX_GRID.adj[n.id].forEach(nid => {
        if (nid < n.id) return;
        const m = FOX_GRID.nodes[nid];
        if (illum) {
          svg.appendChild(svgEl('line', { x1: n.x, y1: n.y, x2: m.x, y2: m.y, stroke: 'rgba(0,0,0,0.65)', 'stroke-width': 4.8 }));
        }
        svg.appendChild(svgEl('line', { x1: n.x, y1: n.y, x2: m.x, y2: m.y, stroke: lineColor, 'stroke-width': 2.2 }));
      });
    });

    const legal = (s.selected !== null && !s.winner) ? foxMovesFor(s, s.selected) : [];
    const legalMap = new Map(legal.map(m => [m.to, m.cap !== null]));

    FOX_GRID.nodes.forEach(n => {
      svg.appendChild(svgEl('circle', { cx: n.x, cy: n.y, r: 4.5, fill: illum ? '#23160c' : '#141118', stroke: lineColor, 'stroke-width': 1.6 }));
      if (legalMap.has(n.id)) addLegalDot(n.x, n.y, 11, legalMap.get(n.id));
      if (s.board[n.id] && !shouldHideSlideDest(n.x, n.y)) {
        const kind = s.board[n.id] === 'F' ? 'fox' : 'ivory';
        renderPiece(svg, n.x, n.y, 16, kind, illum, s.selected === n.id);
      }
      addHitCircle(n.x, n.y, 20, () => { if (!isAITurn()) handleFoxClick(n.id); });
    });
  }

  function renderHnefatafl(illum) {
    const s = states.hnefatafl;
    const stroke = illum ? 'rgba(235, 224, 198, 0.45)' : 'rgba(182, 198, 218, 0.42)';
    const legal = (s.selected && !s.winner) ? hnefMovesFor(s, s.selected[0], s.selected[1]) : [];
    const legalSet = new Set(legal.map(([r, c]) => `${r},${c}`));

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const x = HNEF_ORIGIN + c * HNEF_CELL;
        const y = HNEF_ORIGIN + r * HNEF_CELL;
        const key = `${r},${c}`;
        const isCorner = HNEF_CORNERS.has(key);
        const isThrone = key === HNEF_THRONE;
        let fill = 'transparent';
        if (isCorner || isThrone) {
          fill = illum ? 'rgba(224, 178, 86, 0.24)' : 'rgba(201, 160, 74, 0.22)';
        } else if ((r + c) % 2 === 1) {
          fill = illum ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.04)';
        }
        const rect = svgEl('rect', { x, y, width: HNEF_CELL, height: HNEF_CELL, fill, stroke, 'stroke-width': 1.2 });
        rect.addEventListener('click', () => { if (!isAITurn()) handleHnefClick(r, c); });
        svg.appendChild(rect);

        if (isCorner || isThrone) {
          svg.appendChild(svgEl('path', {
            d: `M ${x + 7} ${y + 7} L ${x + HNEF_CELL - 7} ${y + HNEF_CELL - 7} M ${x + HNEF_CELL - 7} ${y + 7} L ${x + 7} ${y + HNEF_CELL - 7}`,
            stroke: illum ? 'rgba(247, 214, 130, 0.55)' : 'rgba(224, 182, 86, 0.5)',
            'stroke-width': 1.3,
            'pointer-events': 'none'
          }));
        }

        const cx = x + HNEF_CELL / 2;
        const cy = y + HNEF_CELL / 2;
        if (legalSet.has(key)) addLegalDot(cx, cy, 8, false);

        const p = s.grid[r][c];
        if (p && !shouldHideSlideDest(cx, cy)) {
          const kind = p === 'K' ? 'kingHnef' : (p === 'D' ? 'ivory' : 'oak');
          const sel = s.selected && s.selected[0] === r && s.selected[1] === c;
          renderPiece(svg, cx, cy, 15.5, kind, illum, sel);
        }
        addHitCircle(cx, cy, HNEF_CELL / 2, () => { if (!isAITurn()) handleHnefClick(r, c); });
      }
    }
  }

  function renderDraughts(illum) {
    const s = states.draughts;
    const legal = (s.selected && !s.winner) ? draughtsMovesFor(s.grid, s.selected[0], s.selected[1], Boolean(s.mustJumpFrom)) : [];
    const legalMap = new Map(legal.map(m => [`${m.to[0]},${m.to[1]}`, m.cap !== null]));

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const x = DR_ORIGIN + c * DR_CELL;
        const y = DR_ORIGIN + r * DR_CELL;
        const dark = (r + c) % 2 === 1;
        const fill = dark
          ? (illum ? 'rgba(18, 10, 4, 0.42)' : '#211811')
          : (illum ? 'rgba(245, 224, 178, 0.14)' : '#4c3b2c');
        svg.appendChild(svgEl('rect', { x, y, width: DR_CELL, height: DR_CELL, fill, stroke: 'rgba(224, 182, 102, 0.28)', 'stroke-width': 0.8 }));

        const cx = x + DR_CELL / 2;
        const cy = y + DR_CELL / 2;
        const key = `${r},${c}`;
        if (legalMap.has(key)) addLegalDot(cx, cy, 8, legalMap.get(key));
        const p = s.grid[r][c];
        if (p && !shouldHideSlideDest(cx, cy)) {
          const kind = p === 'W' ? 'kingIvory' : (p === 'w' ? 'ivory' : (p === 'B' ? 'kingOak' : 'oak'));
          const sel = s.selected && s.selected[0] === r && s.selected[1] === c;
          renderPiece(svg, cx, cy, 13.5, kind, illum, sel);
        }
        addHitCircle(cx, cy, DR_CELL / 2, () => { if (!isAITurn()) handleDraughtsClick(r, c); });
      }
    }
  }

  function renderAchi(illum) {
    const s = states.achi;
    const lineColor = illum ? 'rgba(245, 222, 170, 0.78)' : '#a9bdd4';

    ACHI_ADJ.forEach((list, a) => {
      list.forEach(b => {
        if (b < a) return;
        const [x1, y1] = ACHI_COORDS[a];
        const [x2, y2] = ACHI_COORDS[b];
        if (illum) {
          svg.appendChild(svgEl('line', { x1, y1, x2, y2, stroke: 'rgba(0,0,0,0.6)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
        }
        svg.appendChild(svgEl('line', { x1, y1, x2, y2, stroke: lineColor, 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
      });
    });

    const legal = (s.selected !== null && s.placed[s.turn] >= 3 && !s.winner)
      ? new Set(ACHI_ADJ[s.selected].filter(n => !s.board[n]))
      : new Set();

    ACHI_COORDS.forEach(([x, y], i) => {
      svg.appendChild(svgEl('circle', { cx: x, cy: y, r: 8, fill: illum ? '#1f2329' : '#141a24', stroke: lineColor, 'stroke-width': 2.2 }));
      if (legal.has(i)) addLegalDot(x, y, 16, false);
      if (s.board[i] && !shouldHideSlideDest(x, y)) {
        renderPiece(svg, x, y, 22, s.board[i] === 'W' ? 'ivory' : 'oak', illum, s.selected === i);
      }
      addHitCircle(x, y, 30, () => { if (!isAITurn()) handleAchiClick(i); });
    });
  }

  function renderBoard() {
    const meta = getMeta();
    const illum = isIlluminated();
    const s = states[activeGame];
    metaLineEl.textContent = `${meta.pieces} · ${illum ? 'Illuminated Board' : 'Classic SVG'}`;
    rulesBox.textContent = meta.rules;
    statusEl.textContent = s.status;
    undoBtn.disabled = histories[activeGame].length === 0;
    if (fsUndoBtn) fsUndoBtn.disabled = undoBtn.disabled;
    if (fsTitleEl) fsTitleEl.textContent = meta.label.toUpperCase();
    if (fsSideBadge) {
      const sideOpt = SIDE_OPTIONS[activeGame].options.find(o => o.id === playerSide[activeGame]);
      fsSideBadge.textContent = vsAI && sideOpt ? sideOpt.badge : '2 Players';
    }
    if (fsTurnBadge) {
      if (s.winner) fsTurnBadge.textContent = `${getWinnerLabel(activeGame, s.winner)} Wins`;
      else if (vsAI) fsTurnBadge.textContent = isAITurn() ? 'Abbey AI…' : 'Your Turn';
      else fsTurnBadge.textContent = `${getWinnerLabel(activeGame, s.turn)}'s Turn`;
    }

    svg.innerHTML = '';
    addBoardBackdrop(illum, meta.board);
    if (activeGame === 'morris') renderMorris(illum);
    else if (activeGame === 'fox') renderFox(illum);
    else if (activeGame === 'hnefatafl') renderHnefatafl(illum);
    else if (activeGame === 'draughts') renderDraughts(illum);
    else if (activeGame === 'achi') renderAchi(illum);

    renderSlideGhostIfActive(illum);
    scheduleGtIdleHint();
  }

  /* ---------------- INTERACTION HANDLERS ---------------- */
  function handleMorrisClick(i) {
    const s = states.morris;
    if (s.winner) return;
    if (s.removing) {
      const opp = s.turn === 'W' ? 'B' : 'W';
      const valid = morrisRemovable(s.board, opp);
      if (!valid.includes(i)) return;
      pushHistory('morris');
      s.board[i] = null;
      s.captured[opp]++;
      s.removing = false;
      s.turn = opp;
      playWoodCapture();
      const oppName = opp === 'W' ? 'Ivory' : 'Bog Oak';
      const winName = opp === 'W' ? 'Bog Oak' : 'Ivory';
      if (s.placed[opp] >= 9 && (morrisCount(s.board, opp) <= 2 || !morrisHasLegalMove(s, opp))) {
        s.winner = opp === 'W' ? 'B' : 'W';
        s.status = `${winName} wins!`;
        recordWinIfNeeded('morris', s.winner);
        softChime(523.25, 0.65, 0.028);
      } else {
        s.status = s.placed[opp] < 9 ? `${oppName} to place a stone (${9 - s.placed[opp]} left).` : `${oppName} to move.`;
        softChime(392, 0.25, 0.02);
      }
      renderBoard();
      maybeScheduleAI();
      return;
    }

    if (s.placed[s.turn] < 9) {
      if (s.board[i]) return;
      pushHistory('morris');
      s.board[i] = s.turn;
      s.placed[s.turn]++;
      playWoodPlace();
      softChime(s.turn === 'W' ? 523.25 : 440, 0.2, 0.016);
      morrisAfterAction(s, i);
      if (s.winner) recordWinIfNeeded('morris', s.winner);
      renderBoard();
      maybeScheduleAI();
      return;
    }

    if (s.board[i] === s.turn) {
      s.selected = s.selected === i ? null : i;
      renderBoard();
      return;
    }

    if (s.selected !== null && !s.board[i]) {
      const targets = morrisTargetsFor(s, s.selected);
      if (!targets.includes(i)) return;
      const from = s.selected;
      pushHistory('morris');
      const [fx, fy] = MORRIS_COORDS[from];
      const [tx, ty] = MORRIS_COORDS[i];
      const kind = s.turn === 'W' ? 'ivory' : 'oak';
      s.board[i] = s.turn;
      s.board[from] = null;
      startSlide(fx, fy, tx, ty, kind, 15.5);
      playWoodMove();
      softChime(s.turn === 'W' ? 493.88 : 392, 0.2, 0.016);
      morrisAfterAction(s, i);
      if (s.winner) recordWinIfNeeded('morris', s.winner);
      renderBoard();
      maybeScheduleAI();
    }
  }

  function handleFoxClick(id) {
    const s = states.fox;
    if (s.winner) return;
    if (s.board[id] === s.turn && !s.mustJump) {
      s.selected = s.selected === id ? null : id;
      renderBoard();
      return;
    }
    if (s.selected === null) return;
    const moves = foxMovesFor(s, s.selected);
    const chosen = moves.find(m => m.to === id);
    if (!chosen) return;
    const from = s.selected;
    const fn = FOX_GRID.nodes[from];
    const tn = FOX_GRID.nodes[id];
    const kind = s.board[from] === 'F' ? 'fox' : 'ivory';
    pushHistory('fox');
    s.board[id] = s.board[from];
    s.board[from] = null;
    startSlide(fn.x, fn.y, tn.x, tn.y, kind, 16);
    if (chosen.cap !== null) {
      s.board[chosen.cap] = null;
      s.captured++;
      playWoodCapture();
      softChime(440, 0.28, 0.02);
      const moreJumps = foxJumpsFrom(s.board, id);
      const geeseLeft = s.board.filter(x => x === 'G').length;
      if (geeseLeft < 4) {
        s.winner = 'F';
        s.selected = id;
        s.mustJump = false;
        s.status = 'The Fox wins! Fewer than 4 Geese remain.';
        recordWinIfNeeded('fox', 'F');
        renderBoard();
        return;
      }
      if (moreJumps.length > 0) {
        s.selected = id;
        s.mustJump = true;
        s.status = 'Fox may jump again!';
        renderBoard();
        maybeScheduleAI();
        return;
      }
    } else {
      playWoodMove();
      softChime(s.turn === 'F' ? 392 : 523.25, 0.18, 0.015);
    }

    s.mustJump = false;
    s.turn = s.turn === 'F' ? 'G' : 'F';
    s.selected = s.turn === 'F' ? s.board.indexOf('F') : null;
    if (s.turn === 'F' && !foxHasAnyMoves(s, 'F')) {
      s.winner = 'G';
      s.status = 'The Geese have trapped the Fox! Geese win!';
      recordWinIfNeeded('fox', 'G');
    } else if (s.turn === 'G' && !foxHasAnyMoves(s, 'G')) {
      s.winner = 'F';
      s.status = 'Geese have no moves left. Fox wins!';
      recordWinIfNeeded('fox', 'F');
    } else {
      s.status = s.turn === 'F' ? 'Fox to move or jump.' : 'Geese (Ivory) to advance.';
    }
    renderBoard();
    maybeScheduleAI();
  }

  function handleHnefClick(r, c) {
    const s = states.hnefatafl;
    if (s.winner) return;
    const p = s.grid[r][c];
    const isMine = (s.turn === 'A' && p === 'A') || (s.turn === 'D' && (p === 'D' || p === 'K'));
    if (isMine) {
      s.selected = (s.selected && s.selected[0] === r && s.selected[1] === c) ? null : [r, c];
      renderBoard();
      return;
    }
    if (!s.selected) return;
    const [fr, fc] = s.selected;
    const legal = hnefMovesFor(s, fr, fc);
    if (!legal.some(([lr, lc]) => lr === r && lc === c)) return;
    const movedPiece = s.grid[fr][fc];
    const kind = movedPiece === 'K' ? 'kingHnef' : (movedPiece === 'D' ? 'ivory' : 'oak');
    const beforeCap = s.captured.A + s.captured.D;
    pushHistory('hnefatafl');
    startSlide(
      HNEF_ORIGIN + fc * HNEF_CELL + HNEF_CELL / 2,
      HNEF_ORIGIN + fr * HNEF_CELL + HNEF_CELL / 2,
      HNEF_ORIGIN + c * HNEF_CELL + HNEF_CELL / 2,
      HNEF_ORIGIN + r * HNEF_CELL + HNEF_CELL / 2,
      kind,
      15.5
    );
    hnefApplyMove(s, fr, fc, r, c);
    const afterCap = s.captured.A + s.captured.D;
    if (afterCap > beforeCap || s.winner === 'A') playWoodCapture();
    else playWoodMove();
    softChime(s.turn === 'A' ? 329.63 : 493.88, 0.2, 0.016);
    if (s.winner) recordWinIfNeeded('hnefatafl', s.winner);
    renderBoard();
    maybeScheduleAI();
  }

  function handleDraughtsClick(r, c) {
    const s = states.draughts;
    if (s.winner) return;
    const p = s.grid[r][c];
    const isWhiteTurn = s.turn === 'w';
    const isMine = p && ((p === 'w' || p === 'W') === isWhiteTurn);
    if (isMine && !s.mustJumpFrom) {
      s.selected = (s.selected && s.selected[0] === r && s.selected[1] === c) ? null : [r, c];
      renderBoard();
      return;
    }
    if (!s.selected) return;
    const [fr, fc] = s.selected;
    const moves = draughtsMovesFor(s.grid, fr, fc, Boolean(s.mustJumpFrom));
    const chosen = moves.find(m => m.to[0] === r && m.to[1] === c);
    if (!chosen) return;
    pushHistory('draughts');
    let piece = s.grid[fr][fc];
    s.grid[fr][fc] = null;
    if (piece === 'w' && r === 0) { piece = 'W'; softChime(659.25, 0.35, 0.022); }
    if (piece === 'b' && r === 7) { piece = 'B'; softChime(392, 0.35, 0.022); }
    s.grid[r][c] = piece;
    const kind = piece === 'W' ? 'kingIvory' : (piece === 'w' ? 'ivory' : (piece === 'B' ? 'kingOak' : 'oak'));
    startSlide(
      DR_ORIGIN + fc * DR_CELL + DR_CELL / 2,
      DR_ORIGIN + fr * DR_CELL + DR_CELL / 2,
      DR_ORIGIN + c * DR_CELL + DR_CELL / 2,
      DR_ORIGIN + r * DR_CELL + DR_CELL / 2,
      kind,
      13.5
    );
    if (chosen.cap) {
      s.grid[chosen.cap[0]][chosen.cap[1]] = null;
      s.captured[s.turn === 'w' ? 'b' : 'w']++;
      playWoodCapture();
      softChime(440, 0.24, 0.02);
      const more = draughtsMovesFor(s.grid, r, c, true);
      if (more.length > 0) {
        s.selected = [r, c];
        s.mustJumpFrom = [r, c];
        s.status = 'Jump again!';
        renderBoard();
        maybeScheduleAI();
        return;
      }
    } else {
      playWoodMove();
      softChime(s.turn === 'w' ? 523.25 : 349.23, 0.18, 0.014);
    }

    s.mustJumpFrom = null;
    s.selected = null;
    s.turn = s.turn === 'w' ? 'b' : 'w';
    const nextMoves = draughtsAllMoves(s, s.turn);
    if (nextMoves.length === 0) {
      s.winner = s.turn === 'w' ? 'b' : 'w';
      s.status = `${s.winner === 'w' ? 'Ivory' : 'Bog Oak'} wins!`;
      recordWinIfNeeded('draughts', s.winner);
    } else {
      s.status = s.turn === 'w' ? 'Ivory to move.' : 'Bog Oak to move.';
    }
    renderBoard();
    maybeScheduleAI();
  }

  function handleAchiClick(i) {
    const s = states.achi;
    if (s.winner) return;
    if (s.placed[s.turn] < 3) {
      if (s.board[i]) return;
      pushHistory('achi');
      s.board[i] = s.turn;
      s.placed[s.turn]++;
      playWoodPlace();
      softChime(s.turn === 'W' ? 523.25 : 392, 0.2, 0.016);
      if (achiCheckWin(s.board, s.turn)) {
        s.winner = s.turn;
        s.status = `${s.turn === 'W' ? 'Ivory' : 'Bog Oak'} wins!`;
        recordWinIfNeeded('achi', s.winner);
      } else {
        s.turn = s.turn === 'W' ? 'B' : 'W';
        s.status = s.placed[s.turn] < 3
          ? `${s.turn === 'W' ? 'Ivory' : 'Bog Oak'} to place (${3 - s.placed[s.turn]} left).`
          : `${s.turn === 'W' ? 'Ivory' : 'Bog Oak'} to slide a stone.`;
      }
      renderBoard();
      maybeScheduleAI();
      return;
    }

    if (s.board[i] === s.turn) {
      s.selected = s.selected === i ? null : i;
      renderBoard();
      return;
    }
    if (s.selected !== null && !s.board[i] && ACHI_ADJ[s.selected].includes(i)) {
      const from = s.selected;
      const [fx, fy] = ACHI_COORDS[from];
      const [tx, ty] = ACHI_COORDS[i];
      pushHistory('achi');
      s.board[i] = s.turn;
      s.board[from] = null;
      s.selected = null;
      startSlide(fx, fy, tx, ty, s.turn === 'W' ? 'ivory' : 'oak', 22);
      playWoodMove();
      softChime(s.turn === 'W' ? 493.88 : 349.23, 0.2, 0.016);
      if (achiCheckWin(s.board, s.turn)) {
        s.winner = s.turn;
        s.status = `${s.turn === 'W' ? 'Ivory' : 'Bog Oak'} wins!`;
        recordWinIfNeeded('achi', s.winner);
      } else {
        s.turn = s.turn === 'W' ? 'B' : 'W';
        s.status = `${s.turn === 'W' ? 'Ivory' : 'Bog Oak'} to slide a stone.`;
      }
      renderBoard();
      maybeScheduleAI();
    }
  }

  /* ---------------- LIGHTWEIGHT CONTEMPLATIVE AI (BOTH SIDES) ---------------- */
  function isAITurn() {
    if (!vsAI) return false;
    const s = states[activeGame];
    if (!s || s.winner) return false;
    return s.turn !== playerSide[activeGame];
  }

  function runAITurn() {
    if (!isAITurn()) return;
    const s = states[activeGame];
    const aiSide = s.turn;
    if (activeGame === 'morris') {
      const opp = aiSide === 'W' ? 'B' : 'W';
      if (s.removing) {
        const list = morrisRemovable(s.board, opp);
        handleMorrisClick(list[Math.floor(Math.random() * list.length)]);
      } else if (s.placed[aiSide] < 9) {
        const empties = [];
        s.board.forEach((v, i) => { if (!v) empties.push(i); });
        let pick = empties.find(i => { const b = s.board.slice(); b[i] = aiSide; return morrisFormsMill(b, i, aiSide); });
        if (pick === undefined) pick = empties.find(i => { const b = s.board.slice(); b[i] = opp; return morrisFormsMill(b, i, opp); });
        if (pick === undefined) pick = empties[Math.floor(Math.random() * empties.length)];
        handleMorrisClick(pick);
      } else {
        const moves = [];
        s.board.forEach((v, i) => {
          if (v !== aiSide) return;
          morrisTargetsFor(s, i).forEach(t => moves.push([i, t]));
        });
        if (!moves.length) return;
        const [from, to] = moves[Math.floor(Math.random() * moves.length)];
        s.selected = from;
        handleMorrisClick(to);
      }
    } else if (activeGame === 'fox') {
      const moves = [];
      const jumps = [];
      s.board.forEach((v, id) => {
        if (v !== aiSide) return;
        foxMovesFor(s, id).forEach(m => {
          if (m.cap !== null) jumps.push([id, m.to]);
          moves.push([id, m.to]);
        });
      });
      const pool = jumps.length ? jumps : moves;
      if (!pool.length) return;
      const [from, to] = pool[Math.floor(Math.random() * pool.length)];
      s.selected = from;
      handleFoxClick(to);
    } else if (activeGame === 'hnefatafl') {
      const moves = [];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        const p = s.grid[r][c];
        const mine = (aiSide === 'A' && p === 'A') || (aiSide === 'D' && (p === 'D' || p === 'K'));
        if (mine) hnefMovesFor(s, r, c).forEach(([tr, tc]) => moves.push([r, c, tr, tc]));
      }
      if (!moves.length) return;
      const [fr, fc, tr, tc] = moves[Math.floor(Math.random() * moves.length)];
      s.selected = [fr, fc];
      handleHnefClick(tr, tc);
    } else if (activeGame === 'draughts') {
      const all = draughtsAllMoves(s, aiSide);
      if (!all.length) return;
      const m = all[Math.floor(Math.random() * all.length)];
      s.selected = m.from;
      handleDraughtsClick(m.to[0], m.to[1]);
    } else if (activeGame === 'achi') {
      const opp = aiSide === 'W' ? 'B' : 'W';
      if (s.placed[aiSide] < 3) {
        const empties = [];
        s.board.forEach((v, i) => { if (!v) empties.push(i); });
        let pick = empties.find(i => { const b = s.board.slice(); b[i] = aiSide; return achiCheckWin(b, aiSide); });
        if (pick === undefined) pick = empties.find(i => { const b = s.board.slice(); b[i] = opp; return achiCheckWin(b, opp); });
        if (pick === undefined) pick = empties.includes(4) ? 4 : empties[Math.floor(Math.random() * empties.length)];
        handleAchiClick(pick);
      } else {
        const moves = [];
        s.board.forEach((v, i) => {
          if (v !== aiSide) return;
          ACHI_ADJ[i].filter(n => !s.board[n]).forEach(t => moves.push([i, t]));
        });
        if (!moves.length) return;
        const [from, to] = moves[Math.floor(Math.random() * moves.length)];
        s.selected = from;
        handleAchiClick(to);
      }
    }
  }

  function maybeScheduleAI(delay = 380) {
    clearTimeout(aiTimer);
    if (isAITurn()) {
      aiTimer = setTimeout(runAITurn, delay);
    }
  }

  /* ---------------- UI EVENTS ---------------- */
  mount.querySelectorAll('[data-gt-game]').forEach(btn => {
    btn.addEventListener('click', () => {
      clearTimeout(aiTimer);
      clearGtIdleHint();
      activeGame = btn.getAttribute('data-gt-game');
      mount.querySelectorAll('[data-gt-game]').forEach(b => b.classList.toggle('active', b === btn));
      renderSideSelectors();
      renderBoard();
      maybeScheduleAI(500);
    });
  });

  aiToggle.addEventListener('click', () => {
    vsAI = !vsAI;
    aiToggle.classList.toggle('active', vsAI);
    aiToggle.textContent = vsAI ? 'vs. Abbey AI' : '2 Players';
    renderSideSelectors();
    renderBoard();
    maybeScheduleAI(420);
  });

  function doUndo() {
    clearTimeout(aiTimer);
    if (slideRaf) { cancelAnimationFrame(slideRaf); slideRaf = null; }
    slideAnim = null;
    if (histories[activeGame].length === 0) return;
    states[activeGame] = histories[activeGame].pop();
    renderBoard();
  }

  undoBtn.addEventListener('click', doUndo);
  fsUndoBtn?.addEventListener('click', doUndo);
  resetBtn.addEventListener('click', () => resetActiveGame(true));
  fsResetBtn?.addEventListener('click', () => resetActiveGame(true));
  fsBtn?.addEventListener('click', () => setGtFullscreen(true));
  fsExitBtn?.addEventListener('click', () => setGtFullscreen(false));

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && gtFullscreen) setGtFullscreen(false);
  });

  rulesBtn.addEventListener('click', () => {
    const open = rulesBox.classList.toggle('hidden') === false;
    rulesBtn.setAttribute('aria-expanded', String(open));
  });

  const hearthTabEl = document.getElementById('tab-hearth');
  if (hearthTabEl && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (!hearthTabEl.classList.contains('active') && !gtFullscreen) clearGtIdleHint();
    }).observe(hearthTabEl, { attributes: true, attributeFilter: ['class'] });
  }

  // Mid-game mode switching swaps ONLY visuals, never resetting board state!
  onVisualModeChange(() => {
    renderBoard();
  });

  renderSideSelectors();
  renderBoard();
}
