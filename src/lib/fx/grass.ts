import { withScene } from "./scenes";
import { getPetals, releasePetals } from "./petals";
import type { FxEffect } from "./types";

/** Grass: Petal Dance. A whirlwind of petals climbs around the Pokémon. */
const grass: FxEffect = {
  duration: 11.9,
  pace: 1,
  dispose: releasePetals,
  create(w, h, { stage, sprite, ground: given }) {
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
    const height = Math.min(ground.height * 2.5, ground.y - 30);   // all the way up the light beam
    // At the end the vines and the grass sink back into the ground instead of vanishing.
    const SINK_AT = 9.4;
    // Blades of grass that grow out of the foot, sway in the wind and are blown flat at the end.
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const unit = Math.max(ground.height / 110, 0.7);
    const blades = Array.from({ length: 90 }, () => {
      const a = rnd(0, Math.PI * 2);
      const r = Math.sqrt(Math.random()) * 0.95;
      return {
        x: ground.x + Math.cos(a) * r * ground.halfWidth,
        y: ground.y + Math.sin(a) * r * ground.halfWidth * 0.14,
        len: rnd(14, 40) * unit,
        wid: rnd(1.6, 3) * unit,
        born: rnd(0.2, 1.5),
        phase: rnd(0, 6),
        shade: rnd(0, 1),
      };
    }).sort((p, q) => p.y - q.y);
    // The light beam: as wide as the foot at the bottom, wider at the top.
    const footA = ground.halfWidth;
    const beamTop = ground.y - ground.height * 2.5 - 16;
    const topY = Math.max(24, beamTop);
    const widen = (footA * 0.583) / (ground.y - beamTop);
    const topA = Math.min(footA + (ground.y - topY) * widen, w / 2 - 4);
    const vines = [-1, 1].flatMap((side) =>
      [0, 1].map((k) => ({
        side,
        k,
        delay: k * 0.35 + (side > 0 ? 0.15 : 0),
        phase: rnd(0, 6),
        amp: rnd(4, 7) * unit,
        leaves: Array.from({ length: 14 }, (_, i) => ({
          s: 0.06 + (i / 14) * 0.9 + rnd(-0.02, 0.02),
          size: rnd(5, 9.5) * unit,
          flip: i % 2 ? 1 : -1,
          lean: rnd(0.5, 1.0),
          shade: rnd(0, 1),
        })),
        curls: [rnd(0.25, 0.4), rnd(0.55, 0.7), rnd(0.8, 0.92)],
      })),
    );
    /** A point of a vine: s = 0 at the ground, 1 at the top. */
    const vinePoint = (v: (typeof vines)[number], s: number): [number, number] => {
      const u = 1 - s * 0.88;
      const half = footA + (topA - footA) * (1 - u);
      const sway = Math.sin(s * 11 + v.phase) * v.amp * (0.4 + s);
      return [ground.x + v.side * (half - 7 * unit - v.k * 9 * unit) - v.side * sway, topY + (ground.y - topY) * u];
    };
    function drawVines(c: CanvasRenderingContext2D, t: number, power: number) {
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";
      for (const v of vines) {
        const p = smooth(0.3 + v.delay, 2.5 + v.delay, t) * (1 - smooth(SINK_AT + v.delay, SINK_AT + v.delay + 1.8, t));
        if (p <= 0.01) continue;
        const N = 40;
        c.globalAlpha = power;
        // the stem: a dark line with a lighter one on top
        for (const [wd, col] of [
          [3.2 * unit, "rgb(34,88,36)"],
          [1.4 * unit, "rgb(120,200,95)"],
        ] as const) {
          c.strokeStyle = col;
          c.lineWidth = wd;
          c.beginPath();
          for (let i = 0; i <= N; i++) {
            const s = (i / N) * p;
            const [x, y] = vinePoint(v, s);
            if (i) c.lineTo(x, y);
            else c.moveTo(x, y);
          }
          c.stroke();
        }
        // curls (tendrils)
        c.strokeStyle = "rgb(120,200,95)";
        c.lineWidth = 1.2 * unit;
        for (const cs of v.curls) {
          const g = clamp((p - cs) / 0.12);
          if (g <= 0) continue;
          const [x, y] = vinePoint(v, cs);
          c.beginPath();
          c.arc(x - v.side * 7 * unit * g, y, 5 * unit * g, 0, Math.PI * 1.6 * g);
          c.stroke();
        }
        // leaves: they unfold after the tip has passed
        for (const lf of v.leaves) {
          const g = clamp((p - lf.s) / 0.14);
          if (g <= 0) continue;
          const [x, y] = vinePoint(v, lf.s);
          const sz = lf.size * (1 - (1 - g) ** 2);
          const flutter = 0.1 * Math.sin(t * 5 + lf.s * 20 + v.phase);
          c.save();
          c.translate(x, y);
          c.rotate(-Math.PI / 2 + lf.flip * (0.5 + 0.5 * lf.lean) + flutter);
          const lg = c.createLinearGradient(0, 0, sz * 2, 0);
          lg.addColorStop(0, `rgb(${Math.round(40 + 30 * lf.shade)},110,45)`);
          lg.addColorStop(1, `rgb(${Math.round(120 + 50 * lf.shade)},220,95)`);
          c.fillStyle = lg;
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(sz * 0.8, -sz * 0.8, sz * 2, 0);
          c.quadraticCurveTo(sz * 0.8, sz * 0.8, 0, 0);
          c.fill();
          c.strokeStyle = "rgba(20,70,25,0.6)";
          c.lineWidth = 0.8;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(sz * 1.8, 0);
          c.stroke();
          c.restore();
        }
      }
      c.restore();
    }
    // The petals turn at full speed, then slow down as they come down.
    const FALL_AT = 7.5;
    const turnSpeed = (x: number) => 1 - 0.92 * smooth(FALL_AT, FALL_AT + 2.4, x);
    let shaken = false;

    return (c, t) => {
      const power = smooth(0, 1.4, t) * (1 - smooth(11.1, 11.7, t));
      const burst = smooth(FALL_AT, FALL_AT + 1.4, t); // the petals come down and settle

      // The Pokémon stands firm in the whirlwind it calls up.
      if (sprite) {
        const size = clamp(t / 0.7) * (1 - burst);
        sprite.style.rotate = "";
        sprite.style.translate = size > 0.01 ? `0px ${-3 * size}px` : "";
        sprite.style.scale = "";
        // the glow stays until the grass and the plants creep back into the ground
        const gl = clamp(t / 0.7) * (1 - smooth(SINK_AT, SINK_AT + 1.8, t));
        sprite.style.filter =
          gl > 0.02
            ? `drop-shadow(0 0 ${5 * gl}px rgba(190,255,120,${0.9 * gl})) drop-shadow(0 0 ${15 * gl * (0.85 + 0.15 * Math.sin(t * 4))}px rgba(70,220,70,${0.95 * gl}))`
            : "";
      }

      // The wind: slanted rings of light that turn around the Pokémon.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const rx = ground.halfWidth * (0.55 + 0.2 * i) * (1 + burst * 0.15);
        const cy = ground.y - height * (0.12 + 0.2 * i);
        const start = t * (2.2 - i * 0.3) + i * 1.7;
        c.strokeStyle = `rgba(190,255,170,${0.2 * power * (1 - burst)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(ground.x, cy, rx, rx * 0.28, 0, start, start + 1.3);
        c.stroke();
      }
      let spinT = 0;
      for (let x = 0; x < t; x += 0.02) spinT += turnSpeed(x) * Math.min(0.02, t - x);

      // Vines that climb the two edges of the light beam, with leaves and curls.
      drawVines(c, t, smooth(0, 1.4, t));

      // The grass: blades that grow, lean with the wind and flutter.
      c.save();
      for (const b of blades) {
        const grow = smooth(b.born, b.born + 0.7, t) * (1 - smooth(SINK_AT + b.born * 0.5, SINK_AT + b.born * 0.5 + 1.2, t));
        if (grow <= 0.01) continue;
        const len = b.len * grow;
        const wind = 0.28 + 0.12 * Math.sin(t * 3 + b.phase) * (1 - burst * 0.7) + 0.2 * smooth(0.5, 2.0, t);
        const tipX = b.x + len * wind * 1.4;
        const tipY = b.y - len;
        const cpx = b.x + len * wind * 0.2;
        const cpy = b.y - len * 0.6;
        const g2 = c.createLinearGradient(b.x, b.y, tipX, tipY);
        g2.addColorStop(0, `rgb(${Math.round(30 + 20 * b.shade)},${Math.round(95 + 30 * b.shade)},40)`);
        g2.addColorStop(1, `rgb(${Math.round(130 + 40 * b.shade)},${Math.round(225 - 20 * b.shade)},90)`);
        c.fillStyle = g2;
        c.globalAlpha = smooth(0, 1.4, t);
        c.beginPath();
        c.moveTo(b.x - b.wid, b.y);
        c.quadraticCurveTo(cpx - b.wid * 0.6, cpy, tipX, tipY);
        c.quadraticCurveTo(cpx + b.wid * 0.6, cpy, b.x + b.wid, b.y);
        c.closePath();
        c.fill();
      }
      c.restore();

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
          fall: Math.max(0, t - FALL_AT),
          spinT,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: height * quality,
          widen: 0.583 / (ground.height * 2.5 + 16) / quality,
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

export default withScene(grass, "grass");
