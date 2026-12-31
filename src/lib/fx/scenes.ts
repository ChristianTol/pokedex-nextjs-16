import { sparkle, softFlash } from "./shapes";
import { createStars, skyDome } from "./sky";
import type { FxEffect, FxParts } from "./types";

/**
 * Scenes: a sky and some weather or atmosphere for an effect, drawn behind and
 * in front of it. `withScene` wraps an effect, so the effect itself does not
 * have to change. Everything fades in at the start and out at the end.
 */

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
/** 1 in the middle, falling to 0 within `margin` pixels of the left and right edge. */
const sides = (x: number, w: number, margin: number) => clamp(Math.min(x, w - x) / margin);
/** Wraps a position into 0..span, also for negative numbers. */
const wrap = (v: number, span: number) => ((v % span) + span) % span;

type Ground = NonNullable<FxParts["ground"]>;
type Layer = (c: CanvasRenderingContext2D, t: number, env: number) => void;
type Scene = { back?: Layer; front?: Layer };
type Make = (w: number, h: number, g: Ground, parts: FxParts, duration: number) => Scene;

export type SceneKind =
  | "fire"
  | "electric"
  | "grass"
  | "psychic"
  | "dark"
  | "ground"
  | "rock"
  | "normal"
  | "bug";

function glowDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) {
  if (a <= 0.01) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** A soft bank of fog or dust along the ground that drifts sideways. */
function fogBanks(w: number, g: Ground, rgb: string, count: number, alpha: number, unit: number) {
  const banks = Array.from({ length: count }, () => ({
    x: rnd(0, 1.4) * w,
    v: rnd(8, 26) * (Math.random() < 0.5 ? -1 : 1),
    r: rnd(60, 130) * unit,
    dy: rnd(-26, 8) * unit,
  }));
  return (c: CanvasRenderingContext2D, t: number, env: number) => {
    c.globalCompositeOperation = "source-over";
    for (const b of banks) {
      const x = wrap(b.x + b.v * t, w * 1.4) - w * 0.2;
      const y = g.y + b.dy;
      const k = alpha * env * sides(x, w, w * 0.15);
      if (k <= 0.005) continue;
      c.save();
      c.translate(x, y);
      c.scale(1, 0.38);
      glowDot(c, 0, 0, b.r, rgb, k);
      c.restore();
    }
  };
}

/**
 * Erases what has been drawn so far towards the edges of the canvas, so that
 * nothing is cut off in a hard line there. Only for a layer drawn first.
 */
function featherEdges(c: CanvasRenderingContext2D, w: number, h: number, mx: number, my: number) {
  c.save();
  c.globalCompositeOperation = "destination-out";
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [0, 0, mx, 0, 0, 0, mx, h],
    [w, 0, w - mx, 0, w - mx, 0, mx, h],
    [0, 0, 0, my, 0, 0, w, my],
    [0, h, 0, h - my, 0, h - my, w, my],
  ] as const) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(rx, ry, rw, rh);
  }
  c.restore();
}

function makeBolt(x0: number, y0: number, y1: number, jitter: number) {
  const main: [number, number][] = [[x0, y0]];
  const n = 16;
  let x = x0;
  for (let i = 1; i <= n; i++) {
    x += rnd(-jitter, jitter);
    main.push([x, y0 + ((y1 - y0) * i) / n]);
  }
  const branches = [4, 9].map((at) => {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const pts: [number, number][] = [main[at]];
    let bx = main[at][0];
    let by = main[at][1];
    for (let i = 0; i < 5; i++) {
      bx += dir * rnd(0.3, 1) * jitter;
      by += ((y1 - y0) / n) * rnd(0.7, 1.2);
      pts.push([bx, by]);
    }
    return pts;
  });
  return [main, ...branches];
}

function strokePath(c: CanvasRenderingContext2D, pts: [number, number][]) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

/** Rocks falling out of the sky, and a haze of dust and gravel: used for Ground and Rock. */
function debris(opts: {
  sky: string;
  glow: string;
  dust: string;
  rock: string;
  rim: string;
  rocks: number;
  gravel: number;
  streaks: boolean;
}): Make {
  return (w, h, g, parts, duration) => {
    const unit = Math.max(g.height / 110, 0.7);
    const fog = fogBanks(w, g, opts.dust, 9, 0.2, unit);
    const grit = Array.from({ length: opts.gravel }, () => ({
      x: rnd(-0.1, 1.1) * w,
      y: Math.random(),
      v: opts.streaks ? rnd(260, 520) : rnd(25, 70),
      drift: opts.streaks ? rnd(-90, -30) : rnd(-20, 20),
      size: rnd(0.8, 2.2),
      ph: rnd(0, 6),
    }));
    const rocks = Array.from({ length: opts.rocks }, (_, i) => ({
      at: 0.4 + ((i + rnd(0, 0.7)) / opts.rocks) * (duration * 0.72),
      x: g.x + rnd(-1.15, 1.15) * g.halfWidth,
      size: rnd(7, 15) * unit,
      vy: rnd(620, 900),
      spin: rnd(-6, 6),
      seed: rnd(0, 6),
      land: g.y + rnd(-5, 9),
      thumped: false,
    }));
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, opts.sky, 0.5 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        skyDome(c, w, h, opts.glow, 0.1 * env, 0.5);
      },
      front(c, t, env) {
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1;
        fog(c, t, env);
        // dust and gravel in the air
        const span = g.y + 30;
        c.lineCap = "round";
        for (const p of grit) {
          const y = wrap(p.y * span + p.v * t, span) - 15;
          const x = p.x + p.drift * t + Math.sin(t * 1.4 + p.ph) * (opts.streaks ? 0 : 12);
          const a = 0.55 * env * sides(x, w, w * 0.08) * clamp((g.y - y) / 16);
          if (a <= 0.01) continue;
          if (opts.streaks) {
            c.strokeStyle = `rgba(${opts.rim},${a})`;
            c.lineWidth = p.size;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + 3, y - 9);
            c.stroke();
          } else {
            c.fillStyle = `rgba(${opts.dust},${a * 0.9})`;
            c.beginPath();
            c.arc(x, y, p.size, 0, TAU);
            c.fill();
          }
        }
        // rocks that crash down, and the dust they raise
        for (const r of rocks) {
          const age = t - r.at;
          if (age < 0) continue;
          const y = -r.size + r.vy * age;
          if (y < r.land) {
            c.save();
            c.translate(r.x, y);
            c.rotate(r.seed + r.spin * age);
            c.fillStyle = `rgba(${opts.rock},${env})`;
            c.beginPath();
            c.moveTo(-r.size, -r.size * 0.3);
            c.lineTo(-r.size * 0.25, -r.size);
            c.lineTo(r.size, -r.size * 0.5);
            c.lineTo(r.size * 0.8, r.size * 0.6);
            c.lineTo(-r.size * 0.5, r.size * 0.8);
            c.closePath();
            c.fill();
            c.strokeStyle = `rgba(${opts.rim},${0.6 * env})`;
            c.lineWidth = 1.2;
            c.stroke();
            c.restore();
            continue;
          }
          if (!r.thumped) {
            r.thumped = true;
            parts.stage?.animate(
              [0, -4, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
              300,
            );
          }
          const k = (age - (r.land + r.size) / r.vy) / 0.9;
          if (k < 0 || k > 1) continue;
          for (let i = 0; i < 4; i++) {
            const dx = (i - 1.5) * r.size * (0.8 + 1.6 * k);
            glowDot(c, r.x + dx, r.land - 4 - k * 16 * unit, r.size * (1 + 1.6 * k), opts.dust, 0.32 * (1 - k) * env);
          }
        }
      },
    };
  };
}

const SCENES: Record<SceneKind, Make> = {
  // A glowing red sky, with embers drifting up from the ground.
  fire(w, h, g) {
    const unit = Math.max(g.height / 110, 0.7);
    const embers = Array.from({ length: 100 }, () => ({
      x: rnd(0, w),
      y: Math.random(),
      v: rnd(40, 120),
      sway: rnd(8, 26),
      size: rnd(0.8, 2.4) * Math.min(unit, 1.4),
      ph: rnd(0, 6),
    }));
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, "30,2,0", 0.45 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        skyDome(c, w, h, "255,85,15", 0.3 * env, 0.95);
        skyDome(c, w, h, "255,150,40", 0.14 * env * (0.85 + 0.15 * Math.sin(t * 7)), 0.45);
        c.save();
        c.translate(g.x, g.y);
        c.scale(1, 0.45);
        glowDot(c, 0, 0, w * 0.55, "255,110,30", 0.26 * env);
        c.restore();
      },
      front(c, t, env) {
        c.globalCompositeOperation = "lighter";
        const span = g.y + 20;
        for (const e of embers) {
          const y = wrap(e.y * span - e.v * t, span);
          const x = e.x + Math.sin(t * 1.5 + e.ph) * e.sway;
          const a = env * sides(x, w, w * 0.06) * clamp(y / (span * 0.3)) * (0.55 + 0.45 * Math.sin(t * 9 + e.ph));
          if (a <= 0.02) continue;
          glowDot(c, x, y, e.size * 4, "255,120,30", a * 0.4);
          c.fillStyle = `rgba(255,225,150,${a})`;
          c.beginPath();
          c.arc(x, y, e.size, 0, TAU);
          c.fill();
        }
      },
    };
  },

  // A storm: a dark sky and bolts of lightning that light up the whole scene.
  electric(w, h, g, parts, duration) {
    const unit = Math.max(g.height / 110, 0.7);
    const strikes = [0.5, 1.4, 2.2]
      .filter((at) => at < duration - 0.3)
      .map((at) => ({
        at: at + rnd(-0.1, 0.1),
        bolt: makeBolt(rnd(0.15, 0.85) * w, 0, g.y - 4, 24 * unit).slice(0, 1),
        thumped: false,
      }));
    /** How bright a strike is: a double flash that dies away. */
    const flash = (k: number) => (k < 0 || k > 0.5 ? 0 : k < 0.07 ? 1 : k < 0.13 ? 0.15 : k < 0.2 ? 0.85 : (1 - (k - 0.2) / 0.3) * 0.5);
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, "5,8,28", 0.4 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        c.lineJoin = "round";
        for (const s of strikes) {
          const a = flash(t - s.at) * env;
          if (a <= 0.01) continue;
          if (!s.thumped) {
            s.thumped = true;
            parts.stage?.animate(
              [0, -3, 3, -2, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
              260,
            );
          }
          for (const pts of s.bolt) {
            c.strokeStyle = `rgba(110,150,255,${0.25 * a})`;
            c.lineWidth = 6 * unit;
            strokePath(c, pts);
            c.strokeStyle = `rgba(235,242,255,${0.85 * a})`;
            c.lineWidth = 1.8;
            strokePath(c, pts);
          }
        }
      },
      front(c, t, env) {
        let a = 0;
        for (const s of strikes) a = Math.max(a, flash(t - s.at));
        softFlash(c, w, h, "200,215,255", 0.14 * a * env);
      },
    };
  },

  // Sunlight falling through leaves, with pollen floating and leaves coming down.
  grass(w, h, g) {
    const unit = Math.max(g.height / 110, 0.7);
    const rays = Array.from({ length: 5 }, (_, i) => ({
      x: (0.12 + i * 0.19) * w + rnd(-20, 20),
      width: rnd(0.05, 0.1) * w,
      lean: rnd(0.12, 0.3),
      ph: rnd(0, 6),
    }));
    const pollen = Array.from({ length: 60 }, () => ({
      x: rnd(0, w),
      y: rnd(0, 1),
      v: rnd(4, 14),
      ph: rnd(0, 6),
      size: rnd(0.8, 2.2),
    }));
    const tones = ["96,190,70", "70,160,60", "140,205,80", "190,200,70"];
    const leaves = Array.from({ length: 18 }, () => ({
      x: rnd(0, w),
      y: Math.random(),
      v: rnd(35, 75),
      f: rnd(0.8, 1.8),
      ph: rnd(0, 6),
      spin: rnd(-2, 2),
      len: rnd(5, 9) * Math.min(unit, 1.5),
      tone: tones[Math.floor(rnd(0, tones.length))],
    }));
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, "10,50,20", 0.4 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        skyDome(c, w, h, "150,235,110", 0.2 * env, 0.8);
        // shafts of sunlight
        for (const r of rays) {
          const a = 0.2 * env * (0.65 + 0.35 * Math.sin(t * 0.9 + r.ph));
          const bx = r.x + r.lean * g.y;
          const grad = c.createLinearGradient(r.x, 0, bx, g.y);
          grad.addColorStop(0, `rgba(235,255,170,${a})`);
          grad.addColorStop(1, "rgba(235,255,170,0)");
          for (const [k, m] of [[1, 0.4], [0.55, 0.7]] as const) {
            c.fillStyle = grad;
            c.globalAlpha = m;
            c.beginPath();
            c.moveTo(r.x - r.width * 0.3 * k, 0);
            c.lineTo(r.x + r.width * 0.3 * k, 0);
            c.lineTo(bx + r.width * k, g.y);
            c.lineTo(bx - r.width * k, g.y);
            c.closePath();
            c.fill();
          }
          c.globalAlpha = 1;
        }
      },
      front(c, t, env) {
        c.globalCompositeOperation = "lighter";
        for (const p of pollen) {
          const y = wrap(p.y * g.y - p.v * t, g.y);
          const x = p.x + Math.sin(t * 0.8 + p.ph) * 20;
          const a = env * 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + p.ph)) * sides(x, w, w * 0.06);
          glowDot(c, x, y, p.size * 3.5, "255,250,170", a * 0.45);
          c.fillStyle = `rgba(255,252,200,${a})`;
          c.beginPath();
          c.arc(x, y, p.size * 0.8, 0, TAU);
          c.fill();
        }
        c.globalCompositeOperation = "source-over";
        const span = g.y + 30;
        for (const l of leaves) {
          const y = wrap(l.y * span + l.v * t, span) - 15;
          const x = l.x + Math.sin(t * l.f + l.ph) * 40;
          const a = env * sides(x, w, w * 0.06) * clamp((g.y - y) / 14);
          if (a <= 0.02) continue;
          c.save();
          c.translate(x, y);
          c.rotate(Math.sin(t * l.f + l.ph) * 0.9 + l.spin * 0.2 * t);
          c.scale(0.5 + 0.5 * Math.abs(Math.cos(t * l.f * 1.3 + l.ph)), 1);
          c.globalAlpha = a;
          c.fillStyle = `rgb(${l.tone})`;
          c.beginPath();
          c.moveTo(0, -l.len);
          c.quadraticCurveTo(l.len * 0.7, -l.len * 0.1, 0, l.len);
          c.quadraticCurveTo(-l.len * 0.7, -l.len * 0.1, 0, -l.len);
          c.fill();
          c.strokeStyle = "rgba(25,80,25,0.7)";
          c.lineWidth = 0.8;
          c.beginPath();
          c.moveTo(0, -l.len);
          c.lineTo(0, l.len);
          c.stroke();
          c.restore();
        }
        c.globalAlpha = 1;
      },
    };
  },

  // A cosmic sky: purple depths, nebulae and stars.
  psychic(w, h, g) {
    const unit = Math.max(g.height / 110, 0.7);
    const stars = createStars(w, h, g.y, unit, 120);
    const nebulae = Array.from({ length: 4 }, (_, i) => ({
      x: (0.15 + i * 0.23) * w,
      y: rnd(0.15, 0.55) * g.y,
      r: rnd(0.35, 0.6) * w,
      rgb: i % 2 ? "255,90,200" : "110,90,255",
      f: rnd(0.2, 0.5),
      ph: rnd(0, 6),
    }));
    const motes = Array.from({ length: 36 }, () => ({
      x: rnd(0, w),
      y: Math.random(),
      v: rnd(10, 30),
      ph: rnd(0, 6),
      size: rnd(3, 7) * unit,
      tone: Math.random() < 0.5 ? "255,190,240" : "190,210,255",
    }));
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, "30,8,70", 0.55 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        for (const n of nebulae) {
          c.save();
          c.translate(n.x + Math.sin(t * n.f + n.ph) * 20, n.y);
          c.scale(1, 0.5);
          glowDot(c, 0, 0, n.r, n.rgb, 0.16 * env * (0.8 + 0.2 * Math.sin(t * 0.8 + n.ph)));
          c.restore();
        }
        stars(c, t, env);
      },
      front(c, t, env) {
        c.globalCompositeOperation = "lighter";
        for (const m of motes) {
          const y = wrap(m.y * g.y - m.v * t, g.y);
          const x = m.x + Math.sin(t * 0.7 + m.ph) * 16;
          const tw = 0.5 + 0.5 * Math.sin(t * 3 + m.ph);
          sparkle(c, x, y, m.size * (0.6 + 0.5 * tw), env * 0.7 * tw * sides(x, w, w * 0.06), m.tone);
        }
      },
    };
  },

  // The dark closes in: a vignette that breathes with the pulses, shadow mist rolling in from the edges,
  // violet lightning from above (and smaller flashes from the sides) and drifting shadows along the sides, and eyes that blink.
  dark(w, h, g) {
    const unit = Math.max(g.height / 110, 0.7);
    const START = 3.2; // the first pulse of the effect (see dark.ts); two more follow
    /** 0..1+: how hard the pulses are hitting now. */
    const beat = (t: number) => [0, 0.65, 1.3].reduce((s, d) => (t > START + d ? s + Math.exp(-(t - START - d) * 3.2) : s), 0);
    const mist = Array.from({ length: 10 }, (_, i) => ({
      side: i % 2 ? 1 : -1,
      y: rnd(0.1, 1) * g.y,
      r: rnd(60, 115) * unit,
      speed: rnd(0.12, 0.2),
      ph: rnd(0, 1),
      travel: rnd(0.2, 0.32) * w,
    }));
    // violet lightning that strikes down from above, in a few variants per bolt
    const bolts = Array.from({ length: 3 }, () => ({
      variants: Array.from({ length: 4 }, () => makeBolt(rnd(0.12, 0.88) * w, 0, g.y * 0.8, 17 * unit)),
      cycle: rnd(3.4, 4.6),
      off: rnd(0, 4),
    }));
    // and now and then a smaller flash from the side, further apart
    const sideBolts = Array.from({ length: 3 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const pts: [number, number][] = [[0, 0]];
      let x = 0;
      let y = 0;
      for (let k = 0; k < 7; k++) {
        x += rnd(0.04, 0.09) * w;
        y += rnd(-16, 16) * unit;
        pts.push([x, y]);
      }
      return { side, y0: rnd(0.2, 0.9) * g.y, pts, cycle: rnd(3.4, 4.6), off: rnd(0, 4) };
    });
    const shades = Array.from({ length: 6 }, (_, i) => ({
      side: i % 2 ? 1 : -1,
      y: rnd(0.15, 0.9) * g.y,
      r: rnd(40, 70) * unit,
      f: rnd(0.3, 0.7),
      ph: rnd(0, 6),
    }));
    const eyes = Array.from({ length: 6 }, (_, i) => ({
      x: (i % 2 ? 1 - rnd(0.04, 0.16) : rnd(0.04, 0.16)) * w,
      y: rnd(0.15, 0.7) * g.y,
      gap: rnd(5, 8) * unit,
      at: rnd(0.4, 2.4),
      cycle: rnd(1.6, 2.6),
    }));
    return {
      back(c, t, env) {
        const b = Math.min(beat(t), 1.4);
        // no lightning once the shock waves start
        const calm = 1 - clamp((t - (START - 0.4)) / 0.3);
        c.globalCompositeOperation = "source-over";
        // a vignette that gets thicker with every pulse and then draws back
        softFlash(c, w, h, "0,0,8", (0.4 + 0.22 * b) * env, 0.25 - 0.06 * Math.min(b, 1));
        // shadow mist that rolls in from both edges and thins out before it reaches the middle
        for (const m of mist) {
          const k = (t * m.speed + m.ph) % 1;
          const x = (m.side < 0 ? 0 : w) - m.side * m.travel * k;
          const a = Math.sin(k * Math.PI) * env * (0.5 + 0.2 * b);
          c.save();
          c.translate(x, m.y);
          c.scale(1, 0.8);
          glowDot(c, 0, 0, m.r * (1 + 0.15 * b), "6,0,16", a);
          c.restore();
        }
        // drifting shadows along the sides: vague dark shapes that slowly change form
        for (const s of shades) {
          const x = (s.side < 0 ? 0 : w) - s.side * (14 * unit + Math.sin(t * s.f + s.ph) * 26 * unit);
          const y = s.y + Math.sin(t * s.f * 0.8 + s.ph * 2) * 30 * unit;
          for (let i = 0; i < 3; i++) {
            const px = x - s.side * Math.sin(t * s.f * 1.3 + i * 2 + s.ph) * s.r * 0.5;
            const py = y + Math.cos(t * s.f * 1.1 + i * 3 + s.ph) * s.r * 0.6;
            glowDot(c, px, py, s.r * (0.7 + 0.2 * i), "4,0,12", 0.3 * env);
          }
        }
        // violet lightning that strikes down from above, brighter when a pulse hits
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        c.lineJoin = "round";
        for (const bolt of bolts) {
          if (calm <= 0) break;
          const n = (t + bolt.off) / bolt.cycle;
          const u = (n % 1) * bolt.cycle / 1.1;
          if (u >= 1) continue;
          const paths = bolt.variants[Math.floor(n) % bolt.variants.length];
          const main = paths[0];
          const reach = Math.floor(ease(u * 4) * (main.length - 1));
          if (reach < 1) continue;
          const a = (u < 0.25 ? 1 : (1 - (u - 0.25) / 0.75) ** 1.4) * env * calm * (0.7 + 0.5 * b);
          for (const [wide, rgb, al] of [[8, "140,60,255", 0.25], [1.8, "235,195,255", 0.95]] as const) {
            c.strokeStyle = `rgba(${rgb},${al * a})`;
            c.lineWidth = wide * Math.min(unit, 1.4);
            for (const pts of paths) {
              const start = main.indexOf(pts[0]);
              if (reach < start) continue;
              strokePath(c, pts === main ? main.slice(0, reach + 1) : pts.slice(0, Math.max(2, Math.ceil(((reach - start) / (main.length - 1 - start)) * pts.length))));
            }
          }
        }
        for (const sb of sideBolts) {
          if (calm <= 0) break;
          const u = ((t + sb.off) % sb.cycle) / 1.2;
          if (u >= 1) continue;
          const reach = Math.floor(ease(u * 3.5) * (sb.pts.length - 1));
          if (reach < 1) continue;
          const a = (u < 0.2 ? 1 : (1 - (u - 0.2) / 0.8) ** 1.4) * env * calm * (0.5 + 0.4 * b);
          const x0 = sb.side < 0 ? 0 : w;
          for (const [wide, rgb, al] of [[6, "140,60,255", 0.22], [1.5, "235,195,255", 0.85]] as const) {
            c.strokeStyle = `rgba(${rgb},${al * a})`;
            c.lineWidth = wide * Math.min(unit, 1.4);
            strokePath(c, sb.pts.slice(0, reach + 1).map(([px, py]) => [x0 - sb.side * px, sb.y0 + py] as [number, number]));
          }
        }
        c.globalCompositeOperation = "source-over";
        // nothing may end in a hard line at the edge of the canvas
        featherEdges(c, w, h, w * 0.16, h * 0.12);
      },
      front(c, t, env) {
        c.globalCompositeOperation = "lighter";
        for (const e of eyes) {
          const age = t - e.at;
          if (age < 0) continue;
          const ph = (age / e.cycle) % 1;
          const open = Math.sin(clamp(ph / 0.85) * Math.PI) ** 0.6 * (ph < 0.85 ? 1 : 0);
          const a = open * env * 0.9;
          if (a <= 0.02) continue;
          for (const s of [-1, 1]) {
            const x = e.x + s * e.gap;
            glowDot(c, x, e.y, e.gap * 2.4, "255,40,90", a * 0.4);
            c.fillStyle = `rgba(255,90,120,${a})`;
            c.beginPath();
            c.ellipse(x, e.y, e.gap * 0.55, e.gap * 0.28 * open, s * -0.25, 0, TAU);
            c.fill();
          }
        }
      },
    };
  },

  ground: debris({
    sky: "95,62,30",
    glow: "255,170,80",
    dust: "165,120,75",
    rock: "70,48,30",
    rim: "200,150,100",
    rocks: 6,
    gravel: 80,
    streaks: false,
  }),

  rock: debris({
    sky: "40,42,58",
    glow: "170,180,210",
    dust: "150,150,165",
    rock: "62,64,78",
    rim: "190,195,215",
    rocks: 7,
    gravel: 90,
    streaks: true,
  }),

  // A warm, bright space with rings of light that pulse out and sparkles floating up.
  normal(w, h, g) {
    const unit = Math.max(g.height / 110, 0.7);
    const motes = Array.from({ length: 40 }, () => ({
      x: rnd(0, w),
      y: Math.random(),
      v: rnd(14, 40),
      ph: rnd(0, 6),
      size: rnd(3, 8) * unit,
    }));
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, "40,25,10", 0.35 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        skyDome(c, w, h, "255,215,150", 0.2 * env, 0.9);
      },
      front(c, t, env) {
        c.globalCompositeOperation = "lighter";
        for (const m of motes) {
          const y = wrap(m.y * g.y - m.v * t, g.y);
          const x = m.x + Math.sin(t + m.ph) * 12;
          const tw = 0.5 + 0.5 * Math.sin(t * 4 + m.ph);
          sparkle(c, x, y, m.size * (0.5 + 0.6 * tw), env * 0.7 * tw * sides(x, w, w * 0.06), "255,238,200");
        }
      },
    };
  },

  // A forest at night: fireflies blink, spores drift up and green mist hangs over the ground.
  bug(w, h, g) {
    const unit = Math.max(g.height / 110, 0.7);
    const fog = fogBanks(w, g, "90,170,90", 7, 0.14, unit);
    const flies = Array.from({ length: 34 }, () => ({
      x: rnd(0, w),
      y: rnd(0.1, 1) * g.y,
      ax: rnd(14, 50),
      ay: rnd(8, 26),
      f: rnd(0.4, 1.1),
      ph: rnd(0, 6),
      blink: rnd(1, 2.6),
    }));
    const spores = Array.from({ length: 60 }, () => ({
      x: rnd(0, w),
      y: Math.random(),
      v: rnd(6, 20),
      ph: rnd(0, 6),
      size: rnd(0.7, 1.8),
    }));
    return {
      back(c, t, env) {
        c.globalCompositeOperation = "source-over";
        skyDome(c, w, h, "6,28,12", 0.55 * env, 0.95);
        c.globalCompositeOperation = "lighter";
        skyDome(c, w, h, "110,220,110", 0.1 * env, 0.7);
      },
      front(c, t, env) {
        fog(c, t, env);
        c.globalCompositeOperation = "lighter";
        for (const s of spores) {
          const y = wrap(s.y * g.y - s.v * t, g.y);
          const x = s.x + Math.sin(t * 0.6 + s.ph) * 14;
          c.fillStyle = `rgba(200,255,190,${0.45 * env * sides(x, w, w * 0.06)})`;
          c.beginPath();
          c.arc(x, y, s.size, 0, TAU);
          c.fill();
        }
        for (const f of flies) {
          const x = f.x + Math.sin(t * f.f + f.ph) * f.ax;
          const y = f.y + Math.sin(t * f.f * 1.6 + f.ph * 2) * f.ay;
          const on = Math.max(0, Math.sin((t / f.blink + f.ph) * TAU)) ** 1.5;
          const a = env * (0.15 + 0.85 * on) * sides(x, w, w * 0.05);
          glowDot(c, x, y, 13 * unit, "200,255,110", a * 0.5);
          c.fillStyle = `rgba(245,255,190,${a})`;
          c.beginPath();
          c.arc(x, y, 1.8 * Math.min(unit, 1.4), 0, TAU);
          c.fill();
        }
      },
    };
  },
};

/**
 * The scenes whose whole picture (also what the effect itself draws) is faded out at the edges of the canvas.
 * Their sky is strongest at the top, which would end in a hard line there.
 */
const FEATHER = new Map<SceneKind, [number, number]>([
  ["psychic", [0.14, 0.12]],
  ["ground", [0.2, 0.16]], // dust and rubble reach far out
  ["rock", [0.2, 0.16]],
  ["fire", [0.14, 0.12]],
  ["electric", [0.14, 0.12]],
  ["grass", [0.14, 0.12]],
  ["bug", [0.14, 0.12]],
  ["normal", [0.14, 0.12]],
]);

/** How strongly a scene shows; the rest are at full strength. */
/** When a scene fades out, in seconds (from, to); the others fade over the last 0.9 s. */
const OUT: Partial<Record<SceneKind, [number, number]>> = { fire: [4.0, 7.2], dark: [4.6, 6.2] };

const STRENGTH: Partial<Record<SceneKind, number>> = { fire: 0.45, bug: 0.45, psychic: 0.45, grass: 0.65 };

/** An effect with a scene behind and in front of it. */
export function withScene(effect: FxEffect, kind: SceneKind): FxEffect {
  return {
    ...effect,
    create(w, h, parts) {
      const inner = effect.create(w, h, parts);
      // the same ground that the effects use when there is none
      const ground = parts.ground ?? { x: w / 2, y: h * 0.82, halfWidth: w * 0.3, height: h * 0.6 };
      const D = effect.duration;
      const scene = SCENES[kind](w, h, ground, parts, D);
      return (c, t) => {
        const [from, to] = OUT[kind] ?? [D - 0.9, D];
        const env = ease(t / 0.7) * (1 - clamp((t - from) / (to - from))) * (STRENGTH[kind] ?? 1);
        c.save();
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1;
        scene.back?.(c, t, env);
        c.restore();
        inner(c, t);
        c.save();
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1;
        scene.front?.(c, t, env);
        c.restore();
        // everything of this effect fades out towards the edges of the canvas, so no square shows next to the name and the text
        const feather = FEATHER.get(kind);
        if (feather) featherEdges(c, w, h, w * feather[0], h * feather[1]);
      };
    },
  };
}
