import type { FxEffect } from "./types";

/**
 * Flying: gusts of wind rush across the hologram, crescents of air slice
 * through it, and feathers whirl down.
 */
const flying: FxEffect = {
  duration: 3.6,
  pace: 1.25,
  create(w, h, { ground: given }) {
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const FLAT = 0.14;
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.15;
    const wind = Math.random() < 0.5 ? 1 : -1; // which way the gusts blow

    // Gusts: long thin streaks that rush through.
    const streaks = Array.from({ length: 34 }, () => ({
      born: rnd(0.1, 2.7),
      y: cy + rnd(-1.7, 1.4) * ground.height,
      len: rnd(70, 190),
      speed: rnd(1000, 1700),
      width: rnd(0.8, 2.2),
      wave: rnd(0, 6),
    }));
    // Crescents of air: they sweep across the Pokémon one after another.
    const slashes = [
      { at: 0.5, dir: 1, tilt: -0.45, y: -0.2 },
      { at: 0.95, dir: -1, tilt: 0.35, y: 0.15 },
      { at: 1.4, dir: 1, tilt: 0.1, y: -0.05 },
    ];
    // Feathers that whirl down through the beam.
    const feathers = Array.from({ length: 18 }, () => ({
      born: rnd(0.5, 2.2),
      x: cx + rnd(-1, 1) * ground.halfWidth * 0.9,
      top: cy - ground.height * rnd(1.1, 2.2),
      fall: rnd(1.5, 2.3),
      len: rnd(9, 17),
      sway: rnd(14, 34),
      phase: rnd(0, 6),
      turn: rnd(2, 5),
      tone: Math.random() < 0.5 ? "255,255,255" : "205,232,255",
    }));

    function crescent(c: CanvasRenderingContext2D, L: number, W: number) {
      // tips at (0, ±L), bulging forwards (+x)
      c.beginPath();
      c.moveTo(0, -L);
      c.quadraticCurveTo(W * 2, 0, 0, L);
      c.quadraticCurveTo(W * 0.35, 0, 0, -L);
      c.closePath();
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 3.0) / 0.6);

      // Ground: rings of wind that spread over the disc.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      for (let i = 0; i < 3; i++) {
        const k = clamp((t - 0.25 - i * 0.45) / 1.0);
        if (k <= 0 || k >= 1) continue;
        c.strokeStyle = `rgba(205,240,255,${0.55 * (1 - k)})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(0, 0, ground.halfWidth * (0.25 + 0.9 * k), ground.halfWidth * (0.25 + 0.9 * k) * FLAT, 0, 0, 7);
        c.stroke();
      }
      c.restore();

      // Gusts.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (const s of streaks) {
        const age = t - s.born;
        const life = (w + s.len * 2) / s.speed;
        if (age < 0 || age > life) continue;
        const head = wind > 0 ? -s.len + s.speed * age : w + s.len - s.speed * age;
        const y = s.y + Math.sin(age * 9 + s.wave) * 3;
        const g = c.createLinearGradient(head, 0, head - wind * s.len, 0);
        g.addColorStop(0, `rgba(235,250,255,${0.7 * fade})`);
        g.addColorStop(1, "rgba(160,215,255,0)");
        c.strokeStyle = g;
        c.lineWidth = s.width;
        c.beginPath();
        c.moveTo(head, y);
        c.lineTo(head - wind * s.len, y + Math.sin(age * 9 + s.wave + 1) * 2);
        c.stroke();
      }
      c.restore();

      // Crescents of air.
      c.save();
      c.globalCompositeOperation = "lighter";
      const L = ground.height * 0.8;
      const W = ground.height * 0.28;
      const span = ground.halfWidth * 1.7;
      for (const s of slashes) {
        const k = clamp((t - s.at) / 0.5);
        if (k <= 0 || k >= 1) continue;
        const travel = 1 - (1 - k) ** 2.2; // quick start, slows down
        const alpha = Math.sin(k * Math.PI) ** 0.7 * fade;
        // afterimages trail behind the blade
        for (let i = 5; i >= 0; i--) {
          const kk = Math.max(travel - i * 0.045, 0);
          const x = cx + s.dir * (-span + 2 * span * kk);
          const y = cy + s.y * ground.height;
          c.save();
          c.translate(x, y);
          c.rotate(s.tilt);
          c.scale(s.dir, 1);
          const a = alpha * (i === 0 ? 1 : 0.32 * (1 - i / 6));
          const g = c.createLinearGradient(-W, 0, W * 1.6, 0);
          g.addColorStop(0, "rgba(120,200,255,0)");
          g.addColorStop(0.7, `rgba(190,232,255,${0.7 * a})`);
          g.addColorStop(1, `rgba(255,255,255,${a})`);
          c.fillStyle = g;
          crescent(c, L, W);
          c.fill();
          if (i === 0) {
            c.strokeStyle = `rgba(255,255,255,${0.9 * a})`;
            c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(0, -L);
            c.quadraticCurveTo(W * 2, 0, 0, L);
            c.stroke();
          }
          c.restore();
        }
      }
      c.restore();

      // Feathers.
      for (const f of feathers) {
        const age = (t - f.born) / f.fall;
        if (age < 0 || age > 1) continue;
        const x = f.x + Math.sin(age * f.turn + f.phase) * f.sway;
        const y = f.top + age * (ground.y - f.top - ground.height * 0.2);
        const squash = Math.abs(Math.cos(age * f.turn * 1.3 + f.phase)); // it turns over as it falls
        const a = Math.sin(Math.min(age * 6, 1) * Math.PI * 0.5) * (1 - clamp((age - 0.8) / 0.2)) * fade;
        c.save();
        c.translate(x, y);
        c.rotate(Math.sin(age * f.turn + f.phase) * 0.8 + 0.6);
        c.scale(0.35 + 0.65 * squash, 1);
        c.globalAlpha = a;
        c.fillStyle = `rgb(${f.tone})`;
        c.beginPath();
        c.moveTo(0, -f.len);
        c.quadraticCurveTo(f.len * 0.5, -f.len * 0.1, 0, f.len * 0.9);
        c.quadraticCurveTo(-f.len * 0.5, -f.len * 0.1, 0, -f.len);
        c.fill();
        c.strokeStyle = "rgba(140,190,235,0.9)";
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(0, -f.len);
        c.lineTo(0, f.len * 1.15);
        c.stroke();
        c.restore();
      }
    };
  },
};

export default flying;
