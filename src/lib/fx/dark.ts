import { getDusk, releaseDusk } from "./dusk";
import type { FxEffect } from "./types";

/**
 * Dark: a dark pulse. The light dims, black rings of smoke with a violet edge
 * spread from the Pokémon, and dark motes rise from the ground.
 */
const dark: FxEffect = {
  duration: 3.8,
  dispose: releaseDusk,
  create(w, h, { stage, sprite, ground: given }) {
    // Phones draw the smoke smaller and scale it up: less memory, less heat.
    const quality = window.matchMedia("(pointer: coarse)").matches ? 0.8 : 1;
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
    const START = 0.45; // when the first ring leaves

    // Dark motes that rise from the ground and fade.
    const motes = Array.from({ length: 34 }, () => ({
      born: rnd(0.3, 2.6),
      x: ground.x + rnd(-1, 1) * ground.halfWidth * 0.9,
      rise: rnd(0.6, 1.8) * ground.height,
      size: rnd(1.5, 4),
      sway: rnd(0, 6),
    }));
    let shaken = false;

    return (c, t) => {
      // How much the light is dimmed: in quickly, out slowly.
      const dim = clamp(t / 0.45) * (1 - clamp((t - 2.7) / 1.0));

      // The Pokémon goes dark, with a violet rim of light.
      if (sprite) {
        sprite.style.filter =
          dim > 0.02
            ? `brightness(${1 - 0.5 * dim}) drop-shadow(0 0 ${8 * dim}px rgba(165,70,255,${0.9 * dim}))`
            : "";
      }

      // The edges of the hologram darken: a vignette around the Pokémon.
      const vignette = c.createRadialGradient(cx, cy, ground.height * 0.9, cx, cy, Math.max(w, h) * 0.75);
      vignette.addColorStop(0, "rgba(6,0,16,0)");
      vignette.addColorStop(1, `rgba(6,0,16,${0.7 * dim})`);
      c.fillStyle = vignette;
      c.fillRect(0, 0, w, h);

      // A black pool on the ground with a violet rim.
      const pool = clamp((t - 0.1) / 0.8) * dim;
      if (pool > 0.01) {
        const rx = ground.halfWidth * (0.5 + 0.65 * clamp((t - 0.1) / 1.2));
        const ry = rx * FLAT;
        const g = c.createRadialGradient(ground.x, ground.y, 0, ground.x, ground.y, rx);
        c.save();
        c.translate(0, 0);
        g.addColorStop(0, `rgba(0,0,0,${0.85 * pool})`);
        g.addColorStop(0.8, `rgba(8,0,20,${0.7 * pool})`);
        g.addColorStop(1, "rgba(8,0,20,0)");
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rx, ry, 0, 0, 7);
        c.fill();
        c.strokeStyle = `rgba(170,80,255,${0.7 * pool})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rx * 0.97, ry * 0.97, 0, 0, 7);
        c.stroke();
        c.restore();
      }

      // The three pulses of smoke.
      const p: [number, number, number] = [
        clamp((t - START) / 1.2),
        clamp((t - START - 0.4) / 1.2),
        clamp((t - START - 0.8) / 1.2),
      ];
      if (p[0] > 0) {
        const img = getDusk()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          p,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          center: [cx * quality, cy * quality],
          radius: ground.halfWidth * 1.7 * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      // Motes of darkness drifting up, with a violet shimmer.
      for (const m of motes) {
        const age = (t - m.born) / 1.6;
        if (age < 0 || age > 1) continue;
        const x = m.x + Math.sin(age * 6 + m.sway) * 6;
        const y = ground.y - age * m.rise;
        const a = Math.sin(age * Math.PI);
        c.fillStyle = `rgba(150,70,235,${0.35 * a})`;
        c.beginPath();
        c.arc(x, y, m.size * 2.4, 0, 7);
        c.fill();
        c.fillStyle = `rgba(10,0,24,${0.9 * a})`;
        c.beginPath();
        c.arc(x, y, m.size, 0, 7);
        c.fill();
      }

      if (!shaken && t > START) {
        shaken = true;
        stage?.animate(
          [0, -3, 3, -2, 2, -1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          450,
        );
        navigator.vibrate?.([30, 40, 30]);
      }
    };
  },
};

export default dark;
