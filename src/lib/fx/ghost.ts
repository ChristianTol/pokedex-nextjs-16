import { getPlasma, releasePlasma } from "./plasma";
import type { FxEffect } from "./types";

type Bolt = { pts: [number, number][]; main: boolean };

/** Ghost: Shadow Ball. */
const ghost: FxEffect = {
  duration: 3.4,
  dispose: releasePlasma,
  create(w, h, { stage, sprite, beam }) {
    const cx = w / 2;
    const cy = h * 0.6;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const motes = Array.from({ length: 110 }, () => ({
      a: rnd(0, 7),
      r: rnd(70, 230),
      d: rnd(0, 1),
      s: rnd(1.5, 4),
    }));
    const sparks = Array.from({ length: 90 }, () => ({
      a: rnd(0, 7),
      v: rnd(90, 420),
      s: rnd(2, 6),
    }));
    const orbit = Array.from({ length: 34 }, () => ({
      a: rnd(0, 7),
      d: rnd(1.1, 1.75),
      v: rnd(1.5, 4),
      tilt: rnd(-1.2, 1.2),
      s: rnd(0.02, 0.055),
    }));
    let hit = false;
    let bolts: Bolt[] = [];
    let boltTime = -1;

    function glow(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      inner: string,
      outer: string,
    ) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }

    // Branching lightning, in units of the radius.
    function makeBolt(a: number, d: number, len: number, out: Bolt[]) {
      const pts: [number, number][] = [[Math.cos(a) * d, Math.sin(a) * d]];
      for (let k = 0; k < 6; k++) {
        a += rnd(-0.22, 0.22);
        d += len / 6;
        pts.push([Math.cos(a) * d, Math.sin(a) * d]);
        if (k === 2 && len > 0.5) makeBolt(a + rnd(-0.6, 0.6), d, len * 0.4, out);
      }
      out.push({ pts, main: len > 0.5 });
    }

    function orbiters(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      t: number,
      front: boolean,
    ) {
      for (const o of orbit) {
        const a = o.a + t * o.v;
        if ((Math.sin(a) > 0) !== front) continue;
        const ex = Math.cos(a) * r * o.d;
        const ey = Math.sin(a) * r * o.d * 0.35;
        glow(
          c,
          x + ex * Math.cos(o.tilt) - ey * Math.sin(o.tilt),
          y + ex * Math.sin(o.tilt) + ey * Math.cos(o.tilt),
          r * o.s * 3,
          "rgba(235,200,255,.95)",
          "rgba(140,50,255,0)",
        );
      }
    }

    function ball(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      t: number,
    ) {
      if (r < 1) return;
      const img = getPlasma()?.render(t);
      if (img) {
        c.drawImage(img, x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
      } else {
        glow(c, x, y, r * 2.2, "rgba(140,60,255,.6)", "rgba(60,0,120,0)");
        glow(c, x, y, r * 1.1, "#05000c", "rgba(150,70,255,.9)");
      }

      c.globalCompositeOperation = "lighter";
      // Lightning, renewed 18 times a second.
      if (t - boltTime > 1 / 18) {
        boltTime = t;
        bolts = [];
        for (let i = 0; i < 3; i++) makeBolt(rnd(0, 7), 0.9, rnd(0.6, 1.1), bolts);
      }
      c.lineJoin = "round";
      for (const bolt of bolts) {
        c.beginPath();
        for (const [px, py] of bolt.pts) c.lineTo(x + px * r, y + py * r);
        for (const [width, color] of [
          [7, "rgba(150,60,255,.35)"],
          [1.6, "rgba(245,225,255,.95)"],
        ] as const) {
          c.lineWidth = bolt.main ? width : width * 0.6;
          c.strokeStyle = color;
          c.stroke();
        }
      }
      orbiters(c, x, y, r, t, true);
      c.globalCompositeOperation = "source-over";
    }

    return (c, t) => {
      // 1. Charging up.
      if (t < 1.6) {
        c.globalCompositeOperation = "lighter";
        for (const m of motes) {
          const p = clamp((t - m.d * 0.7) / 0.9);
          if (p <= 0 || p >= 1) continue;
          const r = m.r * (1 - p * p);
          const a = m.a + p * 4;
          glow(
            c,
            cx + Math.cos(a) * r,
            cy + Math.sin(a) * r,
            m.s * 3,
            "rgba(190,130,255,.9)",
            "rgba(120,40,220,0)",
          );
        }
        c.globalCompositeOperation = "source-over";
      }
      // 2. The ball grows, 3. and is fired at you.
      if (t > 0.25 && t < 2.35) {
        const grow = clamp((t - 0.25) / 1.35);
        const shot = clamp((t - 1.85) / 0.5);
        for (let i = 4; i > 0 && shot > 0; i--) {
          const q = clamp(shot - i * 0.09);
          glow(
            c,
            cx,
            cy + (h * 0.5 - cy) * q,
            46 + q ** 3 * w * 0.7,
            `rgba(130,50,240,${0.3 / i})`,
            "rgba(60,0,120,0)",
          );
        }
        ball(
          c,
          cx,
          cy + (h * 0.5 - cy) * shot,
          46 * (1 - (1 - grow) ** 3) + shot ** 3 * w * 0.7,
          t,
        );
      }
      // 4. The impact.
      if (t >= 2.35) {
        const p = clamp((t - 2.35) / 1.0);
        const fade = 1 - p;
        const ease = 1 - fade ** 3;
        if (!hit) {
          hit = true;
          stage?.animate(
            [0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            450,
          );
          beam?.animate(
            [1, 0.15, 0.9, 0.3, 1].map((opacity) => ({ opacity })),
            600,
          );
          navigator.vibrate?.(60);
        }
        c.fillStyle = `rgba(70,15,130,${0.75 * fade ** 2})`;
        c.fillRect(0, 0, w, h);
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 3; i++) {
          c.strokeStyle = `rgba(196,140,255,${fade})`;
          c.lineWidth = 12 * fade + 1;
          c.beginPath();
          c.arc(cx, h * 0.5, ease * w * (0.75 - i * 0.18), 0, 7);
          c.stroke();
        }
        for (const s of sparks) {
          const d = s.v * ease;
          glow(
            c,
            cx + Math.cos(s.a) * d,
            h * 0.5 + Math.sin(s.a) * d,
            s.s * 3 * fade + 0.1,
            `rgba(210,160,255,${fade})`,
            "rgba(120,40,220,0)",
          );
        }
        c.globalCompositeOperation = "source-over";
      }
      // The sprite recoils when the ball is fired.
      if (sprite) {
        sprite.style.scale =
          t > 1.85 && t < 2.3
            ? String(1 - 0.1 * Math.sin(((t - 1.85) / 0.45) * Math.PI))
            : "";
      }
    };
  },
};

export default ghost;
