import { withScene } from "./scenes";
import { getPulse, releasePulse } from "./pulse";
import { softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Psychic: a magic circle lights up on the ground, stones are lifted by
 * the mind and circle the Pokémon while it floats up, and a last pulse of
 * prismatic rings throws them out.
 */
const psychic: FxEffect = {
  duration: 11.2,
  dispose: releasePulse,
  create(w, h, { stage, sprite, ground: given }) {
    // Phones draw the pulses smaller and scale them up: less memory, less heat.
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
    const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
    // The middle of the Pokémon, where the orbit is.
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.15;
    const lift = ground.height * 0.18;
    const FLAT = 0.14; // the ground is seen at a sharp angle
    const PULSE_AT = 3.6; // when the stones are thrown out

    // Rocks that are lifted off the ground.
    const stones = Array.from({ length: 16 }, () => ({
      sx: ground.x + rnd(-0.85, 0.85) * ground.halfWidth,
      sy: ground.y + rnd(-1, 1) * ground.halfWidth * FLAT * 0.6,
      liftAt: rnd(0.4, 1.7),
      angle: rnd(0, Math.PI * 2),
      speed: rnd(0.9, 1.7) * (Math.random() < 0.5 ? -1 : 1),
      orbit: ground.halfWidth * rnd(0.7, 1.15),
      dy: rnd(-0.8, 0.8) * ground.height,
      size: rnd(7, 15),
      spin: rnd(-3, 3),
      // an irregular outline, as a radius at every corner
      radii: Array.from({ length: 6 }, () => rnd(0.6, 1.15)),
      // light and shade of every facet, and the cracks in the stone
      facets: Array.from({ length: 6 }, () => rnd(-0.3, 0.3)),
      cracks: Array.from({ length: 2 + Math.floor(Math.random() * 2) }, () => {
        const a = rnd(0, Math.PI * 2);
        const pts: [number, number][] = [[Math.cos(a) * 0.9, Math.sin(a) * 0.9]];
        let b = a + Math.PI + rnd(-0.5, 0.5);
        for (let i = 0; i < 4; i++) {
          const [lx, ly] = pts[pts.length - 1];
          b += rnd(-0.7, 0.7);
          pts.push([lx + Math.cos(b) * rnd(0.2, 0.4), ly + Math.sin(b) * rnd(0.2, 0.4)]);
        }
        return pts;
      }),
    }));

    // The glyphs on the circle: short marks at fixed places on every ring.
    const glyphs = Array.from({ length: 3 }, () =>
      Array.from({ length: 12 }, () => ({
        kind: Math.floor(Math.random() * 3),
        size: rnd(0.045, 0.08),
      })),
    );

    /**
     * A magic circle: rings, a star, and glyphs, flat on the ground. The points
     * are flattened by hand (not with a canvas transform), so every line keeps
     * the same thickness all the way round.
     */
    function mandala(c: CanvasRenderingContext2D, t: number, alpha: number) {
      const R = ground.halfWidth;
      const rings = [
        { r: 1.0, rot: t * 0.35, points: 6 },
        { r: 0.74, rot: -t * 0.55, points: 6 },
        { r: 0.46, rot: t * 0.8, points: 3 },
      ];
      c.save();
      c.translate(ground.x, ground.y);
      c.lineJoin = "round";
      c.lineCap = "round";
      for (const [color, width, base] of [
        ["150,60,255", 5, 0.22],
        ["225,170,255", 1.5, 0.95],
      ] as const) {
        c.strokeStyle = `rgba(${color},${base * alpha})`;
        c.lineWidth = width;
        rings.forEach((ring, ri) => {
          const cs = Math.cos(ring.rot);
          const sn = Math.sin(ring.rot);
          // a point of this ring: turned with the ring, then flattened
          const P = (x: number, y: number): [number, number] => [
            x * cs - y * sn,
            (x * sn + y * cs) * FLAT,
          ];
          const path = (pts: [number, number][], close = false) => {
            c.beginPath();
            pts.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y)));
            if (close) c.closePath();
            c.stroke();
          };
          const rr = R * ring.r;
          // the ring itself
          c.beginPath();
          c.ellipse(0, 0, rr, rr * FLAT, 0, 0, 7);
          c.stroke();
          // a star that points at the corners of the ring
          const n = ring.points;
          const corners = Array.from({ length: n }, (_, k) => {
            const a = (k / n) * Math.PI * 2 + (n === 3 ? Math.PI / 2 : 0);
            return P(Math.cos(a) * rr * 0.97, Math.sin(a) * rr * 0.97);
          });
          if (n === 6) {
            path([corners[0], corners[2], corners[4]], true);
            path([corners[1], corners[3], corners[5]], true);
          } else {
            path(corners, true);
          }
          // glyphs around the ring: a dash, a circle with a dot, a cross
          glyphs[ri].forEach((gl, k) => {
            const a = (k / glyphs[ri].length) * Math.PI * 2;
            const gx = Math.cos(a) * R * (ring.r + 0.09);
            const gy = Math.sin(a) * R * (ring.r + 0.09);
            const sz = R * gl.size * 0.6;
            const ca = Math.cos(a + Math.PI / 2);
            const sa = Math.sin(a + Math.PI / 2);
            // a point of the glyph, turned along the ring
            const G = (x: number, y: number) => P(gx + x * ca - y * sa, gy + x * sa + y * ca);
            if (gl.kind === 0) {
              path([G(-sz, 0), G(sz, 0)]);
            } else if (gl.kind === 1) {
              path(
                Array.from({ length: 11 }, (_, m) => {
                  const b = (m / 10) * Math.PI * 2;
                  return G(Math.cos(b) * sz * 0.8, Math.sin(b) * sz * 0.8);
                }),
              );
              path([G(0, 0), G(0.4, 0)]);
            } else {
              path([G(-sz, 0), G(sz, 0)]);
              path([G(0, -sz), G(0, sz)]);
            }
          });
        });
      }
      c.restore();
    }

    /** A floating stone: an irregular piece, dark with a lit edge, in a glow. */
    function stone(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      s: (typeof stones)[number],
      rot: number,
      scale: number,
      alpha: number,
      charge = 0.4,
    ) {
      const size = s.size * scale;
      c.save();
      c.translate(x, y);
      c.globalAlpha = alpha;
      c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(0, 0, 0, 0, 0, size * 2.6);
      g.addColorStop(0, "rgba(255,100,200,0.4)");
      g.addColorStop(1, "rgba(220,50,160,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, size * 2.6, 0, 7);
      c.fill();
      c.globalCompositeOperation = "source-over";
      c.rotate(rot);
      const n = s.radii.length;
      const pts = s.radii.map((r, i): [number, number] => {
        const a = (i / n) * Math.PI * 2;
        const rr = r * size;
        return [Math.cos(a) * rr, Math.sin(a) * rr];
      });
      const fillGrad = c.createLinearGradient(-size, -size, size, size);
      fillGrad.addColorStop(0, "rgb(225,105,185)");
      fillGrad.addColorStop(1, "rgb(115,35,95)");
      c.fillStyle = fillGrad;
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.fill();
      // facets: the light falls from the top left
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const k = s.facets[i];
        c.fillStyle = k > 0 ? `rgba(255,200,235,${k * 0.6})` : `rgba(30,0,30,${-k * 0.9})`;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(pts[i][0], pts[i][1]);
        c.lineTo(pts[j][0], pts[j][1]);
        c.closePath();
        c.fill();
      }
      c.strokeStyle = "rgba(255,205,240,0.9)";
      c.lineWidth = 1;
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.stroke();
      // cracks: dark lines with the psychic light shining out of them
      c.lineJoin = "round";
      c.lineCap = "round";
      for (const [color, width, a2] of [
        ["35,0,30", 1.6, 0.85],
        ["255,140,225", 0.9, 0.35 + 0.6 * charge],
      ] as const) {
        c.strokeStyle = `rgba(${color},${a2})`;
        c.lineWidth = width;
        for (const cr of s.cracks) {
          c.beginPath();
          cr.forEach(([px, py], i) => (i ? c.lineTo(px * size, py * size) : c.moveTo(px * size, py * size)));
          c.stroke();
        }
      }
      c.restore();
    }

    const PULSES = [0, 0.5, 1.0];
    const struck = [false, false, false];

    return (c, t) => {
      const power = clamp(t / 0.5) * (1 - clamp((t - 10.2) / 0.8));

      // The Pokémon floats up, and gets a purple glow that stays until the magic circle is gone.
      const held =
        ease((t - 0.5) / 1.9) * (1 - ease((t - 6.8) / 3.6));
      // every pulse hits like a blast: the stage shakes, the screen flashes and the Pokémon is shaken about
      let shock = 0;
      PULSES.forEach((d, i) => {
        const a = t - PULSE_AT - d;
        if (a < 0) return;
        if (!struck[i]) {
          struck[i] = true;
          const amp = 4 + 2 * i;
          stage?.animate(
            [0, -amp, amp, -amp * 0.7, amp * 0.5, -amp * 0.3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            520,
          );
          navigator.vibrate?.(i === 0 ? [60, 30, 50] : 40);
        }
        shock += Math.exp(-a * 4);
        softFlash(c, w, h, "215,170,255", 0.18 * Math.exp(-a * 7) * power);
      });
      if (sprite) {
        sprite.style.translate = `${Math.sin(t * 95) * 3 * Math.min(shock, 1.5)}px ${-lift * held + Math.sin(t * 77) * 2 * Math.min(shock, 1.5)}px`;
        // the glow comes on as before, and stays until the magic circle and the background fade away
        const glow = ease((t - 0.5) / 1.9) * (1 - clamp((t - 10.2) / 0.8));
        sprite.style.filter =
          glow > 0.02
            ? `drop-shadow(0 0 ${10 * glow}px rgba(190,100,255,${0.9 * glow}))`
            : "";
      }

      // The magic circle on the ground, a glow under it.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, FLAT);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.15);
      gg.addColorStop(0, `rgba(150,60,255,${0.4 * power})`);
      gg.addColorStop(1, "rgba(90,20,200,0)");
      c.fillStyle = gg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.15, 0, 7);
      c.fill();
      c.restore();
      c.save();
      c.globalCompositeOperation = "lighter";
      mandala(c, t, power * ease(t / 0.7));
      c.restore();

      // A soft glow around the Pokémon, breathing, while stones circle it.
      const breath = held * (0.7 + 0.3 * Math.sin(t * 5));
      if (breath > 0.01) {
        c.save();
        c.globalCompositeOperation = "lighter";
        const aura = c.createRadialGradient(cx, cy - lift * held, 0, cx, cy - lift * held, ground.height * 1.5);
        aura.addColorStop(0, `rgba(160,70,255,${0.28 * breath})`);
        aura.addColorStop(1, "rgba(100,30,220,0)");
        c.fillStyle = aura;
        c.fillRect(0, 0, w, h);
        c.restore();
      }

      // The stones: lifted, in orbit, and thrown out by the pulse.
      const drawStone = (s: (typeof stones)[number], back: boolean) => {
        const up = ease((t - s.liftAt) / 1.9);
        if (t < s.liftAt) {
          // not lifted yet: it trembles on the ground
          if (!back) return;
          stone(c, s.sx + Math.sin(t * 40) * 0.6, s.sy, s, 0, 0.8, power * 0.8);
          return;
        }
        const a = s.angle + t * s.speed;
        const ox = cx + Math.cos(a) * s.orbit;
        const oy = cy - lift * held + s.dy * 0.6 + Math.sin(a) * s.orbit * 0.3;
        const behind = Math.sin(a) < 0;
        if (behind !== back) return;
        let x = s.sx + (ox - s.sx) * up;
        let y = s.sy + (oy - s.sy) * up;
        let alpha = power;
        let scale = (1 + 0.35 * Math.sin(a)) * (0.8 + 0.2 * up);
        if (t > PULSE_AT) {
          // thrown out from the middle
          const k = (t - PULSE_AT) / 0.9;
          const dx = ox - cx;
          const dy = oy - cy;
          const len = Math.max(Math.hypot(dx, dy), 1);
          x = ox + (dx / len) * k * ground.halfWidth * 1.4;
          y = oy + (dy / len) * k * ground.halfWidth * 0.5;
          alpha *= 1 - clamp(k);
          scale *= 1 + k * 0.4;
        }
        stone(c, x, y, s, t * s.spin, scale, alpha * (behind ? 0.55 : 1), 0.35 + 0.65 * clamp((t - 1.6) / (PULSE_AT - 1.6)) + (t > PULSE_AT ? 0.5 : 0));
      };
      for (const s of stones) drawStone(s, true);

      // The prismatic pulses: one at the end of the orbit, with two after it.
      const p: [number, number, number] = [
        clamp((t - PULSE_AT) / 5.2),
        clamp((t - PULSE_AT - 0.5) / 5.2),
        clamp((t - PULSE_AT - 1.0) / 5.2),
      ];
      if (p[0] > 0) {
        const img = getPulse()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          p,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          center: [cx * quality, (cy - lift * held) * quality],
          radius: ground.halfWidth * 1.5 * quality,
        });
        if (img) {
          c.save();
          c.globalCompositeOperation = "lighter";
          c.drawImage(img, 0, 0, w, h);
          c.restore();
        }
      }

      for (const s of stones) drawStone(s, false);
    };
  },
};

export default withScene(psychic, "psychic");
