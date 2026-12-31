import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { isChimesEnabled, playChime } from '../core/audio.js';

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
  let stats = loadStats();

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
        </div>
        <button type="button" id="gtRulesBtn" class="pill-btn" aria-expanded="false">Rules</button>
      </div>

      <div id="gtRulesBox" class="gt-rules hidden"></div>

      <div id="gtStatus" class="gt-status" role="status" aria-live="polite"></div>

      <div class="gt-board-stage" id="gtBoardStage">
        <svg id="gtBoardSvg" viewBox="0 0 400 400" class="gt-board-svg" role="application" aria-label="Abbey Games Table board"></svg>
      </div>
    </div>
  `;

  const svg = mount.querySelector('#gtBoardSvg');
  const statusEl = mount.querySelector('#gtStatus');
  const metaLineEl = mount.querySelector('#gtMetaLine');
  const statsBadge = mount.querySelector('#gtStatsBadge');
  const rulesBtn = mount.querySelector('#gtRulesBtn');
  const rulesBox = mount.querySelector('#gtRulesBox');
  const aiToggle = mount.querySelector('#gtAiToggle');
  const undoBtn = mount.querySelector('#gtUndoBtn');
  const resetBtn = mount.querySelector('#gtResetBtn');

  function pushHistory(gameId) {
    histories[gameId].push(deepClone(states[gameId]));
    if (histories[gameId].length > 60) histories[gameId].shift();
  }

  function recordWinIfNeeded(gameId, winner) {
    if (!winner) return;
    stats.played++;
    if (winner === 'W' || winner === 'F' || winner === 'D' || winner === 'w' || !vsAI) {
      stats.wins++;
    }
    stats.byGame[gameId] = (stats.byGame[gameId] || 0) + 1;
    saveStats(stats);
    statsBadge.textContent = `Wins: ${stats.wins}`;
  }

  function getMeta() {
    return GAME_META.find(g => g.id === activeGame) || GAME_META[0];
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
      // Subtle inner dark vignette so lines stay crisp over wood/slate grain
      svg.appendChild(svgEl('rect', {
        x: 52, y: 52, width: 296, height: 296, rx: 4,
        fill: boardType === 'slate' ? 'rgba(12, 16, 22, 0.22)' : 'rgba(18, 10, 4, 0.22)'
      }));
    } else {
      // Crisp Classic Mode monastic vector board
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
      if (s.board[i]) {
        const kind = s.board[i] === 'W' ? 'ivory' : 'oak';
        renderPiece(svg, x, y, 15.5, kind, illum, s.selected === i);
        if (removable.has(i)) addLegalDot(x, y, 19, true);
      }
      addHitCircle(x, y, 22, () => handleMorrisClick(i));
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
      if (s.board[n.id]) {
        const kind = s.board[n.id] === 'F' ? 'fox' : 'ivory';
        renderPiece(svg, n.x, n.y, 16, kind, illum, s.selected === n.id);
      }
      addHitCircle(n.x, n.y, 20, () => handleFoxClick(n.id));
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
        rect.addEventListener('click', () => handleHnefClick(r, c));
        svg.appendChild(rect);

        if (isCorner || isThrone) {
          svg.appendChild(svgEl('path', {
            d: `M ${x + 7} ${y + 7} L ${x + HNEF_CELL - 7} ${y + HNEF_CELL - 7} M ${x + HNEF_CELL - 7} ${y + 7} L ${x + 7} ${y + HNEF_CELL - 7}`,
            stroke: illum ? 'rgba(247, 214, 130, 0.55)' : 'rgba(224, 178, 86, 0.5)',
            'stroke-width': 1.3,
            'pointer-events': 'none'
          }));
        }

        const cx = x + HNEF_CELL / 2;
        const cy = y + HNEF_CELL / 2;
        if (legalSet.has(key)) addLegalDot(cx, cy, 8, false);

        const p = s.grid[r][c];
        if (p) {
          const kind = p === 'K' ? 'kingHnef' : (p === 'D' ? 'ivory' : 'oak');
          const sel = s.selected && s.selected[0] === r && s.selected[1] === c;
          renderPiece(svg, cx, cy, 15.5, kind, illum, sel);
        }
        addHitCircle(cx, cy, HNEF_CELL / 2, () => handleHnefClick(r, c));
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
        if (p) {
          const kind = p === 'W' ? 'kingIvory' : (p === 'w' ? 'ivory' : (p === 'B' ? 'kingOak' : 'oak'));
          const sel = s.selected && s.selected[0] === r && s.selected[1] === c;
          renderPiece(svg, cx, cy, 13.5, kind, illum, sel);
        }
        addHitCircle(cx, cy, DR_CELL / 2, () => handleDraughtsClick(r, c));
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
      if (s.board[i]) {
        renderPiece(svg, x, y, 22, s.board[i] === 'W' ? 'ivory' : 'oak', illum, s.selected === i);
      }
      addHitCircle(x, y, 30, () => handleAchiClick(i));
    });
  }

  function renderBoard() {
    const meta = getMeta();
    const illum = isIlluminated();
    metaLineEl.textContent = `${meta.pieces} · ${illum ? 'Illuminated Board' : 'Classic SVG'}`;
    rulesBox.textContent = meta.rules;
    statusEl.textContent = states[activeGame].status;
    undoBtn.disabled = histories[activeGame].length === 0;

    svg.innerHTML = '';
    addBoardBackdrop(illum, meta.board);
    if (activeGame === 'morris') renderMorris(illum);
    else if (activeGame === 'fox') renderFox(illum);
    else if (activeGame === 'hnefatafl') renderHnefatafl(illum);
    else if (activeGame === 'draughts') renderDraughts(illum);
    else if (activeGame === 'achi') renderAchi(illum);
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
      pushHistory('morris');
      s.board[i] = s.turn;
      s.board[s.selected] = null;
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
    pushHistory('fox');
    s.board[id] = s.board[s.selected];
    s.board[s.selected] = null;
    if (chosen.cap !== null) {
      s.board[chosen.cap] = null;
      s.captured++;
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
    const legal = hnefMovesFor(s, s.selected[0], s.selected[1]);
    if (!legal.some(([lr, lc]) => lr === r && lc === c)) return;
    pushHistory('hnefatafl');
    softChime(s.turn === 'A' ? 329.63 : 493.88, 0.2, 0.016);
    hnefApplyMove(s, s.selected[0], s.selected[1], r, c);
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
    const moves = draughtsMovesFor(s.grid, s.selected[0], s.selected[1], Boolean(s.mustJumpFrom));
    const chosen = moves.find(m => m.to[0] === r && m.to[1] === c);
    if (!chosen) return;
    pushHistory('draughts');
    let piece = s.grid[s.selected[0]][s.selected[1]];
    s.grid[s.selected[0]][s.selected[1]] = null;
    if (piece === 'w' && r === 0) { piece = 'W'; softChime(659.25, 0.35, 0.022); }
    if (piece === 'b' && r === 7) { piece = 'B'; softChime(392, 0.35, 0.022); }
    s.grid[r][c] = piece;
    if (chosen.cap) {
      s.grid[chosen.cap[0]][chosen.cap[1]] = null;
      s.captured[s.turn === 'w' ? 'b' : 'w']++;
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
      pushHistory('achi');
      s.board[i] = s.turn;
      s.board[s.selected] = null;
      s.selected = null;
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

  /* ---------------- LIGHTWEIGHT CONTEMPLATIVE AI ---------------- */
  function isAITurn() {
    if (!vsAI) return false;
    const s = states[activeGame];
    if (s.winner) return false;
    if (activeGame === 'morris' || activeGame === 'achi') return s.turn === 'B';
    if (activeGame === 'fox') return s.turn === 'G';
    if (activeGame === 'hnefatafl') return s.turn === 'A';
    if (activeGame === 'draughts') return s.turn === 'b';
    return false;
  }

  function runAITurn() {
    if (!isAITurn()) return;
    if (activeGame === 'morris') {
      const s = states.morris;
      if (s.removing) {
        const list = morrisRemovable(s.board, 'W');
        handleMorrisClick(list[Math.floor(Math.random() * list.length)]);
      } else if (s.placed.B < 9) {
        const empties = [];
        s.board.forEach((v, i) => { if (!v) empties.push(i); });
        // Prefer completing a mill or blocking player mill
        let pick = empties.find(i => { const b = s.board.slice(); b[i] = 'B'; return morrisFormsMill(b, i, 'B'); });
        if (pick === undefined) pick = empties.find(i => { const b = s.board.slice(); b[i] = 'W'; return morrisFormsMill(b, i, 'W'); });
        if (pick === undefined) pick = empties[Math.floor(Math.random() * empties.length)];
        handleMorrisClick(pick);
      } else {
        const moves = [];
        s.board.forEach((v, i) => {
          if (v !== 'B') return;
          morrisTargetsFor(s, i).forEach(t => moves.push([i, t]));
        });
        if (!moves.length) return;
        const [from, to] = moves[Math.floor(Math.random() * moves.length)];
        s.selected = from;
        handleMorrisClick(to);
      }
    } else if (activeGame === 'fox') {
      const s = states.fox;
      const moves = [];
      s.board.forEach((v, id) => {
        if (v !== 'G') return;
        foxMovesFor(s, id).forEach(m => moves.push([id, m.to]));
      });
      if (!moves.length) return;
      const [from, to] = moves[Math.floor(Math.random() * moves.length)];
      s.selected = from;
      handleFoxClick(to);
    } else if (activeGame === 'hnefatafl') {
      const s = states.hnefatafl;
      const moves = [];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        if (s.grid[r][c] === 'A') hnefMovesFor(s, r, c).forEach(([tr, tc]) => moves.push([r, c, tr, tc]));
      }
      if (!moves.length) return;
      const [fr, fc, tr, tc] = moves[Math.floor(Math.random() * moves.length)];
      s.selected = [fr, fc];
      handleHnefClick(tr, tc);
    } else if (activeGame === 'draughts') {
      const s = states.draughts;
      const all = draughtsAllMoves(s, 'b');
      if (!all.length) return;
      const m = all[Math.floor(Math.random() * all.length)];
      s.selected = m.from;
      handleDraughtsClick(m.to[0], m.to[1]);
    } else if (activeGame === 'achi') {
      const s = states.achi;
      if (s.placed.B < 3) {
        const empties = [];
        s.board.forEach((v, i) => { if (!v) empties.push(i); });
        let pick = empties.find(i => { const b = s.board.slice(); b[i] = 'B'; return achiCheckWin(b, 'B'); });
        if (pick === undefined) pick = empties.find(i => { const b = s.board.slice(); b[i] = 'W'; return achiCheckWin(b, 'W'); });
        if (pick === undefined) pick = empties.includes(4) ? 4 : empties[Math.floor(Math.random() * empties.length)];
        handleAchiClick(pick);
      } else {
        const moves = [];
        s.board.forEach((v, i) => {
          if (v !== 'B') return;
          ACHI_ADJ[i].filter(n => !s.board[n]).forEach(t => moves.push([i, t]));
        });
        if (!moves.length) return;
        const [from, to] = moves[Math.floor(Math.random() * moves.length)];
        s.selected = from;
        handleAchiClick(to);
      }
    }
  }

  function maybeScheduleAI() {
    clearTimeout(aiTimer);
    if (isAITurn()) {
      aiTimer = setTimeout(runAITurn, 360);
    }
  }

  /* ---------------- UI EVENTS ---------------- */
  mount.querySelectorAll('[data-gt-game]').forEach(btn => {
    btn.addEventListener('click', () => {
      clearTimeout(aiTimer);
      activeGame = btn.getAttribute('data-gt-game');
      mount.querySelectorAll('[data-gt-game]').forEach(b => b.classList.toggle('active', b === btn));
      renderBoard();
      maybeScheduleAI();
    });
  });

  aiToggle.addEventListener('click', () => {
    vsAI = !vsAI;
    aiToggle.classList.toggle('active', vsAI);
    aiToggle.textContent = vsAI ? 'vs. Abbey AI' : '2 Players';
    maybeScheduleAI();
  });

  undoBtn.addEventListener('click', () => {
    clearTimeout(aiTimer);
    if (histories[activeGame].length === 0) return;
    states[activeGame] = histories[activeGame].pop();
    renderBoard();
  });

  resetBtn.addEventListener('click', () => {
    clearTimeout(aiTimer);
    histories[activeGame] = [];
    if (activeGame === 'morris') states.morris = morrisInit();
    else if (activeGame === 'fox') states.fox = foxInit();
    else if (activeGame === 'hnefatafl') states.hnefatafl = hnefInit();
    else if (activeGame === 'draughts') states.draughts = draughtsInit();
    else if (activeGame === 'achi') states.achi = achiInit();
    renderBoard();
    maybeScheduleAI();
  });

  rulesBtn.addEventListener('click', () => {
    const open = rulesBox.classList.toggle('hidden') === false;
    rulesBtn.setAttribute('aria-expanded', String(open));
  });

  // Mid-game mode switching swaps ONLY visuals, never resetting board state!
  onVisualModeChange(() => {
    renderBoard();
  });

  renderBoard();
}
