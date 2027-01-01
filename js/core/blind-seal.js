/* ============================================================
 * OPTION C — Procedural Blind-Embossed Interlace Medallion
 * Colorless pressed-parchment Celtic interlace rosette tucked
 * cleanly into the bottom-right margin corner of Scriptorium
 * plates (zero red wax, zero harsh ink, no bounding box).
 * Shared by live SVG display and Canvas PNG/snapshot exports.
 * ============================================================ */

export function buildBlindSealSvg() {
  const petals = [];
  for (let i = 0; i < 8; i++) {
    const deg = i * 45;
    petals.push(
      `<path d="M 0 -22 C 9 -18, 9 -6, 0 -3 C -9 -6, -9 -18, 0 -22 Z" transform="rotate(${deg})" />`
    );
  }
  const interlace = petals.join('');
  return `
    <svg viewBox="-36 -36 72 72" width="100%" height="100%" class="ms-blind-seal-svg" aria-hidden="true">
      <defs>
        <radialGradient id="msBlindDisc" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgba(110,78,42,0.06)" />
          <stop offset="78%" stop-color="rgba(110,78,42,0.03)" />
          <stop offset="100%" stop-color="rgba(110,78,42,0)" />
        </radialGradient>
      </defs>
      <circle cx="0" cy="0" r="33" fill="url(#msBlindDisc)" />
      <!-- Upper-left recessed shadow impression -->
      <g transform="translate(-0.9 -0.9)" fill="none" stroke="rgba(72,46,20,0.30)" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="0" cy="0" r="29" />
        <circle cx="0" cy="0" r="24" stroke-dasharray="2.4 2.4" stroke-width="1.0" />
        ${interlace}
        <circle cx="0" cy="0" r="4.8" />
      </g>
      <!-- Lower-right pressed-parchment catchlight highlight -->
      <g transform="translate(0.9 0.9)" fill="none" stroke="rgba(255,250,235,0.62)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="0" cy="0" r="29" />
        <circle cx="0" cy="0" r="24" stroke-dasharray="2.4 2.4" stroke-width="0.9" />
        ${interlace}
        <circle cx="0" cy="0" r="4.8" />
      </g>
      <!-- Subtle tactile central boss -->
      <circle cx="-0.4" cy="-0.4" r="2.2" fill="rgba(72,46,20,0.16)" />
      <circle cx="0.5" cy="0.5" r="2.0" fill="rgba(255,250,235,0.38)" />
    </svg>
  `;
}

export function drawBlindSealOnCanvas(ctx, size) {
  if (!ctx || !size) return;
  const cx = size * 0.905;
  const cy = size * 0.905;
  const scale = (size * 0.056) / 31;

  const drawPaths = () => {
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([2.4, 2.4]);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.bezierCurveTo(9, -18, 9, -6, 0, -3);
      ctx.bezierCurveTo(-9, -6, -9, -18, 0, -22);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.stroke();
  };

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Subtle recessed disc impression
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 33);
  g.addColorStop(0, 'rgba(110,78,42,0.06)');
  g.addColorStop(0.78, 'rgba(110,78,42,0.03)');
  g.addColorStop(1, 'rgba(110,78,42,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 33, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Recessed shadow pass
  ctx.save();
  ctx.translate(-0.9, -0.9);
  ctx.strokeStyle = 'rgba(72,46,20,0.32)';
  ctx.lineWidth = 1.45;
  drawPaths();
  ctx.restore();

  // Raised parchment highlight pass
  ctx.save();
  ctx.translate(0.9, 0.9);
  ctx.strokeStyle = 'rgba(255,250,235,0.64)';
  ctx.lineWidth = 1.35;
  drawPaths();
  ctx.restore();

  // Central boss dimple
  ctx.fillStyle = 'rgba(72,46,20,0.16)';
  ctx.beginPath();
  ctx.arc(-0.4, -0.4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,250,235,0.38)';
  ctx.beginPath();
  ctx.arc(0.5, 0.5, 2.0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
