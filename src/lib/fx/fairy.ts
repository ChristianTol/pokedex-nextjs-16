import { sparkle } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Fairy: Moonblast. A moon grows in the sky above the Pokémon and pours down a
 * cone of pink light full of glitter, stars and floating hearts, and with a
 * last flash the moon bursts into rings and a shower of stars.
 */
const fairy: FxEffect = {
  duration: 4.4,
  pace: 1.25,
  create(w, h, { sprite, ground: given }) {
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
    const TAU = Math.PI * 2;
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.1;
    const unit = Math.max(ground.height / 110, 0.75);
    const moonY = Math.max(24, ground.y - ground.height * 3.1);
    const moonR = ground.height * 0.34;
    const BURST = 2.9;

    const glitter = Array.from({ length: 150 }, () => ({
      born: rnd(0.5, 3.0),
      life: rnd(0.9, 1.6),
      frac: rnd(-1, 1), // across the cone
      size: rnd(1.4, 3.2) * unit,
      star: Math.random() < 0.18,
      tw: rnd(8, 20),
      phase: rnd(0, 6),
      tone: ["255,255,255", "255,190,230", "230,200,255"][Math.floor(rnd(0, 3))],
    }));
    const hearts = Array.from({ length: 11 }, () => ({
      born: rnd(0.9, 3.0),
      x: ground.x + rnd(-0.8, 0.8) * ground.halfWidth,
      rise: rnd(0.9, 1.9) * ground.height,
      size: rnd(5, 9) * unit,
      sway: rnd(0, 6),
    }));
    const shower = Array.from({ length: 120 }, () => ({
      a: rnd(0, TAU),
      v: rnd(90, 330) * unit,
      size: rnd(4, 11) * unit,
      tone: Math.random() < 0.5 ? "255,255,255" : "255,175,225",
    }));

    function heart(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
      c.beginPath();
      c.moveTo(x, y + s * 0.9);
      c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.3);
      c.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
      c.fill();
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 3.7) / 0.7);
      const appear = ease((t - 0.1) / 0.8);
      const moonFade = t < BURST ? 1 : 1 - clamp((t - BURST) / 0.5);
      const mr = moonR * appear * (t > BURST ? 1 + 0.6 * clamp((t - BURST) / 0.2) : 1);
      const lightK = appear * moonFade * (0.75 + 0.25 * Math.sin(t * 6));

      // The Pokémon is bathed in pink light.
      if (sprite) {
        const g = clamp((t - 0.7) / 0.5) * (1 - clamp((t - 3.5) / 0.7));
        sprite.style.filter = g > 0.02 ? `drop-shadow(0 0 ${12 * g}px rgba(255,150,220,${0.95 * g})) brightness(${1 + 0.18 * g})` : "";
      }

      c.save();
      c.globalCompositeOperation = "lighter";

      // The cone of light, from the moon down to the whole foot of the hologram.
      if (lightK > 0.02) {
        const topHalf = mr * 0.85;
        const botHalf = ground.halfWidth * 1.1;
        const cone = c.createLinearGradient(0, moonY, 0, ground.y);
        cone.addColorStop(0, `rgba(255,225,245,${0.34 * lightK * fade})`);
        cone.addColorStop(1, `rgba(255,150,215,${0.16 * lightK * fade})`);
        c.fillStyle = cone;
        c.beginPath();
        c.moveTo(cx - topHalf, moonY);
        c.lineTo(cx + topHalf, moonY);
        c.lineTo(cx + botHalf, ground.y);
        c.lineTo(cx - botHalf, ground.y);
        c.closePath();
        c.fill();
        // a pool of light on the ground
        c.save();
        c.translate(ground.x, ground.y);
        c.scale(1, 0.15);
        const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.3);
        gg.addColorStop(0, `rgba(255,190,235,${0.5 * lightK * fade})`);
        gg.addColorStop(1, "rgba(255,130,210,0)");
        c.fillStyle = gg;
        c.beginPath();
        c.arc(0, 0, ground.halfWidth * 1.3, 0, TAU);
        c.fill();
        c.restore();
      }

      // Rings of light that ripple over the ground.
      for (let i = 0; i < 5; i++) {
        const k = clamp((t - 0.9 - i * 0.55) / 1.3);
        if (k <= 0 || k >= 1) continue;
        const rr = ground.halfWidth * (0.15 + 1.1 * k);
        c.strokeStyle = `rgba(255,185,235,${0.7 * (1 - k) * fade})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rr, rr * 0.14, 0, 0, TAU);
        c.stroke();
      }

      // The moon: a glowing disc with a few craters, in a big soft halo.
      if (appear > 0.01 && moonFade > 0.01) {
        const halo = c.createRadialGradient(cx, moonY, mr * 0.6, cx, moonY, mr * 3.4);
        halo.addColorStop(0, `rgba(255,200,240,${0.55 * moonFade})`);
        halo.addColorStop(1, "rgba(255,150,220,0)");
        c.fillStyle = halo;
        c.beginPath();
        c.arc(cx, moonY, mr * 3.4, 0, TAU);
        c.fill();
        c.globalCompositeOperation = "source-over";
        const body = c.createRadialGradient(cx - mr * 0.3, moonY - mr * 0.3, mr * 0.1, cx, moonY, mr);
        body.addColorStop(0, `rgba(255,252,255,${moonFade})`);
        body.addColorStop(1, `rgba(255,205,238,${moonFade})`);
        c.fillStyle = body;
        c.beginPath();
        c.arc(cx, moonY, mr, 0, TAU);
        c.fill();
        c.fillStyle = `rgba(230,150,205,${0.22 * moonFade})`;
        for (const [dx, dy, r] of [[-0.3, 0.15, 0.2], [0.28, -0.25, 0.14], [0.2, 0.4, 0.11], [-0.15, -0.4, 0.09]] as const) {
          c.beginPath();
          c.arc(cx + dx * mr, moonY + dy * mr, r * mr, 0, TAU);
          c.fill();
        }
        c.globalCompositeOperation = "lighter";
      }

      // Glitter and stars drift down inside the cone of light.
      for (const g of glitter) {
        const age = (t - g.born) / g.life;
        if (age < 0 || age > 1) continue;
        if (t > BURST + 0.6) continue;
        const y = moonY + (ground.y - moonY) * (0.04 + 0.96 * age);
        const half = mr * 0.85 + (ground.halfWidth * 1.1 - mr * 0.85) * ((y - moonY) / (ground.y - moonY));
        const x = cx + g.frac * half * 0.95 + Math.sin(age * 5 + g.phase) * 5;
        const tw = 0.5 + 0.5 * Math.sin(t * g.tw + g.phase);
        const a = Math.sin(age * Math.PI) * (0.35 + 0.65 * tw) * fade;
        if (g.star) sparkle(c, x, y, g.size * 3.4 * (0.6 + 0.4 * tw), a, g.tone);
        else {
          c.fillStyle = `rgba(${g.tone},${a})`;
          c.beginPath();
          c.arc(x, y, g.size * 0.6, 0, TAU);
          c.fill();
        }
      }

      // Hearts rise from the ground.
      for (const hr of hearts) {
        const age = (t - hr.born) / 1.6;
        if (age < 0 || age > 1) continue;
        c.fillStyle = `rgba(255,150,205,${Math.sin(age * Math.PI) * 0.85 * fade})`;
        heart(c, hr.x + Math.sin(age * 6 + hr.sway) * 8, ground.y - age * hr.rise, hr.size * (0.7 + 0.3 * Math.sin(age * Math.PI)));
      }

      // The burst: the moon fires a beam of light at the Pokémon, which blooms
      // into soft light, fine rays, a lens flare and a rain of glitter.
      if (t > BURST) {
        const a = t - BURST;
        const beam = clamp(a / 0.18) * (1 - clamp((a - 0.2) / 0.35));
        const bx = cx;
        const bi = cy; // where it lands: the middle of the Pokémon
        if (beam > 0.01) {
          const half = (mr * 0.3 + 5) * (0.6 + 0.4 * beam);
          for (const [wide, alpha, color] of [
            [3.2, 0.1, "255,150,220"],
            [1.7, 0.22, "255,200,238"],
            [0.5, 0.6, "255,255,255"],
          ] as const) {
            const g = c.createLinearGradient(0, moonY, 0, bi);
            g.addColorStop(0, `rgba(${color},${alpha * beam})`);
            g.addColorStop(1, `rgba(${color},${alpha * beam * 0.8})`);
            c.fillStyle = g;
            c.beginPath();
            c.moveTo(bx - half * wide, moonY);
            c.lineTo(bx + half * wide, moonY);
            c.lineTo(bx + half * wide * 0.5, bi);
            c.lineTo(bx - half * wide * 0.5, bi);
            c.closePath();
            c.fill();
          }
        }
        // the bloom: layers of soft light at the point of impact
        const bloom = ease(a / 0.25) * (1 - clamp((a - 0.3) / 1.4)) * fade;
        if (bloom > 0.01) {
          for (const [rad, alpha, color] of [
            [ground.halfWidth * 1.5, 0.35, "255,150,220"],
            [ground.halfWidth * 0.9, 0.55, "255,200,238"],
            [ground.halfWidth * 0.4, 0.9, "255,255,255"],
          ] as const) {
            const bg = c.createRadialGradient(bx, bi, 0, bx, bi, rad);
            bg.addColorStop(0, `rgba(${color},${alpha * bloom})`);
            bg.addColorStop(1, `rgba(${color},0)`);
            c.fillStyle = bg;
            c.beginPath();
            c.arc(bx, bi, rad, 0, TAU);
            c.fill();
          }
          // fine rays of light, long and soft, turning slowly
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * TAU + a * 0.25;
            const len = ground.halfWidth * (1.3 + 0.9 * Math.sin(i * 2.7)) * ease(a / 0.4);
            const rg = c.createLinearGradient(bx, bi, bx + Math.cos(ang) * len, bi + Math.sin(ang) * len);
            rg.addColorStop(0, `rgba(255,235,248,${0.55 * bloom})`);
            rg.addColorStop(1, "rgba(255,170,230,0)");
            c.strokeStyle = rg;
            c.lineWidth = i % 3 === 0 ? 3 : 1.2;
            c.beginPath();
            c.moveTo(bx, bi);
            c.lineTo(bx + Math.cos(ang) * len, bi + Math.sin(ang) * len);
            c.stroke();
          }
          // a lens flare: a few rings and a hexagon, along a line through the middle
          for (const [off, size, alpha] of [[-0.6, 0.18, 0.35], [0.5, 0.12, 0.3], [0.9, 0.24, 0.2]] as const) {
            const fx = bx + (cx - bx + off * ground.halfWidth * 1.6);
            const fy = bi - off * ground.height * 0.9;
            c.strokeStyle = `rgba(255,215,240,${alpha * bloom})`;
            c.lineWidth = 1.5;
            c.beginPath();
            c.arc(fx, fy, size * ground.halfWidth, 0, TAU);
            c.stroke();
            c.fillStyle = `rgba(255,190,235,${alpha * 0.4 * bloom})`;
            c.beginPath();
            for (let k = 0; k < 6; k++) {
              const ha = (k / 6) * TAU + 0.3;
              const hx = fx + Math.cos(ha) * size * ground.halfWidth * 0.55;
              const hy = fy + Math.sin(ha) * size * ground.halfWidth * 0.55;
              if (k) c.lineTo(hx, hy);
              else c.moveTo(hx, hy);
            }
            c.closePath();
            c.fill();
          }
        }
        // soft rings that spread: a wide glow and a thin bright edge, no hard line
        for (let i = 0; i < 3; i++) {
          const k = clamp((a - 0.05 - i * 0.16) / 1.1);
          if (k <= 0 || k >= 1) continue;
          const rr = ground.halfWidth * (0.2 + 1.25 * ease(k));
          for (const [width, alpha] of [[9, 0.12], [3, 0.3], [1.1, 0.8]] as const) {
            c.strokeStyle = `rgba(255,200,240,${alpha * (1 - k) * fade})`;
            c.lineWidth = width;
            c.beginPath();
            c.ellipse(ground.x, ground.y, rr, rr * 0.14, 0, 0, TAU);
            c.stroke();
            c.beginPath();
            c.ellipse(bx, bi, rr, rr * 0.9, 0, 0, TAU);
            c.stroke();
          }
        }
        // glitter and stars thrown up, that float down slowly and twinkle
        for (const s of shower) {
          const k = clamp(a / 2.0);
          if (k >= 1) continue;
          const sx = bx + Math.cos(s.a) * s.v * ease(a / 0.8) * 0.9;
          const sy = bi + Math.sin(s.a) * s.v * ease(a / 0.8) * 0.7 + 60 * unit * k * k * 3;
          const tw = 0.5 + 0.5 * Math.sin(a * 16 + s.a * 9);
          const al = (1 - k) * (0.4 + 0.6 * tw) * fade;
          if (s.size > 7 * unit) sparkle(c, sx, sy, s.size * (0.6 + 0.5 * tw), al, s.tone);
          else {
            c.fillStyle = `rgba(${s.tone},${al})`;
            c.beginPath();
            c.arc(sx, sy, s.size * 0.25, 0, TAU);
            c.fill();
          }
        }
      }
      c.restore();
    };
  },
};

export default fairy;
