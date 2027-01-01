import { ballBeat, softFlash, sparkle } from "./shapes";
import { createStars, skyDome } from "./sky";
import type { FxEffect } from "./types";

/**
 * Fairy: Moonblast. A clear, starry night sky glitters behind it all. A moon grows in the sky above the Pokémon and pours down a
 * cone of pink light full of glitter, stars and floating hearts, and with a
 * last flash the moon bursts into rings and a shower of stars.
 */
const fairy: FxEffect = {
  duration: 6.6,
  pace: 1.25,
  create(w, h, { stage, sprite, ground: given }) {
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
    const ORB_AT = 2.3; // a glittering orb of light leaves the moon
    const ARRIVE = 3.3; // it reaches the middle of the Pokémon...
    const BURST = 4.4; // ...hangs there, pulsing, and bursts here
    const shocks = [false, false];

    // The night sky behind it all.
    const stars = createStars(w, h, ground.y, unit);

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
      v: rnd(60, 210) * unit,
      size: rnd(4, 11) * unit,
      tone: Math.random() < 0.5 ? "255,255,255" : "255,175,225",
    }));

    // The orb of light and the glitter it leaves behind and carries around it.
    const pathY = (tt: number) => {
      const k = clamp((tt - ORB_AT) / (ARRIVE - ORB_AT));
      return moonY + (cy - moonY) * k * k; // it speeds up as it falls
    };
    const trail = Array.from({ length: 90 }, () => ({
      lag: rnd(0.02, 0.6),
      off: rnd(-1, 1),
      size: rnd(1.2, 3) * unit,
      star: Math.random() < 0.25,
      tw: rnd(10, 24),
      phase: rnd(0, 6),
      tone: ["255,255,255", "255,190,230", "230,200,255"][Math.floor(rnd(0, 3))],
    }));
    const orbit = Array.from({ length: 26 }, () => ({
      a: rnd(0, TAU),
      r: rnd(1.05, 1.9),
      speed: rnd(2, 5) * (Math.random() < 0.5 ? -1 : 1),
      size: rnd(3, 7) * unit,
      tw: rnd(8, 18),
    }));

    // Glitter and stars that the blast shoots high up into the air, and that float down again.
    const fountain = Array.from({ length: 110 }, () => ({
      a: -Math.PI / 2 + (Math.random() < 0.5 ? -1 : 1) * rnd(0.12, 1.25), // up, and a lot towards the two upper corners of the beam
      v: rnd(140, 360) * unit,
      size: rnd(3, 10) * unit,
      delay: rnd(0, 0.18),
      sway: rnd(0, 6),
      tone: ["255,255,255", "255,175,225", "235,205,255"][Math.floor(rnd(0, 3))],
    }));

    // The light beam: as wide as the foot at the bottom and wider at the top.
    const footA = ground.halfWidth;
    const beamTop = ground.y - ground.height * 2.5 - 16;
    const topY = Math.max(24, beamTop);
    const topA = Math.min(footA + (ground.y - topY) * ((footA * 0.583) / (ground.y - beamTop)), w / 2 - 4);
    /** Half the width of the beam at a height. */
    const beamHalf = (y: number) => footA + (topA - footA) * (1 - clamp((y - topY) / (ground.y - topY)));
    /** Keeps an x inside the beam, so the glitter curves along its edges instead of leaving it. */
    const inBeam = (x: number, y: number) => {
      const lim = beamHalf(y) * 0.94;
      return cx + lim * Math.tanh((x - cx) / lim); // a soft limit: no pile-up along the edge
    };

    /** Nothing flies below the foot of the hologram: it fades out there, above the buttons. */
    const floor = (y: number) => clamp(1 - (y - ground.y) / 14);

    function heart(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
      c.beginPath();
      c.moveTo(x, y + s * 0.9);
      c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.3);
      c.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
      c.fill();
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 5.5) / 0.9);
      const appear = ease((t - 0.1) / 0.8);
      const moonFade = t < ORB_AT ? 1 : 1 - clamp((t - ORB_AT) / 0.6);
      const mr = moonR * appear * (1 - 0.15 * clamp((t - ORB_AT) / 0.5));
      const lightK = appear * moonFade * (0.75 + 0.25 * Math.sin(t * 6));

      // The Pokémon is bathed in pink light.
      if (sprite) {
        const g = appear * (1 - clamp((t - 5.3) / 0.8));
        // a soft pink glow that breathes, and flares up when the orb bursts
        const flare = t > BURST ? Math.exp(-(t - BURST) * 2.5) : 0;
        sprite.style.filter =
          g > 0.02
            ? `drop-shadow(0 0 ${5 * g}px rgba(255,240,250,${0.9 * g})) drop-shadow(0 0 ${(14 + 16 * flare) * g * (0.85 + 0.15 * Math.sin(t * 5))}px rgba(255,130,215,${Math.min(0.95 * g + 0.4 * flare, 1)})) brightness(${1 + 0.18 * g + 0.3 * flare})`
            : "";
      }

      c.save();
      c.globalCompositeOperation = "lighter";

      // A clear night sky: violet at the top, pink towards the horizon, full of stars.
      const night = clamp(t / 0.7) * fade;
      skyDome(c, w, h, "95,70,225", 0.24 * night, 0.95);
      skyDome(c, w, h, "255,140,215", 0.09 * night, 0.55);
      c.save();
      c.translate(cx, ground.y);
      c.scale(1, 0.55);
      const hz = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
      hz.addColorStop(0, `rgba(255,150,220,${0.11 * night})`);
      hz.addColorStop(1, "rgba(255,150,220,0)");
      c.fillStyle = hz;
      c.beginPath();
      c.arc(0, 0, w * 0.5, 0, TAU);
      c.fill();
      c.restore();
      stars(c, t, night * 0.6);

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
        if (t > ORB_AT + 0.6) continue;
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

      // The orb: a ball of glitter and light that leaves the moon, falls and speeds up.
      if (t > ORB_AT && t < BURST) {
        const k = clamp((t - ORB_AT) / (ARRIVE - ORB_AT));
        const hold = clamp((t - ARRIVE) / 0.4);
        const charge = clamp((t - (BURST - 0.7)) / 0.7); // it glows brighter just before the burst
        const oy = pathY(t);
        // in the middle it breathes: smaller, bigger, then in and out before it bursts
        const swell = ease((t - (BURST - 1.3)) / 1.3); // it swells while it hangs there, so the burst is a big flash
        const oR = moonR * (0.4 + 0.2 * k) * (1 + 0.5 * swell) * ballBeat(t, BURST, 1.7);
        const grow = ease((t - ORB_AT) / 0.35);
        // glitter left behind in its path
        for (const p of trail) {
          const tt = t - p.lag;
          if (tt < ORB_AT) continue;
          const px = cx + p.off * oR * (0.5 + p.lag * 2.4) + Math.sin(tt * 6 + p.phase) * 3;
          const py = pathY(tt) + p.lag * 28 * unit;
          const tw = 0.5 + 0.5 * Math.sin(t * p.tw + p.phase);
          const al = (1 - p.lag / 0.6) * (0.35 + 0.65 * tw) * fade * grow;
          if (p.star) sparkle(c, px, py, p.size * 3.2 * (0.6 + 0.4 * tw), al, p.tone);
          else {
            c.fillStyle = `rgba(${p.tone},${al})`;
            c.beginPath();
            c.arc(px, py, p.size * 0.6, 0, TAU);
            c.fill();
          }
        }
        // a soft streak of light above it
        const streak = oR * 5 * k * (1 - hold);
        const sg = c.createLinearGradient(0, oy - streak - 20, 0, oy);
        sg.addColorStop(0, "rgba(255,190,235,0)");
        sg.addColorStop(1, `rgba(255,215,242,${0.35 * grow * fade})`);
        c.fillStyle = sg;
        c.fillRect(cx - oR * 0.7, oy - streak - 20, oR * 1.4, streak + 20);
        // the halo, and the glowing core
        for (const [rad, alpha, color] of [
          [oR * 3.4, 0.4, "255,150,220"],
          [oR * 1.9, 0.6, "255,205,240"],
          [oR * 1.05, 0.95, "255,255,255"],
        ] as const) {
          const og = c.createRadialGradient(cx, oy, 0, cx, oy, rad * (1 + 0.4 * charge));
          og.addColorStop(0, `rgba(${color},${Math.min(alpha * (1 + 0.5 * charge), 1) * grow})`);
          og.addColorStop(1, `rgba(${color},0)`);
          c.fillStyle = og;
          c.beginPath();
          c.arc(cx, oy, rad * (1 + 0.4 * charge), 0, TAU);
          c.fill();
        }
        // glitter that sparkles all over the ball and swirls around it
        for (const o of orbit) {
          const ang = o.a + t * o.speed;
          const ox = cx + Math.cos(ang) * oR * o.r;
          const oy2 = oy + Math.sin(ang) * oR * o.r * 0.8;
          const tw = 0.5 + 0.5 * Math.sin(t * o.tw + o.a * 7);
          sparkle(c, ox, oy2, o.size * (0.5 + 0.7 * tw), (0.4 + 0.6 * tw) * grow * fade, "255,240,250");
        }
      }

      // The burst: the orb hits the Pokémon, which blooms
      // into soft light, fine rays, a lens flare and a rain of glitter.
      if (t > BURST) {
        const a = t - BURST;
        // the blast shakes the stage, and once more a moment later
        for (let i = 0; i < 2; i++) {
          if (shocks[i] || a < i * 0.3) continue;
          shocks[i] = true;
          const amp = [18, 9][i];
          stage?.animate(
            [0, -amp, amp, -amp * 0.8, amp * 0.6, -amp * 0.4, amp * 0.25, -amp * 0.1, 0].map((x, k) => ({
              transform: `translate(${x}px, ${k % 2 ? x * 0.3 : -x * 0.3}px)`,
            })),
            i === 0 ? 900 : 600,
          );
          navigator.vibrate?.(i === 0 ? [60, 30, 100] : 40);
        }
        if (sprite) {
          const quake = Math.exp(-a * 3.5);
          sprite.style.translate = quake > 0.03 ? `${Math.sin(t * 90) * 5 * quake}px ${Math.cos(t * 70) * 3 * quake}px` : "";
        }
        const bx = cx;
        const bi = cy; // where it lands: the middle of the Pokémon
        // the bloom: layers of soft light at the point of impact
        const bloom = ease(a / 0.25) * (1 - clamp((a - 0.3) / 1.6)) * fade;
        // a flash of light over everything as it bursts
        softFlash(c, w, h, "255,225,245", 0.55 * Math.exp(-a * 6) * fade);
        if (bloom > 0.01) {
          // fine rays of light, long and soft, turning slowly
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * TAU + a * 0.25;
            const len = ground.halfWidth * (0.8 + 0.4 * Math.sin(i * 2.7)) * ease(a / 0.4);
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
          for (const [off, size, alpha] of [[-0.4, 0.13, 0.35], [0.35, 0.09, 0.3], [0.6, 0.17, 0.2]] as const) {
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
          const rr = ground.halfWidth * (0.15 + 0.85 * ease(k));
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
        // the blast shoots glitter and stars up high: they slow down, hang and drift down
        for (const f of fountain) {
          const fa = a - f.delay;
          const k = clamp(fa / 2.6);
          if (fa <= 0 || k >= 1) continue;
          const out = 1 - Math.exp(-fa * 3.2);
          const fx0 = bx + Math.cos(f.a) * f.v * out * 1.15 + Math.sin(fa * 2 + f.sway) * 6 * k;
          const fy = bi + Math.sin(f.a) * f.v * out + 95 * unit * fa * fa;
          const fx = inBeam(fx0, fy);
          const tw = 0.5 + 0.5 * Math.sin(fa * 18 + f.sway * 5);
          const al = (1 - k * k) * (0.45 + 0.55 * tw) * fade * floor(fy);
          if (f.size > 5 * unit) sparkle(c, fx, fy, f.size * (0.6 + 0.5 * tw), al, f.tone);
          else {
            c.fillStyle = `rgba(${f.tone},${al})`;
            c.beginPath();
            c.arc(fx, fy, f.size * 0.3, 0, TAU);
            c.fill();
          }
        }
        // glitter and stars thrown up, that float down slowly and twinkle
        for (const s of shower) {
          const k = clamp(a / 2.0);
          if (k >= 1) continue;
          const sx = inBeam(bx + Math.cos(s.a) * s.v * ease(a / 0.8) * 0.9, bi);
          const sy = bi + Math.sin(s.a) * s.v * ease(a / 0.8) * 0.7 + 60 * unit * k * k * 3;
          const tw = 0.5 + 0.5 * Math.sin(a * 16 + s.a * 9);
          const al = (1 - k) * (0.4 + 0.6 * tw) * fade * floor(sy);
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
