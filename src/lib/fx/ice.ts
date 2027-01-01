import { softFlash, sparkle } from "./shapes";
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
  duration: 10.4,
  behind: true,
  dispose: releaseSnow,
  create(w, h, { stage, sprite, behind, ground: given }) {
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
    const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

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
    const snowfall = createSnowfall(w, h, 100);
    const firstLanding = Math.min(...shards.map((k) => k.born + k.fall));
    let shaken = false;

    // At the end all the ice melts away: the crystals sink into puddles, the ice on the ground turns to water.
    const MELT_AT = 7.0;
    const meltDrops = Array.from({ length: 26 }, () => ({ side: Math.random() < 0.5 ? -1 : 1, u: rnd(0.1, 0.95), delay: rnd(0.2, 2.4), size: rnd(1.3, 2.8) }));
    const meltMist = Array.from({ length: 10 }, () => ({ dx: rnd(-0.9, 0.9), delay: rnd(0.2, 2.2), rise: rnd(0.5, 1.2) }));

    // Two clusters of huge crystals burst out of the ground behind the Pokémon, last of all and at the same moment, one on each side.
    const BIG_AT = 4.6;
    const BIG_GROW = 0.28;
    const bigClusters = [-1, 1].map((side) => ({
      side,
      // the big one, with a smaller one on each side of it, all leaning outwards
      crystals: [
        { dx: 0.1, len: side < 0 ? 1.6 : 1.4, tilt: side * 0.3, delay: 0 },
        { dx: -0.34, len: 0.85, tilt: side * 0.62, delay: 0.05 },
        { dx: 0.4, len: 0.65, tilt: side * 0.08, delay: 0.09 },
      ],
      // a foot of little shards round the base
      foot: Array.from({ length: 7 }, (_, i) => ({
        dx: ((i + rnd(0.1, 0.9)) / 7) * 1.5 - 0.75,
        len: rnd(0.12, 0.28),
        tilt: rnd(-0.7, 0.7),
      })),
      // cracks in the ground, running out from the base
      cracks: Array.from({ length: 7 }, (_, i) => {
        const pts: [number, number][] = [[0, 0]];
        let ang = ((i + 0.5) / 7) * Math.PI * 2 + rnd(-0.2, 0.2);
        let d = 0;
        const len = rnd(0.5, 1);
        while (d < len) {
          const step = rnd(0.1, 0.18);
          d += step;
          ang += rnd(-0.5, 0.5);
          const [lx, ly] = pts[pts.length - 1];
          pts.push([lx + Math.cos(ang) * step, ly + Math.sin(ang) * step]);
        }
        return pts;
      }),
      // chips of ice thrown up, and puffs of snow powder
      chips: Array.from({ length: 16 }, () => ({ a: -Math.PI / 2 + rnd(-1.3, 1.3), v: rnd(80, 230) * unit, size: rnd(1.5, 3.8) * unit })),
      puffs: Array.from({ length: 9 }, () => ({ dx: rnd(-1, 1), rise: rnd(0.5, 1.4), size: rnd(0.5, 1.1), lag: rnd(0, 0.15) })),
      shocked: false,
      after: false,
    }));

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
      glint = 1,
      shade = 0,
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
      // deeper, bluer ice: it seems further away
      if (shade > 0) {
        c.save();
        c.beginPath();
        c.moveTo(-wid, 0);
        c.lineTo(-wid, sh);
        c.lineTo(tip[0], tip[1]);
        c.lineTo(wid, sh);
        c.lineTo(wid, 0);
        c.closePath();
        c.clip();
        c.fillStyle = `rgba(25,65,140,${shade})`;
        c.fillRect(-wid * 1.5, -len * 1.2, wid * 3, len * 1.5);
        c.restore();
      }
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
          bg.addColorStop(0.5, `rgba(255,255,255,${0.75 * glint * Math.sin(k * Math.PI)})`);
          bg.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = bg;
          c.fillRect(bx - wid * 0.4, -len * 1.3, wid * 0.8, len * 1.6);
          c.restore();
          if (k > 0.35 && k < 0.95) sparkle(c, tip[0], tip[1], (5 + wid * 0.6) * glint, Math.sin(((k - 0.35) / 0.6) * Math.PI) * 0.95, "235,250,255");
        }
      }
      c.restore();
    }

    return (c, t) => {
      // The Pokémon shivers as the ice creeps in, stands stiff in it (it strengthens the attack), and swells when the big crystals burst.
      if (sprite) {
        const shiver = clamp((t - (FREEZE_FROM - 0.2)) / 0.6) * (1 - clamp((t - (FREEZE_FROM + FREEZE_TIME)) / 0.25));
        const cold = ease((t - FREEZE_FROM) / FREEZE_TIME) * (1 - clamp((t - (MELT_AT + 0.4)) / 2.4));
        const strike = t > BIG_AT ? Math.exp(-(t - BIG_AT) * 6) : 0;
        // it rises up as it starts to shiver, and comes back down as the cold melts away
        const up = clamp((t - (FREEZE_FROM - 0.2)) / 0.6) * (1 - clamp((t - (MELT_AT + 0.4)) / 2.4));
        sprite.style.translate = shiver > 0.01 || up > 0.01 ? `${Math.sin(t * 140) * 1.8 * shiver}px ${-3 * up}px` : "";
        sprite.style.scale = strike > 0.02 ? String(1 + 0.05 * strike) : "";
        sprite.style.filter =
          cold > 0.02
            ? `saturate(${1 - 0.3 * cold}) brightness(${1 + 0.12 * cold}) drop-shadow(0 0 ${9 * cold}px rgba(150,215,255,${0.85 * cold}))`
            : "";
      }

      const front = frontAt(t);
      const power = clamp(t / 0.25) * (1 - clamp((t - MELT_AT) / 1.6));
      // the sky and the snow go last; the ice melts away
      const fade = 1 - clamp((t - 9.6) / 0.8);
      const cf = fade;
      /** How far the ice at an x has melted: 0 whole .. 1 gone; it starts at different places at different moments. */
      const meltOf = (x: number) => {
        const k = clamp((t - MELT_AT - ((x * 0.0137) % 0.7)) / 2.0);
        return k * k * (3 - 2 * k);
      };
      const pf = fade * (1 - clamp((t - MELT_AT - 0.2) / 1.7));

      // A cold, grey sky and snow that falls and thickens, and keeps falling to the end.
      const snowing = clamp((t - 0.1) / 1.4);
      // the sky lies behind the Pokémon (on the layer behind it), so it does not darken it
      skyDome(behind ?? c, w, h, "70,100,150", 0.3 * snowing * fade);
      snowfall(c, t, (0.3 + 0.7 * clamp(t / 2.4)) * snowing * fade, ground.y + 4);

      // Two clusters of huge crystals burst out of the ground behind the Pokémon at the same moment:
      // they are drawn on the layer behind it.
      const bigAge = t - BIG_AT;
      if (bigAge > 0) {
        ((c: CanvasRenderingContext2D) => {
        // a flash as they burst out
        softFlash(c, w, h, "225,242,255", 0.4 * Math.exp(-bigAge * 9) * fade);
        // they stay within the light beam of the hologram: what sticks out of it is cut off
        c.save();
        c.beginPath();
        c.moveTo(ground.x - topA, topY);
        c.lineTo(ground.x + topA, topY);
        c.lineTo(ground.x + footA, ground.y);
        c.ellipse(ground.x, ground.y, footA, footA * 0.14, 0, 0, Math.PI);
        c.closePath();
        c.clip();
        for (const b of bigClusters) {
          const x = ground.x + b.side * 0.6 * ground.halfWidth;
          if (!b.shocked) {
            b.shocked = true;
            stage?.animate(
              [0, -26, 24, -20, 16, -12, 9, -6, 3, -1, 0].map((v, k) => ({ transform: `translate(${v}px, ${k % 2 ? v * 0.3 : -v * 0.3}px)` })),
              1000,
            );
            navigator.vibrate?.([80, 30, 130, 30, 60]);
          }
          if (!b.after && bigAge > 0.35) {
            b.after = true;
            stage?.animate(
              [0, -10, 9, -7, 5, -3, 0].map((v) => ({ transform: `translateX(${v}px)` })),
              550,
            );
          }
          // frost on the ground round the base, and a wave of frost that runs out over the ground
          const frost = clamp(bigAge / 0.5) * pf;
          const fg = c.createRadialGradient(x, ground.y, 0, x, ground.y, ground.halfWidth * 0.65);
          fg.addColorStop(0, `rgba(235,248,255,${0.6 * frost})`);
          fg.addColorStop(1, "rgba(180,220,255,0)");
          c.save();
          c.translate(x, ground.y);
          c.scale(1, 0.18);
          c.translate(-x, -ground.y);
          c.fillStyle = fg;
          c.beginPath();
          c.arc(x, ground.y, ground.halfWidth * 0.65, 0, 7);
          c.fill();
          c.restore();
          const wave = clamp(bigAge / 0.9);
          if (wave > 0 && wave < 1) {
            c.strokeStyle = `rgba(235,248,255,${0.9 * (1 - wave) * pf})`;
            c.lineWidth = 5 * (1 - wave) + 1;
            c.beginPath();
            c.ellipse(x, ground.y, ground.halfWidth * (0.1 + 1.0 * wave), ground.halfWidth * (0.1 + 1.0 * wave) * 0.14, 0, 0, 7);
            c.stroke();
          }
          // cracks run out from the base over the ground
          c.save();
          c.strokeStyle = `rgba(190,230,255,${0.85 * pf})`;
          c.lineWidth = 1.2;
          for (const crack of b.cracks) {
            const upto = clamp(bigAge / 0.5) * (crack.length - 1);
            c.beginPath();
            for (let n = 0; n <= Math.floor(upto); n++) {
              const [lx, ly] = crack[n];
              const px = x + lx * ground.halfWidth * 0.55;
              const py = ground.y + ly * ground.halfWidth * 0.55 * 0.18;
              if (n) c.lineTo(px, py);
              else c.moveTo(px, py);
            }
            c.stroke();
          }
          c.restore();
          // a cold glow from within: it lifts the crystals out of the picture
          c.save();
          c.globalCompositeOperation = "lighter";
          const gl = c.createRadialGradient(x, ground.y - ground.height * 0.7, 0, x, ground.y - ground.height * 0.7, ground.height * 1.5);
          gl.addColorStop(0, `rgba(170,215,255,${0.3 * clamp(bigAge / 0.4) * cf * (0.85 + 0.15 * Math.sin(t * 5 + b.side))})`);
          gl.addColorStop(1, "rgba(110,170,255,0)");
          c.fillStyle = gl;
          c.beginPath();
          c.arc(x, ground.y - ground.height * 0.7, ground.height * 1.5, 0, 7);
          c.fill();
          c.restore();
          // the foot: little shards round the base, then the crystals, small ones first
          for (const f of b.foot) {
            const g = ease((bigAge - 0.05) / 0.3);
            if (g <= 0) continue;
            const len = f.len * ground.height * 1.5 * g * (1 - meltOf(x));
            crystal(c, x + f.dx * ground.halfWidth * 0.45, ground.y + 2, len, len * 0.32, f.tilt, 0.8 * cf, t, false, 0.3, 0.1);
          }
          for (const k of [...b.crystals].reverse()) {
            const g = ease((bigAge - k.delay) / BIG_GROW);
            if (g <= 0) continue;
            // it shoots up past its size and settles
            const over = 1 + 0.12 * Math.sin(clamp((bigAge - k.delay) / 0.5) * Math.PI);
            const len = ground.height * k.len * g * over * (1 - meltOf(x));
            crystal(c, x + k.dx * ground.halfWidth * 0.3, ground.y - 2, len, len * 0.3, k.tilt, 0.8 * cf, t, true, 0.3, 0.1);
          }
          // the big crystals melt into a puddle, and drops run off their tips
          const bm = meltOf(x);
          if (bm > 0.01) {
            const pw = ground.halfWidth * 0.5 * Math.min(bm * 1.4, 1);
            const pa = Math.min(bm * 2, 1) * (1 - clamp((t - MELT_AT - 2.6) / 1.6)) * fade;
            const pg2 = c.createRadialGradient(x, ground.y, 0, x, ground.y, pw);
            pg2.addColorStop(0, `rgba(110,185,255,${0.5 * pa})`);
            pg2.addColorStop(1, `rgba(80,155,245,${0.2 * pa})`);
            c.fillStyle = pg2;
            c.beginPath();
            c.ellipse(x, ground.y, pw, pw * 0.16, 0, 0, 7);
            c.fill();
            c.fillStyle = "rgb(150,205,255)";
            for (let d = 0; d < 4; d++) {
              const k = (t * 1.6 + d * 0.25 + b.side * 0.1) % 1;
              const dx = x + (d - 1.5) * ground.halfWidth * 0.12;
              const top = ground.y - ground.height * b.crystals[0].len * (1 - bm) * 0.8;
              const dy = top + (ground.y - top) * k * k;
              c.globalAlpha = Math.min(bm * 3, 1) * (1 - bm * 0.5) * (k < 0.9 ? 1 : 0.4) * fade;
              c.beginPath();
              c.ellipse(dx, dy, 1.6, 2.6, 0, 0, 7);
              c.fill();
            }
            c.globalAlpha = 1;
          }
          // chips of ice thrown up, and a burst of snow powder
          if (bigAge < 0.9) {
            const k = bigAge / 0.9;
            c.save();
            c.fillStyle = `rgba(225,245,255,${(1 - k) * cf})`;
            for (const ch of b.chips) {
              c.beginPath();
              c.arc(x + Math.cos(ch.a) * ch.v * bigAge, ground.y + Math.sin(ch.a) * ch.v * bigAge + 360 * bigAge * bigAge * 0.5, ch.size, 0, 7);
              c.fill();
            }
            c.restore();
          }
          for (const p of b.puffs) {
            const k = clamp((bigAge - p.lag) / 1.3);
            if (k <= 0 || k >= 1) continue;
            const px = x + p.dx * ground.halfWidth * (0.2 + 0.6 * k);
            const py = ground.y - 4 - p.rise * ground.height * 0.6 * k;
            const pr = ground.halfWidth * 0.3 * p.size * (0.5 + k);
            const pg = c.createRadialGradient(px, py, 0, px, py, pr);
            pg.addColorStop(0, `rgba(240,250,255,${0.55 * (1 - k) * cf})`);
            pg.addColorStop(1, "rgba(200,230,255,0)");
            c.fillStyle = pg;
            c.beginPath();
            c.arc(px, py, pr, 0, 7);
            c.fill();
          }
        }
        c.restore();
        })(behind ?? c);
      }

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
      water(c, t, pf);

      // The melt: the ice on the ground turns back to water, which ripples, drains away and mists.
      const sinceMelt = t - MELT_AT;
      if (sinceMelt > 0) {
        const puddle = clamp((sinceMelt - 0.1) / 0.7) * (1 - clamp((sinceMelt - 1.9) / 1.5)) * fade;
        if (puddle > 0.01) {
          const shrink = 1 - 0.3 * clamp((sinceMelt - 1.5) / 1.8);
          const rx = ground.halfWidth * 0.97 * shrink;
          const pg = c.createRadialGradient(ground.x, ground.y, 0, ground.x, ground.y, rx);
          pg.addColorStop(0, `rgba(100,180,255,${0.5 * puddle})`);
          pg.addColorStop(1, `rgba(70,150,245,${0.32 * puddle})`);
          c.fillStyle = pg;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rx, rx * 0.14, 0, 0, 7);
          c.fill();
          c.strokeStyle = `rgba(215,240,255,${0.45 * puddle})`;
          c.lineWidth = 1;
          for (let i = 0; i < 4; i++) {
            const rp = ((t * 0.55 + i / 4) % 1) * rx;
            c.beginPath();
            c.ellipse(ground.x, ground.y, rp, rp * 0.14, 0, 0, 7);
            c.stroke();
          }
          c.strokeStyle = `rgba(230,246,255,${0.8 * puddle})`;
          c.lineWidth = 1.4;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rx, rx * 0.14, 0, 0, 7);
          c.stroke();
        }
        // drops that run off the melting ice along the edges
        c.fillStyle = "rgb(150,205,255)";
        for (const d of meltDrops) {
          const age = sinceMelt - d.delay;
          if (age < 0 || age > 0.9) continue;
          const [dx, dy] = onEdge(d.u, d.side, -(5 + RIBBON + 3));
          c.globalAlpha = (1 - age / 0.9) * fade;
          c.beginPath();
          c.ellipse(dx - d.side * age * 8, dy + 260 * age * age + age * 20, d.size * 0.8, d.size * 1.4, 0, 0, 7);
          c.fill();
        }
        c.globalAlpha = 1;
        // a cold mist rises off the melting ice
        for (const m of meltMist) {
          const k = clamp((sinceMelt - m.delay) / 1.8);
          if (k <= 0 || k >= 1) continue;
          const mx = ground.x + m.dx * ground.halfWidth + Math.sin(k * 4 + m.dx * 5) * 8;
          const my = ground.y - 4 - k * ground.height * m.rise;
          const mr = ground.halfWidth * 0.22 * (0.6 + k);
          const mg = c.createRadialGradient(mx, my, 0, mx, my, mr);
          mg.addColorStop(0, `rgba(225,242,255,${0.3 * Math.sin(k * Math.PI) * fade})`);
          mg.addColorStop(1, "rgba(190,220,250,0)");
          c.fillStyle = mg;
          c.beginPath();
          c.arc(mx, my, mr, 0, 7);
          c.fill();
        }
      }

      // Crystals growing out of the frozen edges.
      for (const k of edgeCrystals) {
        const g = clamp((t - k.born) / 0.6);
        if (g <= 0) continue;
        const grow = 1 - (1 - g) ** 3;
        const [ex, ey] = onEdge(k.u, k.side, -(5 + RIBBON * 0.4) + k.out);
        const m = meltOf(ex);
        crystal(c, ex, ey, k.len * grow * (1 - m), k.wid * (0.4 + 0.6 * grow) * (1 + 0.3 * m), k.rot, clamp(g * 4) * cf, t, k.shiny);
        if (g < 0.6) sparkle(c, ex, ey - k.len * grow, 7 + 4 * Math.sin(t * 30 + k.u * 50), 0.8 * (1 - g / 0.6) * cf, "225,245,255");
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
        {
          const m = meltOf(x);
          crystal(c, x, y, k.len * (1 - m), k.wid * (1 + 0.3 * m), rot, clamp(age * 10) * cf, t, shardShiny.has(k));
        }
      }

      // The impact, when the head reaches the ground.
      if (!shaken && t > firstLanding) {
        shaken = true;
        stage?.animate(
          [0, -12, 11, -9, 7, -5, 3, -1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          800,
        );
        navigator.vibrate?.(35);
      }
    };
  },
};

export default ice;
