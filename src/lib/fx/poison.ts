import { getOoze, releaseOoze } from "./ooze";
import { softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Poison: a pool of toxic sludge spreads over the ground and bubbles, under a
 * poisonous smog with gas clouds. Globs of sludge are lobbed up and splash
 * into the pool. At the end the pool spins away down a drain in the middle.
 */
const poison: FxEffect = {
  duration: 8.8,
  pace: 1.25,
  dispose: releaseOoze,
  create(w, h, { sprite, ground: given }) {
    // Phones draw the sludge smaller and scale it up: less memory, less heat.
    const quality = window.matchMedia("(pointer: coarse)").matches ? 0.8 : 1.25;
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const DRAIN_FROM = 4.8;
    const DRAIN_TIME = 3.2;
    const FLAT = 0.14;
    // How far the pool has drained: slow at first, then faster, like water going down a drain.
    const drainAt = (t: number) => clamp((t - DRAIN_FROM) / DRAIN_TIME);
    // The pool grows slowly and stays within the foot of the hologram; at the end it shrinks into the drain.
    const reachAt = (t: number) => clamp((t - 0.15) / 2.6) * 0.95 * (1 - drainAt(t) ** 1.6);
    // The wave on the edge stays low: a thick swell, not a wall.
    const waveHeight = ground.halfWidth * 0.075;

    // Bubbles that rise out of the pool, wobble up and pop.
    const bubbles = Array.from({ length: 22 }, () => ({
      born: rnd(1.0, 4.8),
      life: rnd(0.8, 1.5),
      x: rnd(-0.7, 0.7),
      rise: rnd(30, ground.height * 1.4),
      size: rnd(3, 8),
      wobble: rnd(0, 6),
    }));
    // Drops that are thrown up where the wave passes, and fall back.
    const drops = Array.from({ length: 30 }, () => ({
      born: rnd(0.4, 2.8),
      side: Math.random() < 0.5 ? -1 : 1,
      vx: rnd(-20, 60),
      vy: rnd(50, 150),
      size: rnd(1.6, 4),
    }));

    // Globs of sludge that are lobbed up and splash into the pool.
    const globs = Array.from({ length: 8 }, (_, i) => {
      const born = 0.9 + i * 0.45 + rnd(0, 0.2);
      return {
        born,
        flight: rnd(0.85, 1.1),
        x0: rnd(-0.6, 0.6),
        x1: rnd(-0.6, 0.6),
        peak: rnd(1.1, 1.9) * ground.height,
        size: rnd(4, 7),
        drops: Array.from({ length: 7 }, () => ({ a: rnd(0, Math.PI), v: rnd(30, 80), size: rnd(1, 2.2) })),
      };
    });
    // Gas clouds that billow up from the pool.
    const gas = Array.from({ length: 16 }, () => ({
      born: rnd(0.4, 5.2),
      x: rnd(-0.85, 0.85),
      rise: rnd(0.8, 1.7) * ground.height,
      size: rnd(26, 52),
      life: rnd(1.8, 2.8),
      sway: rnd(0, 6),
    }));
    // Specks of sludge that are pulled round into the drain.
    const swirl = Array.from({ length: 46 }, () => ({
      a: rnd(0, Math.PI * 2),
      r: rnd(0.2, 0.95),
      size: rnd(1.2, 3),
      speed: rnd(0.8, 1.5),
    }));

    return (c, t) => {
      const reach = reachAt(t);
      const drain = drainAt(t);
      const power = clamp(t / 0.5) * (1 - clamp((t - 8.0) / 0.7));
      const smog = clamp(t / 1.2) * (1 - clamp((t - 6.4) / 2.2));

      // The sprite glows a sickly purple, and breathes with the poison.
      if (sprite) {
        const g = clamp((t - 0.5) / 0.6) * (1 - clamp((t - 6.2) / 1.8));
        const pulse = 0.7 + 0.3 * Math.sin(t * 5);
        sprite.style.filter =
          g > 0.02 ? `drop-shadow(0 0 ${10 * g * pulse}px rgba(190,80,255,${0.9 * g})) hue-rotate(${-12 * g}deg)` : "";
      }

      // A poisonous smog hangs over the scene, darkest at the edges.
      softFlash(c, w, h, "55,10,85", 0.3 * smog, 0.3);

      // Clouds of gas rise out of the pool, swell and thin out.
      for (const gc of gas) {
        const age = (t - gc.born) / gc.life;
        if (age < 0 || age > 1) continue;
        const x = ground.x + gc.x * ground.halfWidth * Math.min(reach + 0.1, 1) + Math.sin(age * 4 + gc.sway) * 10;
        const y = ground.y - 6 - age * gc.rise;
        const r = gc.size * (0.5 + 0.9 * age);
        const al = Math.sin(age * Math.PI) * 0.2 * smog * clamp(reach * 2);
        const gg = c.createRadialGradient(x, y, 0, x, y, r);
        gg.addColorStop(0, `rgba(165,70,225,${al})`);
        gg.addColorStop(0.6, `rgba(110,40,175,${al * 0.5})`);
        gg.addColorStop(1, "rgba(90,30,150,0)");
        c.fillStyle = gg;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }

      // A sickly glow on the ground.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, 0.14);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.15);
      g.addColorStop(0, `rgba(190,80,255,${0.3 * power})`);
      g.addColorStop(1, "rgba(140,40,220,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.15, 0, 7);
      c.fill();
      c.restore();

      if (t > 0.1) {
        const img = getOoze()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          reach,
          power,
          drain,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: waveHeight * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      // Globs of sludge fly up in an arc and splash into the pool, with a ring and drops.
      for (const gl of globs) {
        const age = t - gl.born;
        if (age < 0 || age > gl.flight + 0.9) continue;
        const p = age / gl.flight;
        const lx = ground.x + gl.x1 * ground.halfWidth * reachAt(gl.born + gl.flight);
        if (p < 1) {
          const sx = ground.x + gl.x0 * ground.halfWidth * reachAt(gl.born);
          const x = sx + (lx - sx) * p;
          const y = ground.y - Math.sin(p * Math.PI) * gl.peak;
          // stretched along its flight, so it looks fast
          const vy = Math.cos(p * Math.PI);
          const stretch = 1 + Math.abs(vy) * 0.7;
          c.globalAlpha = power;
          c.fillStyle = "rgb(120,40,185)";
          c.strokeStyle = "rgb(215,140,255)";
          c.lineWidth = 1.2;
          c.beginPath();
          c.ellipse(x, y, gl.size * (2 - stretch * 0.5), gl.size * stretch, 0, 0, 7);
          c.fill();
          c.stroke();
          c.fillStyle = "rgb(250,225,255)";
          c.beginPath();
          c.arc(x - gl.size * 0.3, y - gl.size * 0.35, gl.size * 0.22, 0, 7);
          c.fill();
          continue;
        }
        const a = age - gl.flight; // seconds since the splash
        const ly = ground.y;
        for (let i = 0; i < 2; i++) {
          const k = clamp((a - i * 0.12) / 0.7);
          if (k <= 0 || k >= 1) continue;
          c.globalAlpha = (1 - k) * 0.85 * power;
          c.strokeStyle = "rgb(225,150,255)";
          c.lineWidth = 1.4;
          c.beginPath();
          c.ellipse(lx, ly, (4 + 20 * k) * (1 + i * 0.4), (4 + 20 * k) * FLAT * 1.6 * (1 + i * 0.4), 0, 0, 7);
          c.stroke();
        }
        c.fillStyle = "rgb(205,110,245)";
        for (const d of gl.drops) {
          if (a > 0.6) break;
          c.globalAlpha = (1 - a / 0.6) * power;
          c.beginPath();
          c.arc(lx + Math.cos(d.a) * d.v * a * 0.6, ly - Math.sin(d.a) * d.v * a + 260 * a * a * 0.5, d.size, 0, 7);
          c.fill();
        }
      }
      c.globalAlpha = 1;

      // Specks of sludge and foam spin into the drain.
      if (drain > 0.02 && reach > 0.02) {
        c.fillStyle = "rgb(235,190,255)";
        for (const s of swirl) {
          const spin = s.a + drain * 9 * s.speed * (1.4 - s.r);
          const rad = s.r * reach * (1 - drain ** 2 * 0.6);
          c.globalAlpha = Math.min(drain * 3, 1) * clamp(reach * 4) * 0.8 * power;
          c.beginPath();
          c.ellipse(
            ground.x + Math.cos(spin) * rad * ground.halfWidth,
            ground.y + Math.sin(spin) * rad * ground.halfWidth * FLAT,
            s.size,
            s.size * 0.6,
            0,
            0,
            7,
          );
          c.fill();
        }
        c.globalAlpha = 1;
      }

      // Drops thrown up at the front of the wave.
      c.fillStyle = "rgb(205,110,245)";
      for (const d of drops) {
        const age = t - d.born;
        if (age < 0 || age > 1) continue;
        const front = Math.min(reachAt(d.born), 0.95);
        const x = ground.x + d.side * (ground.halfWidth * front + d.vx * age);
        const y = ground.y - waveHeight * 0.5 - d.vy * age + 300 * age * age * 0.5;
        c.globalAlpha = (1 - age) * power * clamp(reach * 3);
        c.beginPath();
        c.ellipse(x, y, d.size * 0.8, d.size * 1.2, 0, 0, 7);
        c.fill();
      }

      // Bubbles: round, with a shine, and they pop at the top.
      for (const b of bubbles) {
        const age = (t - b.born) / b.life;
        if (age < 0 || age > 1) continue;
        const grow = Math.min(age * 4, 1);
        const x = ground.x + b.x * ground.halfWidth * Math.min(reach, 1) + Math.sin(age * 8 + b.wobble) * 5;
        const y = ground.y - age * b.rise;
        const r = b.size * grow;
        if (age > 0.9) {
          // the pop: a thin ring that spreads
          c.globalAlpha = (1 - age) * 10 * power * clamp(reach * 3);
          c.strokeStyle = "rgb(230,170,255)";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x, y, r * (1 + (age - 0.9) * 14), 0, 7);
          c.stroke();
          continue;
        }
        c.globalAlpha = 0.85 * power * clamp(reach * 3);
        c.fillStyle = "rgba(120,40,190,0.55)";
        c.strokeStyle = "rgb(225,150,255)";
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
        c.stroke();
        c.fillStyle = "rgb(250,225,255)";
        c.beginPath();
        c.arc(x - r * 0.35, y - r * 0.35, Math.max(r * 0.25, 0.8), 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;

      if (t > 0.2 && t < 0.25) navigator.vibrate?.(20);
    };
  },
};

export default poison;
