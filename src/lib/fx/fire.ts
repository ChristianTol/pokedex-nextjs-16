import { withScene } from "./scenes";
import { getFlame, releaseFlame } from "./flame";
import type { FxEffect } from "./types";

/** Fire: a wave of flames rolls out over the ground under the Pokémon. */
const fire: FxEffect = {
  duration: 7.6,
  pace: 1.3,
  dispose: releaseFlame,
  create(w, h, { stage, sprite, ground: given }) {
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
    const embers = Array.from({ length: 55 }, () => ({
      born: rnd(0.6, 4.8),
      x: rnd(-0.95, 0.95),
      rise: rnd(80, 240),
      drift: rnd(-22, 22),
      s: rnd(1, 3),
    }));
    // Coals on the ground, glowing in the heat.
    const coals = Array.from({ length: 34 }, () => ({
      x: rnd(-1, 1),
      y: rnd(-1, 1),
      r: rnd(3, 8),
      speed: rnd(4, 9),
      phase: rnd(0, 6),
    }));
    // Black smoke that billows up out of the fire and thins out high above it.
    const smoke = Array.from({ length: 34 }, () => ({
      born: rnd(0.7, 5.0),
      x: rnd(-0.8, 0.8),
      rise: rnd(120, 280),
      drift: rnd(-40, 40),
      r: rnd(14, 30),
      life: rnd(1.8, 2.6),
      phase: rnd(0, 6),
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
      const reach = clamp((t - 0.25) / 1.7) * 1.05;
      const tail = clamp((t - 3.6) / 3.0) * 1.35;
      const power = clamp(t / 0.9) * (1 - clamp((t - 4.0) / 3.2));

      // The Pokémon swells with the fire it unleashes, and glows warm.
      if (sprite) {
        sprite.style.translate = power > 0.01 ? `0px ${-3 * power}px` : "";
        sprite.style.rotate = "";
        sprite.style.scale = "";
        const flick = 0.85 + 0.15 * Math.sin(t * 13);
        sprite.style.filter =
          power > 0.02
            ? `sepia(${0.3 * power}) saturate(${1 + 0.5 * power}) brightness(${1 + 0.12 * power}) drop-shadow(0 0 ${6 * power}px rgba(255,200,80,${0.9 * power})) drop-shadow(0 0 ${16 * power * flick}px rgba(255,90,20,${0.95 * power}))`
            : "";
      }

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
          height: ground.height * 1.8 * quality,
        });
        if (img) {
          c.globalCompositeOperation = "source-over";
          c.drawImage(img, 0, 0, w, h);
        }
      }

      // Glowing coals on the ground that the flames feed on.
      if (power > 0) {
        c.globalCompositeOperation = "lighter";
        for (const co of coals) {
          const on = clamp((reach - Math.abs(co.x)) / 0.2) * power;
          if (on <= 0) continue;
          const pulse = 0.6 + 0.4 * Math.sin(t * co.speed + co.phase);
          glow(c, ground.x + co.x * ground.halfWidth, ground.y + co.y * ground.halfWidth * 0.22, co.r, `rgba(255,${110 + 50 * pulse | 0},30,${0.5 * on * pulse})`);
        }
        c.globalCompositeOperation = "source-over";
      }

      // Black smoke rising: dark, soft billows that grow and thin out as they climb.
      for (const sm of smoke) {
        const age = (t - sm.born) / sm.life;
        if (age < 0 || age > 1) continue;
        const e = 1 - (1 - age) ** 1.6;
        const x = ground.x + sm.x * ground.halfWidth + sm.drift * e + Math.sin(age * 5 + sm.phase) * 9 * age;
        const y = ground.y - 14 - sm.rise * e;
        const r = sm.r * (0.6 + 1.9 * age);
        const a = Math.sin(Math.min(age * 1.15, 1) * Math.PI) * 0.5 * Math.min(power * 1.5, 1);
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(12,8,8,${a})`);
        g.addColorStop(0.6, `rgba(26,18,16,${a * 0.6})`);
        g.addColorStop(1, "rgba(30,20,18,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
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

export default withScene(fire, "fire");
