import { getPetals, releasePetals } from "./petals";
import type { FxEffect } from "./types";

/** Grass: Petal Dance. A whirlwind of petals climbs around the Pokémon. */
const grass: FxEffect = {
  duration: 3.8,
  pace: 1.25,
  dispose: releasePetals,
  create(w, h, { stage, ground: given }) {
    // Phones draw the petals smaller and scale them up: less memory, less heat.
    const quality = window.matchMedia("(pointer: coarse)").matches ? 0.8 : 1.25;
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const smooth = (a: number, b: number, v: number) => {
      const x = clamp((v - a) / (b - a));
      return x * x * (3 - 2 * x);
    };
    // The whirlwind climbs over the whole Pokémon, a little higher than the shader's height.
    const height = ground.height * 1.9;
    let shaken = false;

    return (c, t) => {
      const power = smooth(0, 0.5, t) * (1 - smooth(3.0, 3.7, t));
      const burst = smooth(2.7, 3.7, t);

      // The wind: slanted rings of light that turn around the Pokémon.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const rx = ground.halfWidth * (0.55 + 0.2 * i) * (1 + burst * 0.6);
        const cy = ground.y - height * (0.12 + 0.2 * i);
        const start = t * (2.2 - i * 0.3) + i * 1.7;
        c.strokeStyle = `rgba(190,255,170,${0.2 * power * (1 - burst)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(ground.x, cy, rx, rx * 0.28, 0, start, start + 1.3);
        c.stroke();
      }
      // The light of the ground: a flat ellipse of green.
      c.translate(ground.x, ground.y);
      c.scale(1, 0.3);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.4);
      g.addColorStop(0, `rgba(140,255,120,${0.28 * power})`);
      g.addColorStop(1, "rgba(80,200,80,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.4, 0, 7);
      c.fill();
      c.restore();

      if (t > 0.15) {
        const img = getPetals()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          power,
          burst,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: height * quality,
          petalSize: Math.max(8, ground.height * 0.075) * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      if (t > 0.6 && !shaken) {
        shaken = true;
        stage?.animate(
          [0, -2, 2, -1, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          500,
        );
      }
    };
  },
};

export default grass;
