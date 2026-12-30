import { getFlame, releaseFlame } from "./flame";
import type { FxEffect } from "./types";

/** Fire: a wave of flames rolls out over the ground under the Pokémon. */
const fire: FxEffect = {
  duration: 3.4,
  pace: 1.3,
  dispose: releaseFlame,
  create(w, h, { stage, ground: given }) {
    // Phones draw the flames smaller and scale them up: less memory, less heat.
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
    const embers = Array.from({ length: 70 }, () => ({
      born: rnd(0.45, 2.6),
      x: rnd(-1, 1),
      rise: rnd(70, 190),
      drift: rnd(-22, 22),
      s: rnd(1, 3),
    }));
    let shaken = false;

    function glow(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      inner: string,
    ) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, "rgba(255,80,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }

    return (c, t) => {
      const reach = clamp((t - 0.25) / 0.95) * 1.25;
      const tail = clamp((t - 2.0) / 1.0) * 1.35;
      const power = clamp(t / 0.3) * (1 - clamp((t - 2.6) / 0.7));

      // The light of the fire on the ground: a flat ellipse of orange.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, 0.32);
      glow(c, 0, 0, ground.halfWidth * 1.5, `rgba(255,110,20,${0.4 * power})`);
      c.restore();

      if (t > 0.2) {
        const img = getFlame()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          reach,
          tail,
          power,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: ground.height * quality,
        });
        if (img) {
          c.globalCompositeOperation = "source-over";
          c.drawImage(img, 0, 0, w, h);
        }
      }

      // Sparks that rise out of the fire.
      c.globalCompositeOperation = "lighter";
      for (const e of embers) {
        const age = (t - e.born) / 1.1;
        if (age < 0 || age > 1) continue;
        glow(
          c,
          ground.x + e.x * ground.halfWidth + e.drift * age,
          ground.y - e.rise * age,
          e.s * 3,
          `rgba(255,190,70,${1 - age})`,
        );
      }
      c.globalCompositeOperation = "source-over";

      if (t > 0.5 && !shaken) {
        shaken = true;
        stage?.animate(
          [0, -3, 3, -2, 2, -1, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          700,
        );
        navigator.vibrate?.(30);
      }
    };
  },
};

export default fire;
