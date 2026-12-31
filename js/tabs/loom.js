import { onEnter } from '../core/nav.js';
import { chimesEnabled, ensureAudio, playChime, playChord } from '../core/audio.js';
import { showToast } from '../core/unlocks.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { WOOL_PALETTE, WOOL_MAP, KNOT_PUZZLES, WEAVE_PUZZLES } from '../data/loom-data.js';

export const LOOM_STORAGE_KEY = 'abbey_loom_state';

function defaultLoomState() {
  return {
    mode: 'knot',          // 'knot' | 'weave'
    knotSub: 'puzzle',     // 'puzzle' | 'free'
    weaveSub: 'puzzle',    // 'puzzle' | 'free'
    knotPuzzleIdx: 0,
    weavePuzzleIdx: 0,
    knotColor: 'woad',
    weaveColor: 'woad',
    freeKnotSize: '4x4',   // '4x4' | '6x6' | '8x6'
    freeWeaveSize: 'bookmark', // 'bookmark' | 'altar'
    knotSolved: [],
    weaveSolved: [],
    puzzleKnotBreaks: {},  // id -> string[]
    freeKnotBreaks: {},    // sizeKey -> string[]
    puzzleWeaveGrids: {},  // id -> 2d dye key array
    freeWeaveGrids: {},    // sizeKey -> 2d dye key array
    shellGold: true,
    ghostGuide: false
  };
}

function loadLoomState() {
  try {
    const raw = localStorage.getItem(LOOM_STORAGE_KEY);
    if (!raw) return defaultLoomState();
    const p = JSON.parse(raw);
    const d = defaultLoomState();
    return {
      mode: (p.mode === 'weave' || p.mode === 'knot') ? p.mode : d.mode,
      knotSub: (p.knotSub === 'free' || p.knotSub === 'puzzle') ? p.knotSub : d.knotSub,
      weaveSub: (p.weaveSub === 'free' || p.weaveSub === 'puzzle') ? p.weaveSub : d.weaveSub,
      knotPuzzleIdx: Number.isInteger(p.knotPuzzleIdx) ? Math.max(0, Math.min(KNOT_PUZZLES.length - 1, p.knotPuzzleIdx)) : 0,
      weavePuzzleIdx: Number.isInteger(p.weavePuzzleIdx) ? Math.max(0, Math.min(WEAVE_PUZZLES.length - 1, p.weavePuzzleIdx)) : 0,
      knotColor: WOOL_MAP[p.knotColor] ? p.knotColor : 'woad',
      weaveColor: WOOL_MAP[p.weaveColor] ? p.weaveColor : 'woad',
      freeKnotSize: ['4x4', '6x6', '8x6'].includes(p.freeKnotSize) ? p.freeKnotSize : '4x4',
      freeWeaveSize: ['bookmark', 'altar'].includes(p.freeWeaveSize) ? p.freeWeaveSize : 'bookmark',
      knotSolved: Array.isArray(p.knotSolved) ? p.knotSolved : [],
      weaveSolved: Array.isArray(p.weaveSolved) ? p.weaveSolved : [],
      puzzleKnotBreaks: (p.puzzleKnotBreaks && typeof p.puzzleKnotBreaks === 'object') ? p.puzzleKnotBreaks : {},
      freeKnotBreaks: (p.freeKnotBreaks && typeof p.freeKnotBreaks === 'object') ? p.freeKnotBreaks : {},
      puzzleWeaveGrids: (p.puzzleWeaveGrids && typeof p.puzzleWeaveGrids === 'object') ? p.puzzleWeaveGrids : {},
      freeWeaveGrids: (p.freeWeaveGrids && typeof p.freeWeaveGrids === 'object') ? p.freeWeaveGrids : {},
      shellGold: typeof p.shellGold === 'boolean' ? p.shellGold : true,
      ghostGuide: Boolean(p.ghostGuide)
    };
  } catch (e) {
    return defaultLoomState();
  }
}

export function getLoomProgressSummary() {
  const st = loadLoomState();
  return {
    knotDone: st.knotSolved.length,
    knotTotal: KNOT_PUZZLES.length,
    weaveDone: st.weaveSolved.length,
    weaveTotal: WEAVE_PUZZLES.length,
    totalDone: st.knotSolved.length + st.weaveSolved.length,
    total: KNOT_PUZZLES.length + WEAVE_PUZZLES.length
  };
}

function playShuttleClick(soft = false) {
  if (!chimesEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(soft ? 310 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.038);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(soft ? 0.025 : 0.045, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch (e) {}
}

function parseGridSize(key) {
  const [c, r] = String(key).split('x').map(Number);
  return { cols: c || 4, rows: r || 4 };
}

function makeEmptyGrid(cols, rows, fill = 'fleece') {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

function cloneGrid(grid) {
  return grid.map(row => row.slice());
}

/* ============================================================
 * AUTHENTIC CELTIC KNOTWORK DOT-GRID BREAK-LINE RENDERER
 * Every internal edge (h:c:r or v:c:r) is either:
 *   - OPEN (crossing): strands weave straight through with alternating over/under parity
 *   - BREAK (mirror): strands bounce cleanly parallel to the break-line
 * Outer perimeter edges always mirror, guaranteeing unbroken closed braided loops.
 * ============================================================ */
function drawKnotworkOnCanvas(canvas, opts) {
  const { cols, rows, breaksSet, targetSet, ghostGuide, colorId, illum, shellGold } = opts;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const pad = Math.round(Math.min(W, H) * 0.10);
  const cellW = (W - pad * 2) / cols;
  const cellH = (H - pad * 2) / rows;
  const cell = Math.min(cellW, cellH);
  const ox = (W - cell * cols) / 2;
  const oy = (H - cell * rows) / 2;

  ctx.clearRect(0, 0, W, H);

  // Background vellum (Classic clean cream; Illuminated warm calfskin/oak vignette)
  const bg = ctx.createRadialGradient(W / 2, H * 0.44, cell * 0.4, W / 2, H / 2, Math.max(W, H) * 0.68);
  if (illum) {
    bg.addColorStop(0, '#f0dfc0');
    bg.addColorStop(0.68, '#d9c095');
    bg.addColorStop(1, '#b59362');
  } else {
    bg.addColorStop(0, '#f8f0df');
    bg.addColorStop(1, '#e6d5b6');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle parchment border
  ctx.strokeStyle = illum ? 'rgba(92, 62, 28, 0.55)' : 'rgba(92, 62, 28, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox - 10, oy - 10, cell * cols + 20, cell * rows + 20);

  // Build strand segment primitives with over/under layer ordering
  const underSegs = [];
  const overSegs = [];
  const px = (gx) => ox + gx * cell;
  const py = (gy) => oy + gy * cell;
  const q = 0.25;

  function addSeg(arr, x0, y0, cx, cy, x1, y1) {
    arr.push({ x0: px(x0), y0: py(y0), cx: px(cx), cy: py(cy), x1: px(x1), y1: py(y1) });
  }

  // Horizontal edges: r = 0..rows, c = 0..cols-1
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isBorder = r === 0 || r === rows;
      const isBreak = isBorder || breaksSet.has(`h:${c}:${r}`);
      if (isBreak) {
        if (r > 0) addSeg(underSegs, c + q, r - q, c + 0.5, r - q * 0.92, c + 1 - q, r - q);
        if (r < rows) addSeg(underSegs, c + q, r + q, c + 0.5, r + q * 0.92, c + 1 - q, r + q);
      } else {
        const flip = (c + r) % 2 === 0;
        const sA = [c + q, r - q, c + 0.5, r, c + 1 - q, r + q];
        const sB = [c + 1 - q, r - q, c + 0.5, r, c + q, r + q];
        addSeg(flip ? overSegs : underSegs, ...sA);
        addSeg(flip ? underSegs : overSegs, ...sB);
      }
    }
  }

  // Vertical edges: c = 0..cols, r = 0..rows-1
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r < rows; r++) {
      const isBorder = c === 0 || c === cols;
      const isBreak = isBorder || breaksSet.has(`v:${c}:${r}`);
      if (isBreak) {
        if (c > 0) addSeg(underSegs, c - q, r + q, c - q * 0.92, r + 0.5, c - q, r + 1 - q);
        if (c < cols) addSeg(underSegs, c + q, r + q, c + q * 0.92, r + 0.5, c + q, r + 1 - q);
      } else {
        const flip = (c + r) % 2 === 1;
        const sA = [c - q, r + q, c, r + 0.5, c + q, r + 1 - q];
        const sB = [c + q, r + q, c, r + 0.5, c - q, r + 1 - q];
        addSeg(flip ? overSegs : underSegs, ...sA);
        addSeg(flip ? underSegs : overSegs, ...sB);
      }
    }
  }

  const wool = WOOL_MAP[colorId] || WOOL_PALETTE[0];
  const bandW = Math.max(8, Math.min(20, cell * 0.24));
  const outlineW = bandW + Math.max(4, bandW * 0.34);

  function traceList(list) {
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      ctx.moveTo(s.x0, s.y0);
      ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1);
    }
  }

  function strokePass(list, castShadow) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (castShadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(20, 12, 4, 0.48)';
      ctx.shadowBlur = illum ? 7 : 4;
      ctx.shadowOffsetY = 2;
      traceList(list);
      ctx.strokeStyle = illum ? '#24180c' : '#2a1e14';
      ctx.lineWidth = outlineW;
      ctx.stroke();
      ctx.restore();
    } else {
      traceList(list);
      ctx.strokeStyle = illum ? '#24180c' : '#2a1e14';
      ctx.lineWidth = outlineW;
      ctx.stroke();
    }

    // Core strand dye
    traceList(list);
    ctx.strokeStyle = wool.hex;
    ctx.lineWidth = bandW;
    ctx.stroke();

    // Inner fiber highlight (plus metallic Shell Gold sheen in Illuminated Mode)
    traceList(list);
    ctx.strokeStyle = (illum && shellGold && colorId === 'weld')
      ? 'rgba(255, 245, 186, 0.85)'
      : wool.light;
    ctx.lineWidth = Math.max(2, bandW * 0.28);
    ctx.globalAlpha = illum ? 0.62 : 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  strokePass(underSegs, false);
  strokePass(overSegs, true);

  // Subtle Ghost Guide (puzzle target break-lines)
  if (ghostGuide && targetSet && targetSet.size > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(180, 44, 34, 0.58)';
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 5]);
    targetSet.forEach(key => {
      const [dir, cs, rs] = key.split(':');
      const c = Number(cs), r = Number(rs);
      ctx.beginPath();
      if (dir === 'h') {
        ctx.moveTo(px(c + 0.14), py(r));
        ctx.lineTo(px(c + 0.86), py(r));
      } else {
        ctx.moveTo(px(c), py(r + 0.14));
        ctx.lineTo(px(c), py(r + 0.86));
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  // Active placed internal break-lines
  ctx.save();
  ctx.lineCap = 'round';
  breaksSet.forEach(key => {
    const [dir, cs, rs] = key.split(':');
    const c = Number(cs), r = Number(rs);
    ctx.strokeStyle = illum ? '#f5d27a' : '#8c2d20';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    if (dir === 'h') {
      ctx.moveTo(px(c + 0.14), py(r));
      ctx.lineTo(px(c + 0.86), py(r));
    } else {
      ctx.moveTo(px(c), py(r + 0.14));
      ctx.lineTo(px(c), py(r + 0.86));
    }
    ctx.stroke();
  });
  ctx.restore();

  // Primary dot grid
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.arc(px(c), py(r), illum ? 3.8 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = illum ? '#4b341c' : '#3a2b1c';
      ctx.fill();
      ctx.strokeStyle = illum ? 'rgba(247, 214, 130, 0.55)' : 'rgba(255, 248, 224, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  return { ox, oy, cell };
}

/* ============================================================
 * TAPESTRY WEAVING WARP/WEFT RENDERER
 * ============================================================ */
function drawWeaveOnCanvas(canvas, grid, illum, shellGold, isMini = false) {
  const ctx = canvas.getContext('2d');
  const rows = grid.length;
  const cols = grid[0].length;
  const W = canvas.width;
  const H = canvas.height;
  const pad = isMini ? 2 : (illum ? 18 : 10);
  const availW = W - pad * 2;
  const availH = H - pad * 2;
  const cell = Math.min(availW / cols, availH / rows);
  const ox = (W - cell * cols) / 2;
  const oy = (H - cell * rows) / 2;

  ctx.clearRect(0, 0, W, H);

  // Loom frame backdrop
  if (!isMini) {
    if (illum) {
      ctx.fillStyle = '#362314';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1f140b';
      ctx.fillRect(ox - 6, oy - 6, cell * cols + 12, cell * rows + 12);
      // Tension pegs along top & bottom oak bars
      for (let c = 0; c < cols; c++) {
        const cx = ox + (c + 0.5) * cell;
        ctx.fillStyle = '#c9a050';
        ctx.beginPath(); ctx.arc(cx, oy - 11, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, oy + cell * rows + 11, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#251d2e';
      ctx.fillRect(0, 0, W, H);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dye = WOOL_MAP[grid[r][c]] || WOOL_MAP.fleece;
      const x = ox + c * cell;
      const y = oy + r * cell;

      // Base wool fill
      ctx.fillStyle = dye.hex;
      ctx.fillRect(x, y, cell, cell);

      if (!isMini) {
        // Woven warp/weft texture with alternating twill parity
        const over = (r + c) % 2 === 0;
        if (over) {
          // Horizontal weft highlight passing over vertical warp
          const grad = ctx.createLinearGradient(x, y, x, y + cell);
          grad.addColorStop(0, dye.dark);
          grad.addColorStop(0.28, dye.hex);
          grad.addColorStop(0.52, (illum && shellGold && dye.id === 'weld') ? '#ffe89c' : dye.light);
          grad.addColorStop(0.76, dye.hex);
          grad.addColorStop(1, dye.dark);
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          if (illum) {
            ctx.fillStyle = 'rgba(255, 244, 214, 0.14)';
            ctx.fillRect(x + 1, y + cell * 0.34, cell - 2, Math.max(1, cell * 0.10));
            ctx.fillRect(x + 1, y + cell * 0.62, cell - 2, Math.max(1, cell * 0.08));
          }
        } else {
          // Vertical warp band peeking cleanly over horizontal weft
          const grad = ctx.createLinearGradient(x, y, x + cell, y);
          grad.addColorStop(0, dye.dark);
          grad.addColorStop(0.32, dye.hex);
          grad.addColorStop(0.52, dye.light);
          grad.addColorStop(0.74, dye.hex);
          grad.addColorStop(1, dye.dark);
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        }
        ctx.strokeStyle = illum ? 'rgba(24, 14, 6, 0.42)' : 'rgba(20, 14, 26, 0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }
  }

  return { ox, oy, cell, cols, rows };
}

export function initLoom() {
  const tabEl = document.getElementById('tab-loom');
  if (!tabEl) return;

  const state = loadLoomState();
  let knotUndo = [];
  let weaveUndo = [];
  let knotGeom = null;
  let weaveGeom = null;
  let weaveDragging = false;
  let lastWeaveKey = '';
  let loomFs = false;

  function save() {
    try { localStorage.setItem(LOOM_STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    syncChronicleCount();
  }

  function syncChronicleCount() {
    const el = document.getElementById('statLoom');
    if (el) el.textContent = String(state.knotSolved.length + state.weaveSolved.length);
  }

  function getActiveColor() {
    return state.mode === 'knot' ? state.knotColor : state.weaveColor;
  }

  function setActiveColor(id) {
    if (!WOOL_MAP[id]) return;
    if (state.mode === 'knot') state.knotColor = id;
    else state.weaveColor = id;
    save();
    renderAll();
    playChime(523.25, 0.24, 0.018);
  }

  function getActiveKnotSpec() {
    if (state.knotSub === 'puzzle') {
      const p = KNOT_PUZZLES[state.knotPuzzleIdx] || KNOT_PUZZLES[0];
      const saved = Array.isArray(state.puzzleKnotBreaks[p.id]) ? state.puzzleKnotBreaks[p.id] : [];
      return {
        isPuzzle: true,
        key: p.id,
        title: p.name,
        hint: p.hint,
        cols: p.cols,
        rows: p.rows,
        breaks: new Set(saved),
        target: new Set(p.breaks),
        solved: state.knotSolved.includes(p.id)
      };
    }
    const { cols, rows } = parseGridSize(state.freeKnotSize);
    const saved = Array.isArray(state.freeKnotBreaks[state.freeKnotSize]) ? state.freeKnotBreaks[state.freeKnotSize] : [];
    return {
      isPuzzle: false,
      key: state.freeKnotSize,
      title: `Freeform Knot (${state.freeKnotSize})`,
      hint: 'Tap between any two grid dots to toggle a break-line.',
      cols,
      rows,
      breaks: new Set(saved),
      target: null,
      solved: false
    };
  }

  function setKnotBreaks(spec, nextSet) {
    const arr = Array.from(nextSet);
    if (spec.isPuzzle) state.puzzleKnotBreaks[spec.key] = arr;
    else state.freeKnotBreaks[spec.key] = arr;
  }

  function getActiveWeaveSpec() {
    if (state.weaveSub === 'puzzle') {
      const p = WEAVE_PUZZLES[state.weavePuzzleIdx] || WEAVE_PUZZLES[0];
      let saved = state.puzzleWeaveGrids[p.id];
      if (!Array.isArray(saved) || saved.length !== p.rows || saved[0].length !== p.cols) {
        saved = makeEmptyGrid(p.cols, p.rows, 'fleece');
        state.puzzleWeaveGrids[p.id] = saved;
      }
      return {
        isPuzzle: true,
        key: p.id,
        title: p.name,
        hint: p.hint,
        cols: p.cols,
        rows: p.rows,
        grid: saved,
        target: p.grid,
        solved: state.weaveSolved.includes(p.id)
      };
    }
    const cols = state.freeWeaveSize === 'bookmark' ? 6 : 16;
    const rows = state.freeWeaveSize === 'bookmark' ? 14 : 10;
    let saved = state.freeWeaveGrids[state.freeWeaveSize];
    if (!Array.isArray(saved) || saved.length !== rows || saved[0].length !== cols) {
      saved = makeEmptyGrid(cols, rows, 'fleece');
      state.freeWeaveGrids[state.freeWeaveSize] = saved;
    }
    return {
      isPuzzle: false,
      key: state.freeWeaveSize,
      title: state.freeWeaveSize === 'bookmark' ? 'Freeform Bookmark (6×14)' : 'Freeform Altar Cloth (16×10)',
      hint: 'Tap or sweep across cells to weave natural-dye wool threads.',
      cols,
      rows,
      grid: saved,
      target: null,
      solved: false
    };
  }

  function countWeaveMatches(grid, target) {
    let ok = 0, total = 0;
    for (let r = 0; r < target.length; r++) {
      for (let c = 0; c < target[r].length; c++) {
        total++;
        if (grid[r][c] === target[r][c]) ok++;
      }
    }
    return { ok, total };
  }

  function setsEqual(a, b) {
    if (a.size !== b.size) return false;
    for (const v of a) if (!b.has(v)) return false;
    return true;
  }

  function renderPaletteInto(el) {
    if (!el) return;
    const cur = getActiveColor();
    el.innerHTML = '';
    WOOL_PALETTE.forEach(w => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `loom-swatch${cur === w.id ? ' active' : ''}`;
      btn.title = w.name;
      btn.setAttribute('aria-label', w.name);
      btn.style.background = `radial-gradient(circle at 35% 30%, ${w.light}, ${w.hex} 62%, ${w.dark})`;
      btn.addEventListener('click', () => setActiveColor(w.id));
      el.appendChild(btn);
    });
  }

  function renderSelectors() {
    const sel = document.getElementById('loomSelectorRow');
    if (!sel) return;
    sel.innerHTML = '';

    if (state.mode === 'knot') {
      if (state.knotSub === 'puzzle') {
        KNOT_PUZZLES.forEach((p, idx) => {
          const b = document.createElement('button');
          b.type = 'button';
          const done = state.knotSolved.includes(p.id);
          b.className = `pill-btn${idx === state.knotPuzzleIdx ? ' active' : (done ? ' done' : '')}`;
          b.textContent = done ? `✦ ${p.name}` : p.name;
          b.addEventListener('click', () => {
            state.knotPuzzleIdx = idx;
            knotUndo = [];
            save();
            renderAll();
            playShuttleClick(true);
          });
          sel.appendChild(b);
        });
      } else {
        ['4x4', '6x6', '8x6'].forEach(sz => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `pill-btn${state.freeKnotSize === sz ? ' active' : ''}`;
          b.textContent = `Grid ${sz.replace('x', '×')}`;
          b.addEventListener('click', () => {
            state.freeKnotSize = sz;
            knotUndo = [];
            save();
            renderAll();
          });
          sel.appendChild(b);
        });
      }
    } else {
      if (state.weaveSub === 'puzzle') {
        WEAVE_PUZZLES.forEach((p, idx) => {
          const b = document.createElement('button');
          b.type = 'button';
          const done = state.weaveSolved.includes(p.id);
          b.className = `pill-btn${idx === state.weavePuzzleIdx ? ' active' : (done ? ' done' : '')}`;
          b.textContent = done ? `✦ ${p.name}` : p.name;
          b.addEventListener('click', () => {
            state.weavePuzzleIdx = idx;
            weaveUndo = [];
            save();
            renderAll();
            playShuttleClick(true);
          });
          sel.appendChild(b);
        });
      } else {
        [['bookmark', 'Bookmark (6×14)'], ['altar', 'Altar Cloth (16×10)']].forEach(([k, lbl]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `pill-btn${state.freeWeaveSize === k ? ' active' : ''}`;
          b.textContent = lbl;
          b.addEventListener('click', () => {
            state.freeWeaveSize = k;
            weaveUndo = [];
            save();
            renderAll();
          });
          sel.appendChild(b);
        });
      }
    }
  }

  function renderAll() {
    const illum = isIlluminated();
    const isKnot = state.mode === 'knot';
    const sub = isKnot ? state.knotSub : state.weaveSub;

    document.getElementById('loomModeKnotBtn')?.classList.toggle('active', isKnot);
    document.getElementById('loomModeWeaveBtn')?.classList.toggle('active', !isKnot);
    document.getElementById('loomSubPuzzleBtn')?.classList.toggle('active', sub === 'puzzle');
    document.getElementById('loomSubFreeBtn')?.classList.toggle('active', sub === 'free');

    const knotCanvas = document.getElementById('loomKnotCanvas');
    const weaveCanvas = document.getElementById('loomWeaveCanvas');
    const refBar = document.getElementById('loomRefBar');
    const refCanvas = document.getElementById('loomRefCanvas');
    const refTitle = document.getElementById('loomRefTitle');
    const refHint = document.getElementById('loomRefHint');
    const banner = document.getElementById('loomCompleteBanner');
    const progressBadge = document.getElementById('loomProgressBadge');
    const fsTitle = document.getElementById('loomFsTitle');
    const fsBadge = document.getElementById('loomFsBadge');

    if (knotCanvas) knotCanvas.classList.toggle('hidden', !isKnot);
    if (weaveCanvas) weaveCanvas.classList.toggle('hidden', isKnot);

    const ghostBtn = document.getElementById('loomGhostBtn');
    const fsGhostBtn = document.getElementById('loomFsGhostBtn');
    if (ghostBtn) {
      ghostBtn.classList.toggle('hidden', !(isKnot && sub === 'puzzle'));
      ghostBtn.classList.toggle('active', state.ghostGuide);
      ghostBtn.textContent = state.ghostGuide ? 'Guide: On' : 'Guide: Off';
    }
    if (fsGhostBtn) {
      fsGhostBtn.classList.toggle('hidden', !(isKnot && sub === 'puzzle'));
      fsGhostBtn.classList.toggle('active', state.ghostGuide);
    }

    const goldBtn = document.getElementById('loomGoldBtn');
    if (goldBtn) {
      goldBtn.classList.toggle('hidden', !illum);
      goldBtn.classList.toggle('active', state.shellGold);
      goldBtn.textContent = state.shellGold ? 'Shell Gold: On' : 'Shell Gold: Off';
    }

    let badgeText = '';
    let titleText = '';
    let showDone = false;

    if (isKnot && knotCanvas) {
      const spec = getActiveKnotSpec();
      titleText = spec.title.toUpperCase();
      knotCanvas.width = 480;
      knotCanvas.height = spec.cols === 6 && spec.rows === 4 ? 360 : (spec.cols === 8 ? 380 : 480);
      knotGeom = drawKnotworkOnCanvas(knotCanvas, {
        cols: spec.cols,
        rows: spec.rows,
        breaksSet: spec.breaks,
        targetSet: spec.target,
        ghostGuide: state.ghostGuide && spec.isPuzzle,
        colorId: state.knotColor,
        illum,
        shellGold: state.shellGold
      });

      if (spec.isPuzzle) {
        let matched = 0;
        spec.target.forEach(k => { if (spec.breaks.has(k)) matched++; });
        const extras = Array.from(spec.breaks).filter(k => !spec.target.has(k)).length;
        badgeText = spec.solved ? '✦ Knot Complete' : `${matched}/${spec.target.size} Breaks${extras ? ` (+${extras})` : ''}`;
        showDone = spec.solved;
        if (refBar && refCanvas) {
          refBar.classList.remove('hidden');
          refCanvas.width = 136;
          refCanvas.height = spec.cols === 6 ? 102 : 136;
          drawKnotworkOnCanvas(refCanvas, {
            cols: spec.cols,
            rows: spec.rows,
            breaksSet: spec.target,
            targetSet: null,
            ghostGuide: false,
            colorId: KNOT_PUZZLES[state.knotPuzzleIdx].color || 'woad',
            illum,
            shellGold: state.shellGold
          });
          if (refTitle) refTitle.textContent = spec.title;
          if (refHint) refHint.textContent = spec.hint;
        }
      } else {
        badgeText = `${spec.breaks.size} Breaks`;
        if (refBar) refBar.classList.add('hidden');
      }
    } else if (!isKnot && weaveCanvas) {
      const spec = getActiveWeaveSpec();
      titleText = spec.title.toUpperCase();
      weaveCanvas.width = spec.cols >= 16 ? 560 : (spec.cols === 6 ? 300 : 480);
      weaveCanvas.height = spec.rows >= 14 ? 540 : (spec.cols >= 16 ? 360 : 480);
      weaveGeom = drawWeaveOnCanvas(weaveCanvas, spec.grid, illum, state.shellGold, false);

      if (spec.isPuzzle) {
        const { ok, total } = countWeaveMatches(spec.grid, spec.target);
        badgeText = spec.solved ? '✦ Tapestry Complete' : `${ok} / ${total} Threads`;
        showDone = spec.solved;
        if (refBar && refCanvas) {
          refBar.classList.remove('hidden');
          refCanvas.width = 128;
          refCanvas.height = 128;
          drawWeaveOnCanvas(refCanvas, spec.target, illum, state.shellGold, true);
          if (refTitle) refTitle.textContent = spec.title;
          if (refHint) refHint.textContent = spec.hint;
        }
      } else {
        badgeText = `${spec.cols}×${spec.rows} Loom`;
        if (refBar) refBar.classList.add('hidden');
      }
    }

    if (progressBadge) progressBadge.textContent = badgeText;
    if (fsTitle) fsTitle.textContent = titleText;
    if (fsBadge) fsBadge.textContent = badgeText;
    if (banner) {
      banner.classList.toggle('hidden', !showDone);
      banner.textContent = isKnot ? '✦ Celtic Knotwork Restored' : '✦ Insular Tapestry Complete';
    }

    const colorMeta = WOOL_MAP[getActiveColor()] || WOOL_PALETTE[0];
    const colorLbl = document.getElementById('loomColorLabel');
    if (colorLbl) colorLbl.textContent = colorMeta.name;

    const kCount = document.getElementById('loomStatKnots');
    if (kCount) kCount.textContent = String(state.knotSolved.length);
    const wCount = document.getElementById('loomStatWeaves');
    if (wCount) wCount.textContent = String(state.weaveSolved.length);

    renderSelectors();
    renderPaletteInto(document.getElementById('loomPalette'));
    renderPaletteInto(document.getElementById('loomFsPalette'));
    syncChronicleCount();
  }

  function handleKnotTap(e) {
    const canvas = document.getElementById('loomKnotCanvas');
    if (!canvas || !knotGeom) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const spec = getActiveKnotSpec();
    const { ox, oy, cell } = knotGeom;

    // Find closest INTERNAL break-line segment midpoint within 0.42 * cell
    let bestKey = null;
    let bestDist = cell * 0.42;

    for (let r = 1; r < spec.rows; r++) {
      for (let c = 0; c < spec.cols; c++) {
        const mx = ox + (c + 0.5) * cell;
        const my = oy + r * cell;
        const d = Math.hypot(x - mx, y - my);
        if (d < bestDist) { bestDist = d; bestKey = `h:${c}:${r}`; }
      }
    }
    for (let c = 1; c < spec.cols; c++) {
      for (let r = 0; r < spec.rows; r++) {
        const mx = ox + c * cell;
        const my = oy + (r + 0.5) * cell;
        const d = Math.hypot(x - mx, y - my);
        if (d < bestDist) { bestDist = d; bestKey = `v:${c}:${r}`; }
      }
    }
    if (!bestKey) return;

    knotUndo.push(Array.from(spec.breaks));
    if (spec.breaks.has(bestKey)) spec.breaks.delete(bestKey);
    else spec.breaks.add(bestKey);
    setKnotBreaks(spec, spec.breaks);
    playShuttleClick(false);

    if (spec.isPuzzle && !spec.solved && setsEqual(spec.breaks, spec.target)) {
      state.knotSolved.push(spec.key);
      playChord();
      showToast(`✦ ${spec.title} completed!`);
    }
    save();
    renderAll();
  }

  function applyWeaveAt(e) {
    const canvas = document.getElementById('loomWeaveCanvas');
    if (!canvas || !weaveGeom) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const { ox, oy, cell, cols, rows } = weaveGeom;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const cellKey = `${r}:${c}`;
    if (cellKey === lastWeaveKey) return;
    lastWeaveKey = cellKey;

    const spec = getActiveWeaveSpec();
    if (spec.grid[r][c] === state.weaveColor) return;
    spec.grid[r][c] = state.weaveColor;
    playShuttleClick(true);

    if (spec.isPuzzle && !spec.solved) {
      const { ok, total } = countWeaveMatches(spec.grid, spec.target);
      if (ok === total) {
        state.weaveSolved.push(spec.key);
        playChord();
        showToast(`✦ ${spec.title} woven!`);
      }
    }
    save();
    renderAll();
  }

  function doUndo() {
    if (state.mode === 'knot') {
      const prev = knotUndo.pop();
      if (!prev) return;
      const spec = getActiveKnotSpec();
      setKnotBreaks(spec, new Set(prev));
      save();
      renderAll();
    } else {
      const prev = weaveUndo.pop();
      if (!prev) return;
      const spec = getActiveWeaveSpec();
      if (spec.isPuzzle) state.puzzleWeaveGrids[spec.key] = prev;
      else state.freeWeaveGrids[spec.key] = prev;
      save();
      renderAll();
    }
  }

  function doClear() {
    if (state.mode === 'knot') {
      const spec = getActiveKnotSpec();
      knotUndo.push(Array.from(spec.breaks));
      setKnotBreaks(spec, new Set());
    } else {
      const spec = getActiveWeaveSpec();
      weaveUndo.push(cloneGrid(spec.grid));
      const blank = makeEmptyGrid(spec.cols, spec.rows, 'fleece');
      if (spec.isPuzzle) state.puzzleWeaveGrids[spec.key] = blank;
      else state.freeWeaveGrids[spec.key] = blank;
    }
    save();
    renderAll();
  }

  function exportPng() {
    const canvas = state.mode === 'knot'
      ? document.getElementById('loomKnotCanvas')
      : document.getElementById('loomWeaveCanvas');
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `abbey-loom-${state.mode}.png`;
      a.click();
      showToast('Exported Loom work as PNG.');
    } catch (e) {
      showToast('Could not export PNG.');
    }
  }

  function setLoomFullscreen(next) {
    const ws = document.getElementById('loomWorkspace');
    if (!ws) return;
    loomFs = Boolean(next);
    ws.classList.toggle('is-fullscreen', loomFs);
    document.body.classList.toggle('abbey-fs-locked', loomFs || Boolean(document.querySelector('.abbey-workspace.is-fullscreen')));
    requestAnimationFrame(renderAll);
  }

  // Bind controls
  document.getElementById('loomModeKnotBtn')?.addEventListener('click', () => { state.mode = 'knot'; save(); renderAll(); });
  document.getElementById('loomModeWeaveBtn')?.addEventListener('click', () => { state.mode = 'weave'; save(); renderAll(); });
  document.getElementById('loomSubPuzzleBtn')?.addEventListener('click', () => {
    if (state.mode === 'knot') state.knotSub = 'puzzle'; else state.weaveSub = 'puzzle';
    save(); renderAll();
  });
  document.getElementById('loomSubFreeBtn')?.addEventListener('click', () => {
    if (state.mode === 'knot') state.knotSub = 'free'; else state.weaveSub = 'free';
    save(); renderAll();
  });
  document.getElementById('loomGhostBtn')?.addEventListener('click', () => { state.ghostGuide = !state.ghostGuide; save(); renderAll(); });
  document.getElementById('loomFsGhostBtn')?.addEventListener('click', () => { state.ghostGuide = !state.ghostGuide; save(); renderAll(); });
  document.getElementById('loomGoldBtn')?.addEventListener('click', () => { state.shellGold = !state.shellGold; save(); renderAll(); });
  document.getElementById('loomUndoBtn')?.addEventListener('click', doUndo);
  document.getElementById('loomFsUndoBtn')?.addEventListener('click', doUndo);
  document.getElementById('loomClearBtn')?.addEventListener('click', doClear);
  document.getElementById('loomFsClearBtn')?.addEventListener('click', doClear);
  document.getElementById('loomExportBtn')?.addEventListener('click', exportPng);
  document.getElementById('loomFullscreenBtn')?.addEventListener('click', () => setLoomFullscreen(true));
  document.getElementById('loomFsExitBtn')?.addEventListener('click', () => setLoomFullscreen(false));

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && loomFs) setLoomFullscreen(false);
  });

  const knotCanvas = document.getElementById('loomKnotCanvas');
  if (knotCanvas) {
    knotCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleKnotTap(e);
    });
  }

  const weaveCanvas = document.getElementById('loomWeaveCanvas');
  if (weaveCanvas) {
    weaveCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const spec = getActiveWeaveSpec();
      weaveUndo.push(cloneGrid(spec.grid));
      weaveDragging = true;
      lastWeaveKey = '';
      applyWeaveAt(e);
    });
    weaveCanvas.addEventListener('pointermove', (e) => {
      if (!weaveDragging) return;
      applyWeaveAt(e);
    });
  }
  window.addEventListener('pointerup', () => { weaveDragging = false; lastWeaveKey = ''; });
  window.addEventListener('pointercancel', () => { weaveDragging = false; lastWeaveKey = ''; });

  onEnter.loom = renderAll;
  onVisualModeChange(renderAll);
  syncChronicleCount();
  renderAll();
}
