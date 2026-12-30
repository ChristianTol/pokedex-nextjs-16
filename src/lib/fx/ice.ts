import { getSnow, releaseSnow } from "./snow";
import type { FxEffect } from "./types";

/**
 * Ice: crystals of ice slide down the inside of the two edges of the light
 * beam, in a thin cold mist, and pile up on the ground.
 */
const ice: FxEffect = {
  duration: 3.6,
  dispose: releaseSnow,
  create(w, h, { stage, ground: given }) {
    // Phones draw the mist smaller and scale it up: less memory, less heat.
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

    // The light beam (see `.dex-beam`): as wide as the disc at its foot and
    // about 1.6 times as wide at the top, which lies above the Pokémon. The
    // ice slides down its two slanting edges. The canvas may cut off the top.
    const footA = ground.halfWidth;
    const beamTop = ground.y - ground.height * 2.5 - 16;
    const topY = Math.max(24, beamTop);
    const widen = (footA * 0.583) / (ground.y - beamTop);
    const topA = Math.min(footA + (ground.y - topY) * widen, w / 2 - 4);
    const thick = ground.halfWidth * 0.24;
    const frontAt = (t: number) => clamp((t - 0.1) / 1.6) * 1.35;
    // A point on the beam's edge, `out` pixels outside it (negative: inside);
    // u: 0 = top, 1 = ground.
    const onEdge = (u: number, side: number, out: number): [number, number] => [
      ground.x + side * (footA + (topA - footA) * (1 - clamp(u)) + out),
      topY + (ground.y - topY) * u,
    ];

    // The crystals: long, angular pieces of ice, big and small.
    const shards = Array.from({ length: 56 }, () => {
      const size = rnd(5, 17);
      return {
        side: Math.random() < 0.5 ? -1 : 1,
        ahead: rnd(-0.55, 0.22),
        out: rnd(4, 95),
        len: size * rnd(1.5, 2.4),
        wid: size * rnd(0.55, 0.8),
        spin: rnd(-2.2, 2.2),
        tilt: rnd(-0.9, 0.9),
        hop: rnd(5, 9),
        phase: rnd(0, 6),
        lift: rnd(3, 16),
        // Where it comes to rest on the ground, and how it stands there.
        rest: rnd(-0.3, 0.3),
        restOut: rnd(10, footA * 0.9),
        restDy: rnd(-6, 10),
      };
    });
    shards.sort((a, b) => a.len - b.len); // the big ones in front
    let shaken = false;

    /**
     * A crystal: a hexagonal column with a pointed cap. Three faces show, side
     * by side, each with its own light and a gradient that goes from bright to
     * deep blue towards the foot. The base stands at (x, y).
     */
    function crystal(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      len: number,
      wid: number,
      rot: number,
      alpha: number,
    ) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.globalAlpha = alpha;
      const sh = -len * 0.66; // the shoulder, where the cap starts
      const ew = wid * 0.32; // the front edge of the hexagon hangs a little lower
      const third = wid / 3;
      const tip: [number, number] = [-wid * 0.08, -len];
      const poly = (pts: [number, number][], top: string, bottom: string, from: number, to: number) => {
        const g = c.createLinearGradient(0, from, 0, to);
        g.addColorStop(0, top);
        g.addColorStop(1, bottom);
        c.fillStyle = g;
        c.beginPath();
        pts.forEach(([px, py], n) => (n ? c.lineTo(px, py) : c.moveTo(px, py)));
        c.closePath();
        c.fill();
      };
      // the column
      poly([[-wid, 0], [-wid, sh], [-third, sh + ew], [-third, ew]], "rgb(190,230,255)", "rgb(70,130,205)", sh, 0);
      poly([[-third, ew], [-third, sh + ew], [third, sh + ew], [third, ew]], "rgb(225,246,255)", "rgb(105,170,235)", sh, ew);
      poly([[third, ew], [third, sh + ew], [wid, sh], [wid, 0]], "rgb(120,175,235)", "rgb(40,85,160)", sh, 0);
      // the cap: three facets that meet in the tip
      poly([[-wid, sh], tip, [-third, sh + ew]], "rgb(245,252,255)", "rgb(185,225,250)", -len, sh);
      poly([[-third, sh + ew], tip, [third, sh + ew]], "rgb(255,255,255)", "rgb(215,240,255)", -len, sh);
      poly([[third, sh + ew], tip, [wid, sh]], "rgb(190,225,252)", "rgb(120,175,235)", -len, sh);
      // sharp, bright edges, and a glint down the middle face
      c.strokeStyle = "rgba(255,255,255,0.85)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-wid, 0);
      c.lineTo(-wid, sh);
      c.lineTo(tip[0], tip[1]);
      c.lineTo(wid, sh);
      c.lineTo(wid, 0);
      c.moveTo(-third, ew);
      c.lineTo(-third, sh + ew);
      c.lineTo(tip[0], tip[1]);
      c.moveTo(third, ew);
      c.lineTo(third, sh + ew);
      c.lineTo(tip[0], tip[1]);
      c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.beginPath();
      c.moveTo(-third * 0.2, ew * 0.5);
      c.lineTo(-third * 0.2, sh * 0.8);
      c.stroke();
      c.restore();
    }

    return (c, t) => {
      const front = frontAt(t);
      const power = clamp(t / 0.25) * (1 - clamp((t - 2.8) / 0.7));
      const fade = 1 - clamp((t - 2.8) / 0.7);

      // A cold glow on the ground once the ice arrives.
      const arrive = clamp((front - 0.7) / 0.4) * power;
      if (arrive > 0) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.translate(ground.x, ground.y);
        c.scale(1, 0.3);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.4);
        g.addColorStop(0, `rgba(150,215,255,${0.35 * arrive})`);
        g.addColorStop(1, "rgba(100,180,255,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, ground.halfWidth * 1.4, 0, 7);
        c.fill();
        c.restore();
      }

      // A thin mist of snow, only a breath around the ice.
      if (t > 0.1) {
        const img = getSnow()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          front,
          power,
          topHalf: topA * quality,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: thick * quality,
          top: topY * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      // The crystals slide down with the head and stay on the ground.
      for (const k of shards) {
        const uRaw = front + k.ahead;
        if (uRaw <= 0.02) continue;
        const landed = uRaw >= 1;
        let x: number;
        let y: number;
        let rot: number;
        if (landed) {
          x = ground.x + k.side * (footA - k.restOut);
          y = ground.y + k.restDy;
          rot = k.rest;
        } else {
          const bounce = Math.abs(Math.sin(t * k.hop + k.phase)) * k.lift;
          [x, y] = onEdge(uRaw, k.side, -k.out);
          y -= bounce;
          rot = k.tilt + k.spin * t;
        }
        // They appear as the head reaches them, and shatter at the end.
        const alpha = clamp(uRaw * 8) * fade;
        crystal(c, x, y, k.len, k.wid, rot, alpha);
      }

      // The impact, when the head reaches the ground.
      if (!shaken && front > 0.9) {
        shaken = true;
        stage?.animate(
          [0, -5, 5, -4, 3, -2, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          550,
        );
        navigator.vibrate?.(35);
      }
    };
  },
};

export default ice;
