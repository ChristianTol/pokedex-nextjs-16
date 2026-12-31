/** Small shapes that several effects draw. */

const TAU = Math.PI * 2;

/** A four-point sparkle with a glow in the middle. */
export function sparkle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  color = "255,255,255",
) {
  if (alpha <= 0.01 || r <= 0.2) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(x, y, 0, x, y, r * 0.55);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * 0.55, 0, TAU);
  c.fill();
  c.fillStyle = `rgba(${color},${alpha})`;
  c.beginPath();
  c.moveTo(x - r, y);
  c.quadraticCurveTo(x - r * 0.1, y - r * 0.1, x, y - r * 0.9);
  c.quadraticCurveTo(x + r * 0.1, y - r * 0.1, x + r, y);
  c.quadraticCurveTo(x + r * 0.1, y + r * 0.1, x, y + r * 0.9);
  c.quadraticCurveTo(x - r * 0.1, y + r * 0.1, x - r, y);
  c.fill();
  c.restore();
}

/**
 * A comic-book starburst: a spiky star that is white in the middle and fades
 * out to `edge`. `spikes` points, `inner` is the depth of the notches (0-1).
 */
export function starburst(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  edge = "255,140,40",
  spikes = 12,
  inner = 0.45,
  rot = 0,
) {
  if (alpha <= 0.01 || r <= 0.5) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(0.45, `rgba(255,235,190,${alpha * 0.9})`);
  g.addColorStop(1, `rgba(${edge},${alpha * 0.2})`);
  c.fillStyle = g;
  c.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * TAU + rot;
    const rr = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

/** Lines that fly out of a point, like speed lines in a comic. */
export function speedLines(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  from: number,
  to: number,
  count: number,
  alpha: number,
  color = "255,255,255",
  seed = 0,
  squash = 1,
) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + Math.sin(i * 12.9898 + seed) * 0.15;
    const lo = from + (to - from) * (0.0 + 0.25 * ((i * 7) % 3));
    const g = c.createLinearGradient(
      x + Math.cos(a) * lo,
      y + Math.sin(a) * lo * squash,
      x + Math.cos(a) * to,
      y + Math.sin(a) * to * squash,
    );
    g.addColorStop(0, `rgba(${color},0)`);
    g.addColorStop(1, `rgba(${color},${alpha})`);
    c.strokeStyle = g;
    c.lineWidth = 1.2 + (i % 3) * 0.8;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * lo, y + Math.sin(a) * lo * squash);
    c.lineTo(x + Math.cos(a) * to, y + Math.sin(a) * to * squash);
    c.stroke();
  }
  c.restore();
}

/**
 * A flash or dimming over the whole scene that fades out toward the edges, so
 * the edge of the canvas never shows as a hard rectangle. `hole` (0-1) leaves
 * the middle clear, for a vignette.
 */
export function softFlash(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  rgb: string,
  alpha: number,
  hole = 0,
) {
  if (alpha <= 0) return;
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(w / 2, h / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${hole ? 0 : alpha})`);
  if (hole) g.addColorStop(hole, `rgba(${rgb},0)`);
  g.addColorStop(hole ? 0.5 + hole / 2 : 0.55, `rgba(${rgb},${alpha * 0.8})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

/**
 * How big a charging ball is compared with its steady growth, so that it
 * seems to be alive: it pulses faster and faster, draws a breath (shrinks),
 * then swells way past its size and bursts at `bang` (seconds).
 */
export function ballBeat(t: number, bang: number, peak = 1.45): number {
  const k = t - bang;
  const pulseAt = (lead: number) => 1 + (0.04 + 0.09 * Math.min(lead / 1.8, 1)) * Math.sin(5 * lead + 3.5 * lead * lead);
  const lead = Math.max(t - (bang - 2.4), 0);
  if (k < -0.5) return pulseAt(lead);
  const held = pulseAt(1.9) * 0.68; // the size after the breath
  if (k < -0.16) {
    const u = (k + 0.5) / 0.34;
    return pulseAt(1.9) * (1 - 0.32 * u * u * (3 - 2 * u));
  }
  if (k < 0) {
    const u = (k + 0.16) / 0.16;
    return held + (peak - held) * u * u;
  }
  return peak;
}

/**
 * Draws the picture of the Pokémon again over the canvas, exactly where it is
 * on the page. What was drawn before this call then seems to be behind the
 * Pokémon, although the canvas lies in front of it. Does nothing when the
 * picture is not (yet) there.
 */
export function redrawSprite(c: CanvasRenderingContext2D, sprite: HTMLElement | null | undefined) {
  const img = sprite?.querySelector("img");
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const cr = c.canvas.getBoundingClientRect();
  const r = img.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  // the picture is contained in its box, as with `object-fit: contain`
  const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
  const dw = img.naturalWidth * k;
  const dh = img.naturalHeight * k;
  c.save();
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = 1;
  c.imageSmoothingEnabled = getComputedStyle(img).imageRendering !== "pixelated";
  c.drawImage(img, r.left - cr.left + (r.width - dw) / 2, r.top - cr.top + (r.height - dh) / 2, dw, dh);
  c.restore();
}
