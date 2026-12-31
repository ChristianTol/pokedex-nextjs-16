import { sparkle } from "./shapes";
import { createSnowfall, skyDome } from "./sky";
import { getSnow, releaseSnow } from "./snow";
import type { FxEffect } from "./types";

/**
 * Ice: water streams down the inside of the two edges of the light beam and
 * spreads into a pool over the foot of the hologram. Then it freezes, first
 * the streams from the top (growing icicles), then the pool, which cracks.
 * Finally crystals of ice fall from above onto the new ice. It snows from
 * the start, the snow thickens, and it keeps snowing to the end.
 */
const ice: FxEffect = {
  duration: 8.6,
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

    // The crystals fall from above onto the foot, one after the other, and bounce.
    const unit = Math.max(ground.height / 110, 0.7);
    // 38 spread evenly over the foot, so no side stays empty, and 10 more on the right.
    const EVEN = 38;
    const shards = Array.from({ length: EVEN + 10 }, (_, i) => {
      const size = rnd(7, 18) * unit;
      return {
        born: rnd(3.1, 4.2),
        fall: rnd(0.5, 0.7),
        x:
          ground.x +
          (i < EVEN ? ((i + rnd(0, 1)) / EVEN) * 1.76 - 0.88 : rnd(0.1, 0.9)) * ground.halfWidth,
        dy: rnd(-7, 9) * unit,
        drift: rnd(-25, 25),
        len: size * rnd(1.5, 2.3),
        wid: size * rnd(0.55, 0.8),
        spin: rnd(-9, 9),
        rest: rnd(-0.35, 0.35),
        bounce: rnd(10, 22) * unit,
      };
    });
    // Only a few crystals shine: 8 on the foot, and 4 on each of the two edges.
    const pick = (n: number, of: number) => {
      const set = new Set<number>();
      while (set.size < Math.min(n, of)) set.add(Math.floor(Math.random() * of));
      return set;
    };
    const shinyShards = pick(8, shards.length);
    const shardShiny = new Set(shards.filter((_, i) => shinyShards.has(i)));
    shards.sort((a, b) => a.dy - b.dy); // the ones at the back first
        const RIBBON = ground.halfWidth * 0.14;
    const FLOW_FROM = 0.15;
    const FLOW_TIME = 0.9;
    const FREEZE_FROM = 1.5;
    const FREEZE_TIME = 1.1;
    const icicles = Array.from({ length: 11 }, (_, i) => ({
      u: 0.1 + (i / 11) * 0.82 + rnd(-0.03, 0.03),
      len: rnd(10, 26) * Math.max(ground.height / 110, 0.7),
      wid: rnd(2.5, 4.5),
      lag: rnd(0, 0.35),
    }));
    const drips = Array.from({ length: 22 }, () => ({
      side: Math.random() < 0.5 ? -1 : 1,
      u: rnd(0.1, 0.95),
      born: rnd(0.4, 1.6),
      size: rnd(1.2, 2.6),
    }));
    // Cracks in the ice of the puddles.
    const cracks = Array.from({ length: 12 }, (_, i) => {
      const pts: [number, number][] = [[0, 0]];
      let ang = (i / 12) * Math.PI * 2 + rnd(-0.3, 0.3);
      let d = 0;
      const len = rnd(0.5, 1);
      while (d < len) {
        const step = rnd(0.1, 0.2);
        d += step;
        ang += rnd(-0.6, 0.6);
        const [lx, ly] = pts[pts.length - 1];
        pts.push([lx + Math.cos(ang) * step, ly + Math.sin(ang) * step]);
      }
      return pts;
    });
    // Crystals that grow on the frozen water along both edges, just before the others fall.
    const EDGE_CRYSTALS = 14;
    const edgeCrystals = [-1, 1].flatMap((side) => {
      const shiny = pick(4, EDGE_CRYSTALS);
      return Array.from({ length: EDGE_CRYSTALS }, (_, i) => {
        const u = 0.1 + ((i + rnd(0.1, 0.9)) / EDGE_CRYSTALS) * 0.85;
        const len = rnd(14, 32) * unit;
        return {
          side,
          u,
          born: 2.0 + u * 0.9 + rnd(0, 0.25), // after the frost has passed that spot
          len,
          wid: len * rnd(0.26, 0.34),
          rot: -side * rnd(0.35, 1.1) + rnd(-0.15, 0.15),
          out: rnd(0, 5),
          shiny: shiny.has(i),
        };
      });
    });
    // It snows the whole time.
    const snowfall = createSnowfall(w, h);
    const firstLanding = Math.min(...shards.map((k) => k.born + k.fall));
    let shaken = false;

    /** The water, and the ice it turns into, on both sides and on the foot. */
    function water(c: CanvasRenderingContext2D, t: number, fade: number) {
      const flow = clamp((t - FLOW_FROM) / FLOW_TIME);
      const freeze = clamp((t - FREEZE_FROM) / FREEZE_TIME);
      const N = 46;
      for (const side of [-1, 1]) {
        // one segment at a time; each is water, or ice if the frost has passed it
        for (let i = 0; i < N; i++) {
          const u0 = i / N;
          const u1 = (i + 1) / N;
          if (u0 > flow) break;
          const uMid = (u0 + u1) / 2;
          const frozen = clamp((freeze * 1.08 - uMid) / 0.08); // 0 water .. 1 ice
          const wob = 1 + 0.25 * Math.sin(uMid * 24 - t * 9 * (1 - frozen) + side);
          const w0 = RIBBON * wob * (0.55 + 0.45 * Math.min(1, (flow - u0) * 6));
          const [ax, ay] = onEdge(u0, side, -5);
          const [bx, by] = onEdge(u1, side, -5);
          const [cx2, cy2] = onEdge(u1, side, -(5 + w0));
          const [dx, dy] = onEdge(u0, side, -(5 + w0));
          // water: clear blue with bright ripples running down; ice: pale, hard, faceted
          const ripple = 0.5 + 0.5 * Math.sin(uMid * 38 - t * 14);
          const wr = 90 + 40 * ripple;
          const wg = 170 + 40 * ripple;
          const mix = (a: number, b: number) => Math.round(a + (b - a) * frozen);
          c.fillStyle = `rgba(${mix(wr, 205)},${mix(wg, 236)},${mix(255, 255)},${(0.5 + 0.35 * frozen) * fade})`;
          c.beginPath();
          c.moveTo(ax, ay);
          c.lineTo(bx, by);
          c.lineTo(cx2, cy2);
          c.lineTo(dx, dy);
          c.closePath();
          c.fill();
          // a bright edge along the inner side
          c.strokeStyle = `rgba(235,248,255,${(0.5 + 0.4 * frozen) * fade})`;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(ax, ay);
          c.lineTo(bx, by);
          c.stroke();
          // facets in the ice
          if (frozen > 0.5 && i % 3 === 0) {
            c.strokeStyle = `rgba(255,255,255,${0.55 * fade})`;
            c.beginPath();
            c.moveTo(ax, ay);
            c.lineTo(cx2, cy2);
            c.stroke();
          }
        }
        // the head of the water, and the frost front that follows it
        if (flow < 1 && flow > 0) {
          const [hx, hy] = onEdge(flow, side, -(5 + RIBBON * 0.5));
          c.beginPath();
          c.fillStyle = `rgba(150,205,255,${0.7 * fade})`;
          c.arc(hx, hy, RIBBON * 0.55, 0, 7);
          c.fill();
        }
        if (freeze > 0 && freeze < 1) {
          const [fx, fy] = onEdge(Math.min(freeze * 1.08, flow), side, -(5 + RIBBON * 0.5));
          sparkle(c, fx, fy, 15 + 5 * Math.sin(t * 20), 0.95 * fade, "225,245,255");
        }
        // icicles that grow down from the ice
        for (const ic of icicles) {
          const grow = clamp((freeze * 1.08 - ic.u - ic.lag * 0.1) / 0.18) * clamp((t - FREEZE_FROM - 0.2 - ic.lag) / 0.6);
          if (grow <= 0 || ic.u > flow) continue;
          const [x, y] = onEdge(ic.u, side, -(5 + RIBBON));
          const L = ic.len * grow;
          const g = c.createLinearGradient(x, y, x, y + L);
          g.addColorStop(0, `rgba(235,248,255,${0.95 * fade})`);
          g.addColorStop(1, `rgba(150,205,250,${0.9 * fade})`);
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(x - ic.wid, y);
          c.lineTo(x + ic.wid, y);
          c.lineTo(x + ic.wid * 0.1, y + L);
          c.closePath();
          c.fill();
        }
      }
      // droplets that run off the water
      c.fillStyle = "rgb(150,205,255)";
      for (const d of drips) {
        const age = t - d.born;
        if (age < 0 || age > 0.8 || d.u > flow || t > FREEZE_FROM + 0.6 + (1 - d.u) * 0.2) continue;
        const [x, y] = onEdge(d.u, d.side, -(5 + RIBBON + 3));
        c.globalAlpha = (1 - age / 0.8) * fade;
        c.beginPath();
        c.ellipse(x - d.side * age * 10, y + 120 * age * age + age * 10, d.size * 0.8, d.size * 1.3, 0, 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;

      // The foot of the hologram: water spreads over it, then freezes from
      // the rim inwards, with a ragged frost front, spikes of frost on it,
      // cracks from the middle, and a sheen across the new ice.
      const spread = clamp((t - 0.9) / 0.8);
      if (spread > 0) {
        const FLATF = 0.14;
        const rx = ground.halfWidth * 1.0 * (1 - (1 - spread) ** 2);
        const ry = rx * FLATF;
        const ice = clamp((t - 1.8) / 1.3);
        const waterAlpha = fade;
        c.save();
        // the water: clear blue, with rings that ripple out from the middle
        const wg = c.createRadialGradient(ground.x, ground.y, 0, ground.x, ground.y, rx);
        wg.addColorStop(0, `rgba(95,175,255,${0.55 * waterAlpha})`);
        wg.addColorStop(1, `rgba(70,150,245,${0.35 * waterAlpha})`);
        c.fillStyle = wg;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rx, ry, 0, 0, 7);
        c.fill();
        if (ice < 1) {
          c.strokeStyle = `rgba(215,240,255,${0.5 * (1 - ice) * waterAlpha})`;
          c.lineWidth = 1;
          for (let k = 0; k < 4; k++) {
            const rp = ((t * 0.45 + k / 4) % 1) * rx;
            c.beginPath();
            c.ellipse(ground.x, ground.y, rp, rp * FLATF, 0, 0, 7);
            c.stroke();
          }
        }
        // the rim of the water shines
        c.strokeStyle = `rgba(225,245,255,${0.8 * waterAlpha})`;
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rx, ry, 0, 0, 7);
        c.stroke();

        if (ice > 0) {
          // the frost front: a ragged edge that moves in from the rim
          const frontR = (a: number) =>
            rx * Math.max(1 - ice * 1.05, 0) *
            (1 + 0.1 * Math.sin(a * 7 + 1) + 0.07 * Math.sin(a * 13 + 2) + 0.05 * Math.sin(a * 23 + 5));
          c.save();
          c.beginPath();
          c.ellipse(ground.x, ground.y, rx, ry, 0, 0, 7);
          c.clip();
          c.beginPath();
          c.rect(ground.x - rx - 2, ground.y - ry - 2, rx * 2 + 4, ry * 2 + 4);
          for (let n = 0; n <= 72; n++) {
            const a = -(n / 72) * Math.PI * 2;
            const fr = frontR(a);
            const px = ground.x + Math.cos(a) * fr;
            const py = ground.y + Math.sin(a) * fr * FLATF;
            if (n) c.lineTo(px, py);
            else c.moveTo(px, py);
          }
          c.closePath();
          const ig = c.createLinearGradient(ground.x - rx, 0, ground.x + rx, 0);
          ig.addColorStop(0, `rgba(205,235,255,${0.9 * waterAlpha})`);
          ig.addColorStop(0.5, `rgba(240,250,255,${0.95 * waterAlpha})`);
          ig.addColorStop(1, `rgba(190,225,252,${0.9 * waterAlpha})`);
          c.fillStyle = ig;
          c.fill("evenodd");
          // cracks run out from the middle, but only where there is ice
          c.strokeStyle = `rgba(120,175,230,${0.8 * waterAlpha})`;
          c.lineWidth = 0.9;
          for (const crack of cracks) {
            const grown = clamp((ice - 0.35) / 0.65) * (crack.length - 1);
            c.beginPath();
            for (let n = 0; n <= Math.floor(grown); n++) {
              const [lx, ly] = crack[n];
              if (n) c.lineTo(ground.x + lx * rx * 0.97, ground.y + ly * ry * 0.97);
              else c.moveTo(ground.x + lx * rx * 0.97, ground.y + ly * ry * 0.97);
            }
            c.stroke();
          }
          // a sheen glides across the new ice
          const sp = (t * 0.6) % 1;
          const sheen = c.createLinearGradient(ground.x - rx, 0, ground.x + rx, 0);
          sheen.addColorStop(Math.max(sp - 0.12, 0), "rgba(255,255,255,0)");
          sheen.addColorStop(sp, `rgba(255,255,255,${0.6 * ice * waterAlpha})`);
          sheen.addColorStop(Math.min(sp + 0.12, 1), "rgba(255,255,255,0)");
          c.fillStyle = sheen;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rx, ry, 0, 0, 7);
          c.fill();
          c.restore();
          // spikes of frost on the front, pointing inwards, as it freezes
          if (ice < 1) {
            c.strokeStyle = `rgba(240,250,255,${0.9 * waterAlpha})`;
            c.lineWidth = 1.1;
            c.beginPath();
            for (let n = 0; n < 60; n++) {
              const a = (n / 60) * Math.PI * 2;
              const fr = frontR(a);
              const len = (6 + 8 * ((n * 7) % 5) / 5) * (1 - ice * 0.5);
              c.moveTo(ground.x + Math.cos(a) * fr, ground.y + Math.sin(a) * fr * FLATF);
              c.lineTo(ground.x + Math.cos(a) * (fr - len), ground.y + Math.sin(a) * (fr - len) * FLATF - 1.5);
            }
            c.stroke();
          }
        }
        c.restore();
      }
    }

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
      time = 0,
      shiny = false,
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
      if (alpha > 0.4 && len > 8) {
        // inside the ice: faint cracks and bubbles that catch the light
        c.strokeStyle = "rgba(255,255,255,0.3)";
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(-wid * 0.75, -len * 0.08);
        c.lineTo(-wid * 0.2, -len * 0.42);
        c.moveTo(wid * 0.5, -len * 0.12);
        c.lineTo(wid * 0.15, -len * 0.34);
        c.stroke();
        c.strokeStyle = "rgba(70,130,205,0.35)";
        c.beginPath();
        c.moveTo(wid * 0.7, -len * 0.45);
        c.lineTo(wid * 0.3, -len * 0.6);
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.55)";
        c.beginPath();
        c.arc(-wid * 0.45, -len * 0.3, Math.max(0.8, wid * 0.07), 0, 7);
        c.arc(wid * 0.35, -len * 0.5, Math.max(0.6, wid * 0.05), 0, 7);
        c.fill();
        // a glint that sweeps across the crystal now and then, and a sparkle at its tip
        const cyc = (time * 0.5 + x * 0.0071 + y * 0.0043) % 1;
        if (shiny && cyc < 0.35) {
          const k = cyc / 0.35;
          c.save();
          c.beginPath();
          c.moveTo(-wid, 0);
          c.lineTo(-wid, sh);
          c.lineTo(tip[0], tip[1]);
          c.lineTo(wid, sh);
          c.lineTo(wid, 0);
          c.closePath();
          c.clip();
          c.globalCompositeOperation = "lighter";
          c.rotate(0.45);
          const bx = -wid * 2 + k * wid * 4;
          const bg = c.createLinearGradient(bx - wid * 0.4, 0, bx + wid * 0.4, 0);
          bg.addColorStop(0, "rgba(255,255,255,0)");
          bg.addColorStop(0.5, `rgba(255,255,255,${0.75 * Math.sin(k * Math.PI)})`);
          bg.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = bg;
          c.fillRect(bx - wid * 0.4, -len * 1.3, wid * 0.8, len * 1.6);
          c.restore();
          if (k > 0.35 && k < 0.95) sparkle(c, tip[0], tip[1], 5 + wid * 0.6, Math.sin(((k - 0.35) / 0.6) * Math.PI) * 0.95, "235,250,255");
        }
      }
      c.restore();
    }

    return (c, t) => {
      const front = frontAt(t);
      const power = clamp(t / 0.25) * (1 - clamp((t - 7.8) / 0.8));
      const fade = 1 - clamp((t - 7.8) / 0.8);

      // A cold, grey sky and snow that falls and thickens, and keeps falling to the end.
      const snowing = clamp((t - 0.1) / 1.4);
      skyDome(c, w, h, "70,100,150", 0.3 * snowing * fade);
      snowfall(c, t, (0.3 + 0.7 * clamp(t / 2.4)) * snowing * fade, ground.y + 4);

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

      // The water on the inside of the edges, the pool it forms and the ice it turns into.
      water(c, t, fade);

      // Crystals growing out of the frozen edges.
      for (const k of edgeCrystals) {
        const g = clamp((t - k.born) / 0.6);
        if (g <= 0) continue;
        const grow = 1 - (1 - g) ** 3;
        const [ex, ey] = onEdge(k.u, k.side, -(5 + RIBBON * 0.4) + k.out);
        crystal(c, ex, ey, k.len * grow, k.wid * (0.4 + 0.6 * grow), k.rot, clamp(g * 4) * fade, t, k.shiny);
        if (g < 0.6) sparkle(c, ex, ey - k.len * grow, 7 + 4 * Math.sin(t * 30 + k.u * 50), 0.8 * (1 - g / 0.6) * fade, "225,245,255");
      }

      // The crystals fall from above, land on the foot, bounce and stay.
      for (const k of shards) {
        const age = t - k.born;
        if (age < 0) continue;
        const rest = ground.y + k.dy;
        const start = ground.y - ground.height * 3.2;
        const p = age / k.fall;
        let x = k.x;
        let y: number;
        let rot: number;
        if (p < 1) {
          y = start + (rest - start) * p * p;
          x += k.drift * (1 - p);
          rot = k.rest + k.spin * (1 - p);
        } else {
          const b = age - k.fall;
          y = rest - k.bounce * Math.exp(-5 * b) * Math.abs(Math.sin(b * 13));
          rot = k.rest;
        }
        crystal(c, x, y, k.len, k.wid, rot, clamp(age * 10) * fade, t, shardShiny.has(k));
      }

      // The impact, when the head reaches the ground.
      if (!shaken && t > firstLanding) {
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
