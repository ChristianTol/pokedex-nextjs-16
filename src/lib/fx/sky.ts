import { sparkle } from "./shapes";

/** Weather and sky that several effects share: snowfall, rain, a coloured dome of sky and stars. */

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** 1 in the middle, falling to 0 within `margin` pixels of the left and right edge. */
const sides = (x: number, w: number, margin: number) => clamp(Math.min(x, w - x) / margin);

/**
 * A dome of colour over the top of the scene. It fades out towards the sides
 * and the bottom, so the edge of the canvas never shows as a hard rectangle.
 */
export function skyDome(c: CanvasRenderingContext2D, w: number, h: number, rgb: string, alpha: number, reach = 0.85) {
  if (alpha <= 0.005) return;
  c.save();
  c.translate(w / 2, 0);
  c.scale(w / 2, h * reach);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.55, `rgba(${rgb},${alpha * 0.75})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1, 0, 2, 1);
  c.restore();
}

/** Snow that drifts down. Flakes appear one by one as `intensity` (0-1) rises. */
export function createSnowfall(w: number, h: number, count = 170) {
  const flakes = Array.from({ length: count }, () => {
    const z = Math.random(); // 0 far away, 1 close by
    return {
      x: rnd(0, 1.3) * w,
      y: Math.random(),
      z,
      vy: rnd(35, 60) + z * 95,
      drift: rnd(8, 34) * (0.5 + z),
      size: 0.7 + z * 1.3,
      // the bigger flakes are six-armed crystals that turn slowly as they fall
      crystal: z > 0.45,
      reach: 3 + z * 5.5,
      rot: rnd(0, TAU),
      spin: rnd(-1.2, 1.2),
      amp: 5 + z * 14,
      freq: rnd(0.8, 2),
      phase: rnd(0, 6),
    };
  });
  return (c: CanvasRenderingContext2D, t: number, intensity: number, bottom = h) => {
    if (intensity <= 0.01) return;
    const span = bottom + 40;
    flakes.forEach((f, i) => {
      if (i / count > intensity) return;
      const y = ((f.y * span + f.vy * t) % span) - 20;
      const x = ((f.x + f.drift * t) % (w * 1.3)) - w * 0.15 + Math.sin(t * f.freq + f.phase) * f.amp;
      const a = (0.3 + 0.6 * f.z) * sides(x, w, w * 0.08) * clamp((bottom - y) / 14) * clamp(y / 10 + 1);
      if (a <= 0.01) return;
      if (f.crystal) {
        const R = f.reach;
        c.save();
        c.translate(x, y);
        c.rotate(f.rot + f.spin * t);
        c.strokeStyle = `rgba(235,246,255,${Math.min(a * 1.15, 1)})`;
        c.lineWidth = 0.6 + f.z * 0.8;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          c.moveTo(0, 0);
          c.lineTo(R, 0);
          // two little branches on every arm
          for (const at of [0.5, 0.78]) {
            c.moveTo(R * at, 0);
            c.lineTo(R * (at + 0.2), R * 0.2);
            c.moveTo(R * at, 0);
            c.lineTo(R * (at + 0.2), -R * 0.2);
          }
          c.rotate(TAU / 6);
        }
        c.stroke();
        c.fillStyle = `rgba(245,250,255,${a * 0.6})`;
        c.beginPath();
        c.arc(0, 0, R * 0.16, 0, TAU);
        c.fill();
        c.restore();
        return;
      }
      c.fillStyle = `rgba(245,250,255,${a})`;
      c.beginPath();
      c.arc(x, y, f.size, 0, TAU);
      c.fill();
    });
  };
}

/** Slanting rain. Drops appear as `intensity` (0-1) rises. */
export function createRain(w: number, h: number, count = 260) {
  const SLANT = 0.26; // sideways pixels per pixel fallen
  const drops = Array.from({ length: count }, () => {
    const z = Math.random();
    return {
      x: rnd(-0.3 * h, w),
      y: Math.random(),
      z,
      vy: rnd(850, 1250) * (0.75 + 0.5 * z),
      len: rnd(11, 24) * (0.6 + 0.7 * z),
    };
  });
  return (c: CanvasRenderingContext2D, t: number, intensity: number, bottom = h) => {
    if (intensity <= 0.01) return;
    const span = bottom + 50;
    const norm = Math.hypot(SLANT, 1);
    c.save();
    c.lineCap = "round";
    drops.forEach((d, i) => {
      if (i / count > intensity) return;
      const y = ((d.y * span + d.vy * t) % span) - 25;
      const x = d.x + y * SLANT;
      const a = (0.2 + 0.4 * d.z) * sides(x, w, w * 0.08) * clamp((bottom - y) / 18) * clamp(y / 14 + 1);
      if (a <= 0.01) return;
      c.strokeStyle = `rgba(190,220,255,${a})`;
      c.lineWidth = 0.7 + d.z * 0.9;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - (SLANT / norm) * d.len, y - (1 / norm) * d.len);
      c.stroke();
    });
    c.restore();
  };
}

/** A night sky of twinkling stars, with a few shooting stars now and then. */
export function createStars(w: number, h: number, floorY: number, unit = 1, count = 150) {
  const stars = Array.from({ length: count }, () => ({
    x: rnd(0.02, 0.98) * w,
    y: floorY * 0.97 * Math.random() ** 1.15,
    size: rnd(0.6, 1.7),
    speed: rnd(1.5, 5),
    phase: rnd(0, 6),
    big: Math.random() < 0.09,
    tone: ["255,255,255", "255,225,245", "225,215,255"][Math.floor(rnd(0, 3))],
  }));
  const shooting = Array.from({ length: 4 }, (_, i) => ({
    born: 0.7 + i * 1.15 + rnd(0, 0.5),
    x: rnd(0.15, 0.85) * w,
    y: rnd(0.05, 0.35) * floorY,
    len: rnd(60, 120) * unit,
  }));
  return (c: CanvasRenderingContext2D, t: number, alpha: number) => {
    if (alpha <= 0.01) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const a = alpha * (0.3 + 0.7 * tw) * sides(s.x, w, w * 0.06);
      if (s.big) sparkle(c, s.x, s.y, (5 + s.size * 3) * unit * (0.6 + 0.4 * tw), a, s.tone);
      else {
        c.fillStyle = `rgba(${s.tone},${a})`;
        c.beginPath();
        c.arc(s.x, s.y, s.size * unit * (0.8 + 0.3 * tw), 0, TAU);
        c.fill();
      }
    }
    c.lineCap = "round";
    for (const m of shooting) {
      const k = (t - m.born) / 0.7;
      if (k < 0 || k > 1) continue;
      const hx = m.x + k * m.len * 2.2;
      const hy = m.y + k * m.len * 1.1;
      const g = c.createLinearGradient(hx, hy, hx - m.len * 0.9, hy - m.len * 0.45);
      g.addColorStop(0, `rgba(255,255,255,${alpha * Math.sin(k * Math.PI)})`);
      g.addColorStop(1, "rgba(255,190,235,0)");
      c.strokeStyle = g;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx - m.len * 0.9, hy - m.len * 0.45);
      c.stroke();
    }
    c.restore();
  };
}
