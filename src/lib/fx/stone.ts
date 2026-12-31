import { withScene } from "./scenes";
import type { FxEffect } from "./types";

/**
 * Rock: a rock slide and Rock Tomb. Boulders and gravel pour out of the sky
 * from one side and bounce and roll over the ground, then pillars of stone rise
 * out of the rubble in a ring around the Pokémon like the bars of a cage, hold
 * for a moment, and crumble.
 */
const stone: FxEffect = {
  duration: 4.6,
  pace: 1.25,
  create(w, h, { stage, sprite, ground: given }) {
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const TAU = Math.PI * 2;
    const FLAT = 0.2;
    const scale = ground.height / 110;
    const N = 14;

    const order = Array.from({ length: N }, (_, i) => i).sort(() => Math.random() - 0.5);
    const pillars = Array.from({ length: N }, (_, i) => {
      // a few big boulders, the rest smaller; most on a ring, some in between
      const big = i < 3;
      const a = (i / N) * TAU + rnd(-0.2, 0.2);
      const ring = ground.halfWidth * (i % 3 === 2 ? rnd(0.12, 0.42) : rnd(0.5, 0.82));
      const wid = ground.halfWidth * (big ? rnd(0.3, 0.38) : rnd(0.17, 0.27));
      const hgt = Math.min(big ? wid * rnd(1.8, 2.4) : wid * rnd(1.5, 2.5), ground.height * 1.5);
      const jit = (v: number, j: number) => v + rnd(-j, j);
      // the outline as fractions of width (-1..1) and height (0..1): a lumpy
      // body that is a bit wider than the foot of it, and a broken, uneven top
      const peak = rnd(-0.45, 0.45);
      const outline: [number, number][] = [
        [-1, 0],
        [jit(-1.06, 0.05), 0.22],
        [jit(-0.98, 0.06), 0.46],
        ...Array.from({ length: 6 }, (_, k): [number, number] => {
          const x = -0.82 + (k / 5) * 1.64;
          const y = 1.0 - Math.abs(x - peak) * rnd(0.4, 0.85) + rnd(-0.08, 0.06);
          return [x, Math.max(0.4, Math.min(1, y))];
        }),
        [jit(0.98, 0.06), 0.5],
        [jit(1.06, 0.05), 0.24],
        [1, 0],
      ];
      // the point the facets fan out from, and how much each one catches the light
      const hub: [number, number] = [jit(peak * 0.4, 0.15), rnd(0.4, 0.6)];
      const facetJitter = outline.map(() => rnd(-0.12, 0.12));
      // the grain of the stone: pits and grains, and short hairline fractures, all
      // over it (not long straight lines: those look like wood)
      const speckles = Array.from({ length: 90 }, () => ({
        x: rnd(-1, 1),
        y: rnd(0.02, 0.95),
        r: rnd(0.4, 1.6),
        dark: Math.random() < 0.6,
        a: rnd(0.12, 0.34),
      }));
      const scratches = Array.from({ length: 16 }, () => {
        let x = rnd(-0.9, 0.9);
        let y = rnd(0.05, 0.85);
        let ang = rnd(0, TAU);
        const pts: [number, number][] = [[x, y]];
        for (let k = 0; k < 3; k++) {
          ang += rnd(-1, 1);
          x += Math.cos(ang) * rnd(0.04, 0.1);
          y += Math.sin(ang) * rnd(0.03, 0.08);
          pts.push([x, y]);
        }
        return pts;
      });
      // cracks: jagged lines, some with a branch
      const mkCrack = (x: number, y: number, len: number): [number, number][] => {
        const pts: [number, number][] = [[x, y]];
        let ang = rnd(-0.5, 0.5) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        for (let k = 0; k < 5; k++) {
          ang += rnd(-0.8, 0.8);
          const [lx, ly] = pts[pts.length - 1];
          pts.push([lx + Math.cos(ang) * len * 0.25, ly - Math.sin(ang) * len * 0.25]);
        }
        return pts;
      };
      const cracks = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => {
        const main = mkCrack(rnd(-0.7, 0.7), rnd(0.1, 0.6), rnd(0.35, 0.7));
        const at = main[2];
        return { main, branch: mkCrack(at[0], at[1], rnd(0.15, 0.3)) };
      });
      return {
        a,
        x: ground.x + Math.cos(a) * ring,
        y: ground.y + Math.sin(a) * ring * FLAT,
        hgt,
        wid,
        born: 0.9 + order[i % order.length] * 0.1 + (i >= order.length ? 0.55 : 0),
        crumble: rnd(3.0, 3.45),
        outline,
        hub,
        facetJitter,
        speckles,
        scratches,
        cracks,
        chips: Array.from({ length: 3 }, () => ({ x: rnd(-0.7, 0.7), y: rnd(0.15, 0.7), s: rnd(0.06, 0.12) })),
        rocks: Array.from({ length: 8 }, () => ({
          dx: rnd(-1, 1) * wid,
          dy: rnd(0.15, 0.95) * hgt,
          size: rnd(3, 8) * Math.max(scale, 0.7),
          vx: rnd(-25, 25),
          spin: rnd(-6, 6),
          radii: Array.from({ length: 5 }, () => rnd(0.65, 1.15)),
        })),
      };
    });
    // The rock slide: boulders, stones and gravel come down from one side.
    const side = Math.random() < 0.5 ? -1 : 1;
    const skyY = Math.max(-30, ground.y - ground.height * 3.7);
    const unit = Math.max(scale, 0.7);
    const boulders = Array.from({ length: 110 }, (_, i) => {
      const kind = i < 15 ? 2 : i < 45 ? 1 : 0; // big, medium, small
      const size = (kind === 2 ? rnd(15, 25) : kind === 1 ? rnd(8.5, 13) : rnd(2.5, 5)) * unit;
      return {
        born: rnd(0.05, kind === 2 ? 2.3 : 2.1),
        fall: rnd(0.5, 0.75),
        tx: ground.x + rnd(-1.05, 1.05) * ground.halfWidth,
        ty: ground.y + rnd(-0.7, 0.7) * ground.halfWidth * FLAT,
        lean: side * ground.halfWidth * rnd(0.35, 0.95),
        size,
        hop: (kind === 2 ? 22 : kind === 1 ? 26 : 16) * unit * rnd(0.7, 1.1),
        roll: -side * ground.halfWidth * rnd(0.08, kind === 2 ? 0.26 : 0.4),
        spin: rnd(4, 9) * (Math.random() < 0.5 ? -1 : 1),
        radii: Array.from({ length: 7 }, () => rnd(0.68, 1.12)),
        shade: rnd(-18, 18),
        puffs: kind === 2 ? 4 : kind === 1 ? 2 : 0,
      };
    });
    // Gravel and stones raining down in thin streaks between the boulders.
    const gravel = Array.from({ length: 150 }, () => ({
      born: rnd(0.1, 2.7),
      fall: rnd(0.35, 0.6),
      x: ground.x + rnd(-1.15, 1.15) * ground.halfWidth,
      lean: side * ground.halfWidth * rnd(0.3, 0.9),
      len: rnd(10, 26) * unit,
      size: rnd(1, 2.4) * unit,
      ty: ground.y + rnd(-0.7, 0.7) * ground.halfWidth * FLAT,
    }));
    // Clouds of dust that hang on the side the slide comes from.
    const haze = Array.from({ length: 14 }, () => ({
      x: ground.x - side * ground.halfWidth * rnd(-0.3, 1.0),
      y: skyY + rnd(0.2, 0.85) * (ground.y - skyY),
      r: rnd(20, 42) * unit,
      born: rnd(0, 1.8),
      drift: rnd(8, 22),
    }));
    boulders.sort((p, q) => p.ty - q.ty);
    /** Where a boulder is: falling, bouncing, rolling, or lying still. */
    const boulderAt = (b: (typeof boulders)[number], t: number) => {
      const age = t - b.born;
      if (age < 0) return null;
      if (age < b.fall) {
        const k = age / b.fall;
        return {
          x: b.tx + b.lean * (1 - k),
          y: skyY + (b.ty - skyY) * k * k,
          rot: b.spin * age,
          landed: false,
        };
      }
      const a = age - b.fall;
      const d1 = 0.34;
      const d2 = 0.2;
      const hop =
        a < d1
          ? b.hop * 4 * (a / d1) * (1 - a / d1)
          : a < d1 + d2
            ? b.hop * 0.3 * 4 * ((a - d1) / d2) * (1 - (a - d1) / d2)
            : 0;
      const slide = 1 - (1 - clamp(a / 0.9)) ** 2;
      return {
        x: b.tx + b.roll * slide,
        y: b.ty - hop,
        rot: b.spin * b.fall + b.spin * 0.7 * a * (1 - slide * 0.9),
        landed: true,
      };
    };

    // Back pillars first, so the ones in front cover them.
    pillars.sort((p, q) => p.y - q.y);

    const tremor = (amp: number, n: number) =>
      Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1) * amp * (1 - i / n)).map(
        (x) => ({ transform: `translateX(${x}px)` }),
      );
    let shook = false;
    let crumbled = false;

    /** A boulder: an irregular stone, lit from the top left, with facets. */
    function boulder(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      rot: number,
      radii: number[],
      shade: number,
      alpha: number,
    ) {
      c.save();
      c.globalAlpha = alpha;
      c.translate(x, y);
      c.rotate(rot);
      const pts = radii.map((r, i): [number, number] => {
        const a = (i / radii.length) * TAU;
        return [Math.cos(a) * size * r, Math.sin(a) * size * r];
      });
      const g = c.createLinearGradient(-size, -size, size, size);
      g.addColorStop(0, `rgb(${176 + shade},${160 + shade},${136 + shade})`);
      g.addColorStop(1, `rgb(${74 + shade},${64 + shade},${54 + shade})`);
      c.fillStyle = g;
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.fill();
      if (size > 6) {
        // facets: a few corners are lit and a few are in shade
        c.fillStyle = "rgba(255,245,225,0.2)";
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(pts[0][0], pts[0][1]);
        c.lineTo(pts[1][0], pts[1][1]);
        c.lineTo(pts[2][0], pts[2][1]);
        c.closePath();
        c.fill();
        c.fillStyle = "rgba(0,0,0,0.25)";
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(pts[4][0], pts[4][1]);
        c.lineTo(pts[5][0], pts[5][1]);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(30,24,18,0.55)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(pts[3][0] * 0.2, pts[3][1] * 0.2);
        c.lineTo(pts[3][0] * 0.8, pts[3][1] * 0.8);
        c.stroke();
      }
      c.strokeStyle = "rgba(232,218,192,0.75)";
      c.lineWidth = 0.9;
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.stroke();
      c.restore();
    }

    function puff(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(185,170,150,${a})`);
      g.addColorStop(0.6, `rgba(150,135,115,${a * 0.55})`);
      g.addColorStop(1, "rgba(120,105,90,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }

    return (c, t) => {
      const power = clamp(t / 0.3) * (1 - clamp((t - 4.0) / 0.55));

      if (!shook && t > 0.1) {
        shook = true;
        stage?.animate(tremor(4, 26), 1700);
        navigator.vibrate?.([30, 20, 30, 20, 40]);
      }
      if (!crumbled && t > 3.05) {
        crumbled = true;
        stage?.animate(tremor(8, 14), 700);
        navigator.vibrate?.([60, 30, 60]);
      }
      if (sprite) {
        const shake = t > 0.1 && t < 2.2 ? 1.6 * (1 - (t - 0.1) / 2.1) : 0;
        sprite.style.translate = shake > 0.05 ? `${Math.sin(t * 70) * shake}px 0` : "";
      }

      // A cold, grey shadow on the ground inside the ring.
      c.save();
      c.translate(ground.x, ground.y);
      c.scale(1, FLAT);
      const sg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 0.95);
      sg.addColorStop(0, `rgba(20,15,10,${0.5 * power})`);
      sg.addColorStop(1, "rgba(20,15,10,0)");
      c.fillStyle = sg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 0.95, 0, TAU);
      c.fill();
      c.restore();

      const rubbleFade = 1 - clamp((t - 3.6) / 0.6);
      // Boulders that lie on the ground, and the dust where they came down.
      for (const b of boulders) {
        const st = boulderAt(b, t);
        if (!st || !st.landed) continue;
        const a = t - b.born - b.fall;
        for (let i = 0; i < b.puffs; i++) {
          const q = clamp(a / 0.8);
          if (q >= 1) break;
          puff(
            c,
            b.tx - (i - 1) * b.size * 0.9,
            b.ty - b.size * (0.3 + q * 1.5 + i * 0.3),
            b.size * (1.4 + q * 2.2 + i * 0.5),
            0.55 * (1 - q) * power,
          );
        }
        boulder(c, st.x, st.y, b.size, st.rot, b.radii, b.shade, rubbleFade * power);
      }

      for (const p of pillars) {
        const age = t - p.born;
        if (age < 0) continue;
        const rise = clamp(age / 0.38);
        // out of the ground fast, with a small bounce at the top
        const e = 1 - (1 - rise) ** 3 + Math.sin(rise * Math.PI) * 0.06;
        const sinking = t > p.crumble ? clamp((t - p.crumble) / 0.55) : 0;

        // dust that bursts up where it rises
        if (age < 0.8) {
          const q = age / 0.8;
          for (let i = 0; i < 4; i++) {
            const dir = i % 2 ? 1 : -1;
            puff(c, p.x + dir * p.wid * (0.8 + q * 2.2), p.y - 4 - i * 3 * scale, (10 + i * 4) * scale * (0.6 + q), 0.5 * (1 - q) * power);
          }
        }

        if (sinking < 1) {
          const hh = p.hgt * e * (1 - sinking * 0.85);
          c.save();
          c.translate(p.x, p.y + sinking * p.hgt * 0.12);
          c.globalAlpha = (1 - sinking) * power;
          const wd = p.wid;
          const P = ([fx, fy]: [number, number]): [number, number] => [fx * wd, -fy * hh];
          const [hx, hy] = P(p.hub);
          const n = p.outline.length;
          // facets: flat planes fanning out from the middle, lit from the top left
          for (let i = 0; i < n - 1; i++) {
            const [ax, ay] = P(p.outline[i]);
            const [bx, by] = P(p.outline[i + 1]);
            const mx = (ax + bx) / 2 - hx;
            const my = hy - (ay + by) / 2; // up is positive
            const len = Math.hypot(mx, my) || 1;
            const lit = (-mx * 0.55 + my * 0.83) / len; // -1..1
            const k = Math.max(0, Math.min(1, (lit + 1) / 2 + p.facetJitter[i]));
            const r = Math.round(66 + 150 * k);
            const g = Math.round(57 + 140 * k);
            const b = Math.round(48 + 118 * k);
            const fgr = c.createLinearGradient(hx, hy, (ax + bx) / 2, (ay + by) / 2);
            fgr.addColorStop(0, `rgb(${Math.min(255, r + 14)},${Math.min(255, g + 12)},${Math.min(255, b + 10)})`);
            fgr.addColorStop(1, `rgb(${Math.round(r * 0.78)},${Math.round(g * 0.78)},${Math.round(b * 0.78)})`);
            c.fillStyle = fgr;
            c.beginPath();
            c.moveTo(hx, hy);
            c.lineTo(ax, ay);
            c.lineTo(bx, by);
            c.closePath();
            c.fill();
          }
          // the underside: dark, where it meets the ground
          c.fillStyle = "rgb(40,34,29)";
          c.beginPath();
          c.moveTo(hx, hy);
          c.lineTo(...P(p.outline[n - 1]));
          c.lineTo(...P(p.outline[0]));
          c.closePath();
          c.fill();
          // everything on the rock stays inside its outline
          c.save();
          c.beginPath();
          p.outline.forEach((q, i) => (i ? c.lineTo(...P(q)) : c.moveTo(...P(q))));
          c.closePath();
          c.clip();
          // the grain: pits and grains of stone, and short hairline fractures
          for (const sp of p.speckles) {
            c.fillStyle = sp.dark ? `rgba(25,18,12,${sp.a})` : `rgba(245,232,210,${sp.a * 0.9})`;
            c.beginPath();
            c.arc(sp.x * wd, -sp.y * hh, sp.r, 0, TAU);
            c.fill();
          }
          c.strokeStyle = "rgba(25,18,12,0.28)";
          c.lineWidth = 0.7;
          c.lineJoin = "round";
          for (const sc of p.scratches) {
            c.beginPath();
            sc.forEach((q, i) => (i ? c.lineTo(...P(q)) : c.moveTo(...P(q))));
            c.stroke();
          }
          // chips: small flat patches where pieces broke off
          for (const ch of p.chips) {
            const cxp = ch.x * wd;
            const cyp = -ch.y * hh;
            const r = ch.s * wd * 1.4;
            c.fillStyle = "rgba(240,225,200,0.2)";
            c.beginPath();
            c.moveTo(cxp - r, cyp + r * 0.4);
            c.lineTo(cxp, cyp - r);
            c.lineTo(cxp + r * 0.9, cyp + r * 0.5);
            c.closePath();
            c.fill();
            c.strokeStyle = "rgba(25,18,12,0.5)";
            c.lineWidth = 0.8;
            c.stroke();
          }
          // cracks, dark and sharp, with a branch
          c.lineJoin = "round";
          for (const [color, wdth] of [
            ["rgba(18,12,8,0.55)", 1.2],
            ["rgba(0,0,0,0.8)", 0.5],
          ] as const) {
            c.strokeStyle = color;
            c.lineWidth = wdth;
            for (const cr of p.cracks) {
              for (const line of [cr.main, cr.branch]) {
                c.beginPath();
                line.forEach((q, i) => (i ? c.lineTo(...P(q)) : c.moveTo(...P(q))));
                c.stroke();
              }
            }
          }
          c.restore();
          // the edges between facets, and a bright edge along the top
          c.strokeStyle = "rgba(20,15,10,0.3)";
          c.lineWidth = 0.8;
          for (let i = 1; i < n - 1; i++) {
            c.beginPath();
            c.moveTo(hx, hy);
            c.lineTo(...P(p.outline[i]));
            c.stroke();
          }
          c.strokeStyle = "rgba(240,228,206,0.8)";
          c.lineWidth = 1;
          c.beginPath();
          p.outline.slice(2, n - 2).forEach((q, i) => (i ? c.lineTo(...P(q)) : c.moveTo(...P(q))));
          c.stroke();
          c.restore();
        }

        // when it crumbles: rocks fall from the pillar and dust rises
        if (t > p.crumble) {
          const ca = t - p.crumble;
          if (ca < 0.9) {
            puff(c, p.x, p.y - p.hgt * 0.3, 26 * scale * (0.6 + ca), 0.35 * (1 - ca / 0.9) * power);
          }
          for (const r of p.rocks) {
            const y = p.y - r.dy + 420 * scale * ca * ca * 0.5;
            const landed = y >= p.y;
            const alpha = (landed ? 1 - clamp((ca - 0.9) / 0.5) : 1) * power;
            if (alpha <= 0) continue;
            c.save();
            c.globalAlpha = alpha;
            c.translate(p.x + r.dx + r.vx * ca, Math.min(y, p.y));
            c.rotate(landed ? 0.5 : r.spin * ca);
            c.fillStyle = "rgb(120,106,90)";
            c.beginPath();
            r.radii.forEach((rr, i) => {
              const a = (i / r.radii.length) * TAU;
              const px = Math.cos(a) * r.size * rr;
              const py = Math.sin(a) * r.size * rr;
              if (i) c.lineTo(px, py);
              else c.moveTo(px, py);
            });
            c.closePath();
            c.fill();
            c.strokeStyle = "rgba(220,205,180,0.7)";
            c.lineWidth = 0.8;
            c.stroke();
            c.restore();
          }
        }
      }

      // Boulders that are still falling, with a streak of dust behind them.
      for (const b of boulders) {
        const st = boulderAt(b, t);
        if (!st || st.landed) continue;
        const tail = c.createLinearGradient(st.x, st.y, st.x + b.lean * 0.5 * 0.3, st.y - b.size * 5);
        tail.addColorStop(0, "rgba(170,150,125,0.5)");
        tail.addColorStop(1, "rgba(170,150,125,0)");
        c.strokeStyle = tail;
        c.lineWidth = b.size * 1.1;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(st.x, st.y);
        c.lineTo(st.x + b.lean * 0.12, st.y - b.size * 5);
        c.stroke();
        boulder(c, st.x, st.y, b.size, st.rot, b.radii, b.shade, power);
      }

      // Falling gravel, and a puff of dust where each piece lands.
      c.save();
      c.lineCap = "round";
      for (const g of gravel) {
        const age = t - g.born;
        if (age < 0) continue;
        if (age < g.fall) {
          const k = age / g.fall;
          const x = g.x + g.lean * (1 - k);
          const y = skyY + (g.ty - skyY) * k * k;
          c.strokeStyle = `rgba(160,142,118,${0.55 * power})`;
          c.lineWidth = g.size;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + g.lean * 0.1, y - g.len);
          c.stroke();
          c.fillStyle = `rgba(105,92,78,${0.9 * power})`;
          c.beginPath();
          c.arc(x, y, g.size * 0.9, 0, TAU);
          c.fill();
        } else if (age < g.fall + 0.45) {
          const q = (age - g.fall) / 0.45;
          puff(c, g.x, g.ty - 2, (5 + 9 * q) * unit, 0.35 * (1 - q) * power);
        }
      }
      // The dust the slide stirs up, hanging in the air.
      for (const h of haze) {
        const age = t - h.born;
        if (age < 0) continue;
        const a = Math.sin(clamp(age / 2.2) * Math.PI) * 0.22 * power;
        puff(c, h.x - side * h.drift * age, h.y, h.r * (0.8 + 0.4 * clamp(age / 2.2)), a);
      }
      c.restore();
    };
  },
};

export default withScene(stone, "rock");
