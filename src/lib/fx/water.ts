import { createRain, skyDome } from "./sky";
import { getTide, releaseTide } from "./tide";
import type { FxEffect } from "./types";

/** Water: under a dark, rainy sky a wave of water rolls out over the ground under the Pokémon. */
const water: FxEffect = {
  duration: 6.4,
  pace: 1.3,
  dispose: releaseTide,
  create(w, h, { stage, sprite, ground: given }) {
    // Phones draw the water smaller and scale it up: less memory, less heat.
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
    // Where the front of the wave is at a moment (as in the shader).
    const reachAt = (t: number) => clamp((t - 0.2) / 1.3) * 1.25;
    const height = ground.height * 0.9;

    // Drops that fly up from the front of the wave and fall back.
    const drops = Array.from({ length: 80 }, () => {
      const born = rnd(0.35, 3.8);
      return {
        born,
        side: Math.random() < 0.5 ? -1 : 1,
        // Mostly at the front, some a little behind it.
        behind: rnd(0, 0.35),
        vx: rnd(10, 70),
        vy: rnd(120, 280),
        s: rnd(1.2, 3.2),
      };
    });
    let shaken = false;

    // Rain, and the rings it makes on the ground.
    const rain = createRain(w, h);
    const puddles = Array.from({ length: 34 }, () => {
      const a = rnd(0, Math.PI * 2);
      const r = Math.sqrt(Math.random());
      return { x: Math.cos(a) * r * 0.95, y: Math.sin(a) * r * 0.95, period: rnd(0.45, 0.9), offset: rnd(0, 1) };
    });

    function glow(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      inner: string,
    ) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, "rgba(60,160,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }

    return (c, t) => {
      const reach = reachAt(t);
      const power = clamp(t / 0.35) * (1 - clamp((t - 3.3) / 2.8));

      // The wave lifts the Pokémon: it rides it calmly, and swells when the front of the wave arrives.
      if (sprite) {
        const on = clamp((t - 0.2) / 0.9) * (1 - clamp((t - 3.3) / 2.8));
        const dy = -on * ground.height * 0.12 + Math.sin(t * 1.6) * 2 * on;
        sprite.style.translate = on > 0.005 ? `0px ${dy}px` : "";
        sprite.style.rotate = "";
        sprite.style.scale = "";
        sprite.style.filter =
          on > 0.02
            ? `drop-shadow(0 0 ${5 * on}px rgba(200,240,255,${0.9 * on})) drop-shadow(0 0 ${15 * on * (0.85 + 0.15 * Math.sin(t * 3))}px rgba(60,160,255,${0.95 * on})) saturate(${1 + 0.15 * on})`
            : "";
      }

      // A dark sky, and rain that falls the whole time.
      const storm = clamp(t / 1.0) * (1 - clamp((t - 5.0) / 1.3));
      skyDome(c, w, h, "8,18,38", 0.6 * storm);
      skyDome(c, w, h, "40,70,120", 0.12 * storm, 0.5);
      rain(c, t, storm, ground.y + 6);
      c.save();
      c.translate(ground.x, ground.y);
      c.lineWidth = 1;
      for (const p of puddles) {
        const k = (t / p.period + p.offset) % 1;
        c.strokeStyle = `rgba(200,230,255,${0.5 * (1 - k) * storm})`;
        c.beginPath();
        c.ellipse(p.x * ground.halfWidth, p.y * ground.halfWidth * 0.14, 1 + k * 7, (1 + k * 7) * 0.3, 0, 0, 7);
        c.stroke();
      }
      c.restore();

      // The ground: a cool glow, and rings that spread over it like ripples.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, 0.3);
      glow(c, 0, 0, ground.halfWidth * 1.5, `rgba(80,190,255,${0.3 * power})`);
      c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const phase = (t * 0.75 + i / 3) % 1;
        c.strokeStyle = `rgba(190,235,255,${0.5 * (1 - phase) * power})`;
        c.beginPath();
        c.arc(0, 0, ground.halfWidth * (0.2 + 1.05 * phase), 0, 7);
        c.stroke();
      }
      c.restore();

      if (t > 0.15) {
        const img = getTide()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          reach,
          power,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: height * quality,
        });
        if (img) {
          c.globalCompositeOperation = "source-over";
          c.drawImage(img, 0, 0, w, h);
        }
      }

      // The spray.
      c.globalCompositeOperation = "lighter";
      for (const d of drops) {
        const age = t - d.born;
        if (age < 0 || age > 1.3) continue;
        const frontAtBirth = Math.min(reachAt(d.born), 1.1) - d.behind;
        const x = ground.x + d.side * ground.halfWidth * Math.max(frontAtBirth, 0) + d.side * d.vx * age;
        const y = ground.y - height * 0.35 - d.vy * age + 420 * age * age * 0.5;
        const fade = 1 - age / 1.3;
        glow(c, x, y, d.s * 3, `rgba(200,240,255,${0.9 * fade * power})`);
      }
      c.globalCompositeOperation = "source-over";

      if (t > 0.5 && !shaken) {
        shaken = true;
        stage?.animate(
          [0, -2, 2, -1, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          500,
        );
      }
    };
  },
};

export default water;
