import { getOoze, releaseOoze } from "./ooze";
import type { FxEffect } from "./types";

/** Poison: a pool of toxic sludge spreads over the ground and bubbles. */
const poison: FxEffect = {
  duration: 4.8,
  pace: 1.25,
  dispose: releaseOoze,
  create(w, h, { ground: given }) {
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
    // The pool grows slowly and stays within the foot of the hologram.
    const reachAt = (t: number) => clamp((t - 0.15) / 2.6) * 0.95;
    // The wave on the edge stays low: a thick swell, not a wall.
    const waveHeight = ground.halfWidth * 0.075;

    // Bubbles that rise out of the pool, wobble up and pop.
    const bubbles = Array.from({ length: 22 }, () => ({
      born: rnd(1.0, 3.8),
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

    return (c, t) => {
      const reach = reachAt(t);
      const power = clamp(t / 0.5) * (1 - clamp((t - 3.9) / 0.9));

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
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: waveHeight * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      // Drops thrown up at the front of the wave.
      c.fillStyle = "rgb(205,110,245)";
      for (const d of drops) {
        const age = t - d.born;
        if (age < 0 || age > 1) continue;
        const front = Math.min(reachAt(d.born), 0.95);
        const x = ground.x + d.side * (ground.halfWidth * front + d.vx * age);
        const y = ground.y - waveHeight * 0.5 - d.vy * age + 300 * age * age * 0.5;
        c.globalAlpha = (1 - age) * power;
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
          c.globalAlpha = (1 - age) * 10 * power;
          c.strokeStyle = "rgb(230,170,255)";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x, y, r * (1 + (age - 0.9) * 14), 0, 7);
          c.stroke();
          continue;
        }
        c.globalAlpha = 0.85 * power;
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
