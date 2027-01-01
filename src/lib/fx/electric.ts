import { withScene } from "./scenes";
import { getShock, releaseShock } from "./shock";
import { softFlash } from "./shapes";
import type { FxEffect } from "./types";

/** Electric: shockwaves of lightning spread from the Pokémon. */
const electric: FxEffect = {
  duration: 3.2,
  pace: 1.9,
  dispose: releaseShock,
  create(w, h, { stage, sprite, ground: given }) {
    // Phones draw the lightning smaller and scale it up: less memory, less heat.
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
    // The middle of the Pokémon, where the waves start.
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.25;
    const radius = ground.halfWidth * 1.6;

    // Short crackling arcs around the Pokémon, renewed ~16 times a second.
    let arcs: [number, number][][] = [];
    let arcsAt = -1;
    function makeArcs() {
      arcs = Array.from({ length: 7 }, () => {
        let a = rnd(0, 7);
        let x = cx + Math.cos(a) * rnd(25, ground.halfWidth * 0.9);
        let y = cy + Math.sin(a) * rnd(25, ground.height * 0.9);
        const pts: [number, number][] = [[x, y]];
        for (let k = 0; k < 6; k++) {
          a += rnd(-1.1, 1.1);
          x += Math.cos(a) * rnd(5, 12);
          y += Math.sin(a) * rnd(5, 12);
          pts.push([x, y]);
        }
        return pts;
      });
    }
    let hit = false;

    return (c, t) => {
      const p1 = clamp((t - 0.12) / 1.4);
      const p2 = clamp((t - 1.2) / 1.5);

      // The flash of the first hit.
      if (t < 0.3) {
        softFlash(c, w, h, "225,240,255", 0.55 * (1 - t / 0.3) ** 2);
      }

      // The ground lights up under every wave.
      const glowPower = Math.max(1 - p1, 0) * (t > 0.12 ? 1 : 0) + 0.6 * Math.max(1 - p2, 0) * (p2 > 0 ? 1 : 0);
      if (glowPower > 0) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.translate(ground.x, ground.y);
        c.scale(1, 0.3);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.5);
        g.addColorStop(0, `rgba(255,214,80,${0.35 * Math.min(glowPower, 1)})`);
        g.addColorStop(1, "rgba(255,160,0,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, ground.halfWidth * 1.5, 0, 7);
        c.fill();
        c.restore();
      }

      if (t > 0.1) {
        const img = getShock()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          p1,
          p2,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: ground.height * quality,
          radius: radius * quality,
        });
        if (img) {
          c.globalCompositeOperation = "lighter";
          c.drawImage(img, 0, 0, w, h);
          c.globalCompositeOperation = "source-over";
        }
      }

      // Crackling arcs around the Pokémon, until the waves have passed.
      const crackle = clamp((t - 0.1) / 0.2) * (1 - clamp((t - 2.2) / 0.8));
      if (crackle > 0) {
        if (t - arcsAt > 1 / 32) {
          arcsAt = t;
          makeArcs();
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineJoin = "round";
        for (const pts of arcs) {
          c.beginPath();
          pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          for (const [width, color] of [
            [5, `rgba(110,170,255,${0.3 * crackle})`],
            [1.5, `rgba(240,248,255,${0.95 * crackle})`],
          ] as const) {
            c.lineWidth = width;
            c.strokeStyle = color;
            c.stroke();
          }
        }
        c.restore();
      }

      if (!hit && t > 0.12) {
        hit = true;
        stage?.animate(
          [0, -9, 8, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          450,
        );
        navigator.vibrate?.([40, 40, 30]);
      }
      // The Pokémon flickers, as if the current runs through it, and it swells with power at every hit.
      if (sprite) {
        const spasm = Math.max(t > 0.12 ? Math.exp(-(t - 0.12) * 4.5) : 0, t > 1.2 ? 0.8 * Math.exp(-(t - 1.2) * 4.5) : 0);
        sprite.style.translate = spasm > 0.02 ? `0px ${-3 * spasm}px` : "";
        sprite.style.rotate = "";
        sprite.style.scale = spasm > 0.02 ? String(1 + 0.06 * spasm) : "";
        // a yellow glow that crackles, strongest at the hits
        const glow = clamp(t / 0.15) * (1 - clamp((t - 2.3) / 0.8));
        const flash = t > 0.12 && t < 0.8 && Math.floor(t * 24) % 2 === 0 ? "brightness(2.2) saturate(0.35) " : "";
        sprite.style.filter =
          glow > 0.02
            ? `${flash}drop-shadow(0 0 ${(5 + 8 * spasm) * glow}px rgba(255,250,170,${0.9 * glow})) drop-shadow(0 0 ${(12 + 14 * spasm) * glow * (0.8 + 0.2 * Math.sin(t * 61))}px rgba(255,210,30,${0.95 * glow}))`
            : "";
      }
    };
  },
};

export default withScene(electric, "electric");
