import { getPlasma, releasePlasma } from "./plasma";
import type { FxEffect } from "./types";

type Bolt = { pts: [number, number][]; main: boolean };

/**
 * Ghost: Shadow Ball. Shadows are drawn up out of the hologram's foot, wisps
 * of soul fire circle the Pokémon and a plasma ball charges above it. The ball
 * drops onto the Pokémon, and the impact throws out rings, smoke, sparks and
 * a burst of shadow spikes, lightning, columns of shadow and fleeing souls.
 */
const ghost: FxEffect = {
  duration: 4.0,
  dispose: releasePlasma,
  create(w, h, { stage, sprite, beam, ground: given }) {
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
    const TAU = Math.PI * 2;
    const unit = Math.max(ground.height / 110, 0.7);
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.1; // the middle of the Pokémon
    const topY = cy - ground.height * 0.2; // where the ball charges, just above the middle
    const R = ground.height * 0.4; // the ball
    const CHARGED = 1.7;
    const DROP = 1.9;
    const HIT = 2.3;

    // Shadows that are drawn up from the ground into the ball.
    const motes = Array.from({ length: 90 }, () => ({
      x: ground.x + rnd(-1, 1) * ground.halfWidth,
      born: rnd(0, 1.0),
      a: rnd(0, TAU),
      s: rnd(1.5, 3.8) * unit,
      curl: rnd(-1.2, 1.2),
    }));
    // Mist on the ground.
    const mist = Array.from({ length: 16 }, () => ({
      a: rnd(0, TAU),
      rr: rnd(0.3, 1.0),
      size: rnd(24, 44) * unit,
      v: rnd(0.2, 0.6) * (Math.random() < 0.5 ? 1 : -1),
    }));
    // Strands of shadow that curl up from the edge of the pool.
    const strands = Array.from({ length: 18 }, () => ({
      a: rnd(0, TAU),
      rr: rnd(0.55, 1.0),
      born: rnd(0, 3.0),
      life: rnd(1.1, 1.8),
      height: rnd(0.45, 1.05) * ground.height,
      sway: rnd(0, 6),
      width: rnd(3, 6) * unit,
    }));
    // Soul fire that circles the Pokémon.
    const souls = Array.from({ length: 5 }, (_, i) => ({
      a: (i / 5) * TAU,
      d: rnd(0.8, 1.15),
      v: rnd(1.0, 1.7),
      size: rnd(8, 12) * unit,
      lift: rnd(-0.5, 0.5),
    }));
    const sparks = Array.from({ length: 70 }, () => ({
      a: rnd(0, TAU),
      v: rnd(70, 330) * unit,
      s: rnd(1.6, 4.5) * unit,
    }));
    const smoke = Array.from({ length: 18 }, () => ({
      a: rnd(0, TAU),
      v: rnd(50, 150) * unit,
      size: rnd(16, 38) * unit,
      delay: rnd(0, 0.2),
    }));
    const orbit = Array.from({ length: 30 }, () => ({
      a: rnd(0, 7),
      d: rnd(1.1, 1.75),
      v: rnd(1.5, 4),
      tilt: rnd(-1.2, 1.2),
      s: rnd(0.02, 0.055),
    }));
    // The blast: spikes of shadow, columns that burst from the pool, souls that flee.
    const spikes = Array.from({ length: 16 }, (_, i) => ({
      a: (i / 16) * TAU + rnd(-0.12, 0.12),
      len: ground.halfWidth * rnd(0.9, 1.7),
      width: rnd(0.07, 0.15),
    }));
    const columns = Array.from({ length: 9 }, () => ({
      x: ground.x + rnd(-0.85, 0.85) * ground.halfWidth,
      y: ground.y + rnd(-0.5, 0.5) * ground.halfWidth * 0.14,
      height: rnd(0.9, 1.9) * ground.height,
      width: rnd(7, 13) * unit,
      delay: rnd(0, 0.25),
      sway: rnd(0, 6),
    }));
    const wisps = Array.from({ length: 9 }, () => ({
      a: rnd(0, TAU),
      v: rnd(120, 300) * unit,
      curve: rnd(-1.4, 1.4),
      size: rnd(7, 12) * unit,
    }));
    let blast: Bolt[] = [];
    let blastTime = -1;
    let hit = false;
    let bolts: Bolt[] = [];
    let boltTime = -1;

    function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, inner: string, outer: string) {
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

    function orbiters(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
      for (const o of orbit) {
        const a = o.a + t * o.v;
        if (Math.sin(a) <= 0) continue;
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

    function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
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
          [6, "rgba(150,60,255,.35)"],
          [1.4, "rgba(245,225,255,.95)"],
        ] as const) {
          c.lineWidth = bolt.main ? width : width * 0.6;
          c.strokeStyle = color;
          c.stroke();
        }
      }
      orbiters(c, x, y, r, t);
      c.globalCompositeOperation = "source-over";
    }

    /** A flame of soul fire: a teardrop with a pale core. */
    function soulFlame(c: CanvasRenderingContext2D, x: number, y: number, s: number, flick: number, alpha: number) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(x, y + s * 0.2, 0, x, y, s * 2.4);
      g.addColorStop(0, `rgba(235,200,255,${alpha})`);
      g.addColorStop(0.35, `rgba(160,70,255,${alpha * 0.8})`);
      g.addColorStop(1, "rgba(80,10,170,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y - s * (1.9 + 0.35 * flick));
      c.bezierCurveTo(x + s * 0.9, y - s * 0.7, x + s * 1.1, y + s * 0.55, x, y + s * 0.85);
      c.bezierCurveTo(x - s * 1.1, y + s * 0.55, x - s * 0.9, y - s * 0.7, x, y - s * (1.9 + 0.35 * flick));
      c.fill();
      c.restore();
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 3.3) / 0.7);

      // The ground: a pool of shadow with a ragged edge that slowly writhes,
      // a violet rim, flat banks of mist, and strands of shadow curling up.
      {
        const spread = ease(t / 0.7) * (1 - clamp((t - HIT - 1.2) / 1.2)) * fade;
        const FLAT = 0.15;
        const edge = (a: number) =>
          ground.halfWidth * 1.05 * (1 + 0.07 * Math.sin(a * 5 + t * 1.4) + 0.045 * Math.sin(a * 9 - t * 2.2) + 0.03 * Math.sin(a * 13 + t * 3));
        const outline = () => {
          c.beginPath();
          for (let k = 0; k <= 56; k++) {
            const a = (k / 56) * TAU;
            const rr = edge(a) * (0.35 + 0.65 * spread);
            const px = ground.x + Math.cos(a) * rr;
            const py = ground.y + Math.sin(a) * rr * FLAT;
            if (k) c.lineTo(px, py);
            else c.moveTo(px, py);
          }
          c.closePath();
        };
        // the pool darkens the floor
        c.save();
        c.globalCompositeOperation = "source-over";
        outline();
        const pg = c.createRadialGradient(ground.x, ground.y, 0, ground.x, ground.y, ground.halfWidth * 1.1);
        pg.addColorStop(0, `rgba(14,2,30,${0.8 * spread})`);
        pg.addColorStop(0.7, `rgba(28,6,60,${0.55 * spread})`);
        pg.addColorStop(1, "rgba(30,6,70,0)");
        c.fillStyle = pg;
        c.fill();
        c.restore();
        // the violet rim and a faint inner glow
        c.save();
        c.globalCompositeOperation = "lighter";
        outline();
        c.strokeStyle = `rgba(150,70,255,${0.55 * spread})`;
        c.lineWidth = 2.2;
        c.stroke();
        c.strokeStyle = `rgba(210,160,255,${0.35 * spread})`;
        c.lineWidth = 0.8;
        c.stroke();
        c.restore();
        // banks of mist: flat ovals that drift round, a few layers deep
        c.save();
        c.globalCompositeOperation = "lighter";
        for (const m of mist) {
          const a = m.a + t * m.v;
          const x = ground.x + Math.cos(a) * ground.halfWidth * m.rr * 0.9;
          const y = ground.y + Math.sin(a) * ground.halfWidth * m.rr * 0.14 * 0.9;
          c.save();
          c.translate(x, y - 3);
          c.scale(1, 0.34);
          const mg = c.createRadialGradient(0, 0, 0, 0, 0, m.size * 1.5);
          mg.addColorStop(0, `rgba(150,80,235,${0.3 * spread})`);
          mg.addColorStop(1, "rgba(70,15,150,0)");
          c.fillStyle = mg;
          c.beginPath();
          c.arc(0, 0, m.size * 1.5, 0, TAU);
          c.fill();
          c.restore();
        }
        // strands of shadow that rise and curl, thinning as they go
        c.lineCap = "round";
        for (const st of strands) {
          const age = (t - st.born) / st.life;
          if (age < 0 || age > 1) continue;
          const bx = ground.x + Math.cos(st.a) * ground.halfWidth * st.rr * 0.9;
          const by = ground.y + Math.sin(st.a) * ground.halfWidth * st.rr * 0.14;
          const SEG = 9;
          let px = bx;
          let py = by;
          for (let k = 1; k <= SEG; k++) {
            const q = k / SEG;
            const grown = Math.min(1, age * 1.6);
            if (q > grown) break;
            const x = bx + Math.sin(q * 5 + st.sway + t * 1.6) * 9 * q + Math.cos(st.a) * 10 * q;
            const y = by - q * st.height * ease(age * 1.4);
            const al = Math.sin(age * Math.PI) * (1 - q) * 0.75 * spread;
            c.strokeStyle = `rgba(${120 + 60 * (1 - q)},${50 + 40 * (1 - q)},230,${al})`;
            c.lineWidth = st.width * (1 - q * 0.8);
            c.beginPath();
            c.moveTo(px, py);
            c.lineTo(x, y);
            c.stroke();
            px = x;
            py = y;
          }
        }
        c.restore();
      }

      // 1. Shadows are drawn up from the ground into the ball.
      if (t < CHARGED + 0.2) {
        c.globalCompositeOperation = "lighter";
        for (const m of motes) {
          const p = clamp((t - m.born) / 1.0);
          if (p <= 0 || p >= 1) continue;
          const e = p * p;
          // they rise from the ground in a curve and are pulled into the ball
          const x = m.x + (cx - m.x) * e + Math.sin(p * 6 + m.a) * 14 * m.curl * (1 - p);
          const y = ground.y + (topY - ground.y) * e;
          glow(c, x, y, m.s * 3, `rgba(190,130,255,${0.9 * Math.sin(p * Math.PI)})`, "rgba(120,40,220,0)");
        }
        c.globalCompositeOperation = "source-over";
      }

      // 2. Soul fire circles the Pokémon until the ball falls.
      if (t > 0.4 && t < HIT) {
        const k = clamp((t - 0.4) / 0.4) * (1 - clamp((t - DROP) / 0.4));
        for (const s of souls) {
          const a = s.a + t * s.v;
          const x = cx + Math.cos(a) * ground.halfWidth * s.d * 0.85;
          const y = cy + Math.sin(a) * ground.halfWidth * 0.12 + s.lift * ground.height;
          const front = Math.sin(a) > 0 ? 1 : 0.55;
          soulFlame(c, x, y, s.size * (0.7 + 0.3 * front), Math.sin(t * 14 + s.a * 3), 0.9 * k * front);
        }
      }

      // 3. The ball grows above the Pokémon and drops onto it.
      if (t > 0.25 && t < HIT) {
        const grow = ease((t - 0.25) / 1.35);
        const drop = clamp((t - DROP) / (HIT - DROP));
        const y = topY + (cy - topY) * drop * drop;
        const r = R * grow * (1 - 0.15 * drop);
        // the trail behind the falling ball
        for (let i = 4; i > 0 && drop > 0; i--) {
          const q = Math.max(drop - i * 0.1, 0);
          glow(
            c,
            cx,
            topY + (cy - topY) * q * q,
            r * (2.2 - i * 0.25),
            `rgba(130,50,240,${0.3 / i})`,
            "rgba(60,0,120,0)",
          );
        }
        ball(c, cx, y, r, t);
      }

      // 4. The impact.
      if (t >= HIT) {
        const a = t - HIT;
        const p = clamp(a / 1.1);
        const f = 1 - p;
        const e = ease(p * 1.2);
        if (!hit) {
          hit = true;
          stage?.animate(
            [0, -12, 11, -8, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            520,
          );
          beam?.animate(
            [1, 0.1, 0.85, 0.2, 1].map((opacity) => ({ opacity })),
            700,
          );
          navigator.vibrate?.([70, 30, 50]);
        }
        const reach = ground.halfWidth * 1.1;
        // the whole scene dims for a moment, as if the light is sucked in
        if (a < 0.6) {
          c.fillStyle = `rgba(14,2,32,${0.5 * Math.sin(clamp(a / 0.6) * Math.PI) * fade})`;
          c.fillRect(0, 0, w, h);
        }
        // a sphere of black void that swells and tears: ragged, with a violet edge
        {
          const k = ease(a / 0.35);
          const rr = reach * 0.85 * k;
          const al = (1 - clamp((a - 0.2) / 0.5)) * fade;
          if (al > 0.01) {
            c.beginPath();
            for (let n = 0; n <= 48; n++) {
              const ang = (n / 48) * TAU;
              const rag = 1 + 0.14 * Math.sin(ang * 7 + t * 20) + 0.08 * Math.sin(ang * 13 - t * 30);
              const px = cx + Math.cos(ang) * rr * rag;
              const py = cy + Math.sin(ang) * rr * rag * 0.85;
              if (n) c.lineTo(px, py);
              else c.moveTo(px, py);
            }
            c.closePath();
            c.fillStyle = `rgba(8,0,18,${0.85 * al})`;
            c.fill();
            c.save();
            c.globalCompositeOperation = "lighter";
            c.strokeStyle = `rgba(190,110,255,${0.9 * al})`;
            c.lineWidth = 3;
            c.stroke();
            c.restore();
          }
        }
        // columns of shadow burst up from the pool
        for (const col of columns) {
          const k = clamp((a - col.delay) / 0.9);
          if (k <= 0 || k >= 1) continue;
          const up = ease(k * 1.5);
          const SEG = 10;
          for (const [pass, width, color] of [
            [0, 1.0, "18,3,40"],
            [1, 0.35, "205,140,255"],
          ] as const) {
            c.save();
            if (pass === 1) c.globalCompositeOperation = "lighter";
            c.lineCap = "round";
            let px = col.x;
            let py = col.y;
            for (let n = 1; n <= SEG; n++) {
              const q = n / SEG;
              const x = col.x + Math.sin(q * 5 + col.sway + a * 4) * 8 * q;
              const y = col.y - q * col.height * up;
              c.strokeStyle = `rgba(${color},${(1 - q * 0.6) * (1 - k) ** 0.6 * 0.9 * fade})`;
              c.lineWidth = col.width * width * (1 - q * 0.85);
              c.beginPath();
              c.moveTo(px, py);
              c.lineTo(x, y);
              c.stroke();
              px = x;
              py = y;
            }
            c.restore();
          }
        }
        // spikes of shadow: black claws with a glowing edge that stab outwards
        {
          const out = ease(a / 0.22) * (1 - clamp((a - 0.45) / 0.45));
          if (out > 0.01) {
            for (const sp of spikes) {
              const L = sp.len * out;
              const tx = cx + Math.cos(sp.a) * L;
              const ty = cy + Math.sin(sp.a) * L * 0.85;
              const nx = -Math.sin(sp.a) * L * sp.width;
              const ny = Math.cos(sp.a) * L * sp.width * 0.85;
              const g = c.createLinearGradient(cx, cy, tx, ty);
              g.addColorStop(0, `rgba(6,0,14,${0.95 * fade})`);
              g.addColorStop(0.75, `rgba(40,8,90,${0.9 * fade})`);
              g.addColorStop(1, `rgba(190,110,255,${0.9 * fade})`);
              c.fillStyle = g;
              c.beginPath();
              c.moveTo(cx + nx * 0.5, cy + ny * 0.5);
              c.quadraticCurveTo(cx + Math.cos(sp.a) * L * 0.5 + nx * 0.5, cy + Math.sin(sp.a) * L * 0.5 * 0.85 + ny * 0.5, tx, ty);
              c.quadraticCurveTo(cx + Math.cos(sp.a) * L * 0.5 - nx * 0.5, cy + Math.sin(sp.a) * L * 0.5 * 0.85 - ny * 0.5, cx - nx * 0.5, cy - ny * 0.5);
              c.closePath();
              c.fill();
              c.save();
              c.globalCompositeOperation = "lighter";
              c.strokeStyle = `rgba(215,160,255,${0.7 * fade * out})`;
              c.lineWidth = 1;
              c.stroke();
              c.restore();
            }
          }
        }
        // smoke rolls out of the impact
        for (const s of smoke) {
          const k = clamp((a - s.delay) / 1.2);
          if (k <= 0 || k >= 1) continue;
          const ee = ease(k);
          const x = cx + Math.cos(s.a) * s.v * ee * 1.5;
          const y = cy + Math.sin(s.a) * s.v * ee * 1.1;
          const r = s.size * (0.6 + ee);
          glow(c, x, y, r, `rgba(60,12,115,${0.6 * (1 - k)})`, "rgba(25,0,60,0)");
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        // the core flash: sickly pale violet
        glow(c, cx, cy, reach * (0.3 + 0.8 * e), `rgba(235,200,255,${0.9 * f ** 2})`, "rgba(110,30,220,0)");
        if (a < 0.1) {
          c.fillStyle = `rgba(200,140,255,${0.45 * (1 - a / 0.1)})`;
          c.fillRect(0, 0, w, h);
        }
        // lightning that crackles out of the impact, for a moment
        if (a < 0.55) {
          if (t - blastTime > 1 / 16) {
            blastTime = t;
            blast = [];
            for (let n = 0; n < 7; n++) makeBolt(rnd(0, TAU), 0.15, rnd(0.9, 1.5), blast);
          }
          c.lineJoin = "round";
          const al = 1 - a / 0.55;
          for (const bolt of blast) {
            c.beginPath();
            for (const [px, py] of bolt.pts) c.lineTo(cx + px * reach, cy + py * reach * 0.85);
            for (const [width, color] of [
              [6, `rgba(150,60,255,${0.35 * al})`],
              [1.5, `rgba(245,225,255,${0.95 * al})`],
            ] as const) {
              c.lineWidth = bolt.main ? width : width * 0.6;
              c.strokeStyle = color;
              c.stroke();
            }
          }
        }
        // shock rings: one around the Pokémon, two flat over the ground
        for (let i = 0; i < 3; i++) {
          const kk = clamp((a - i * 0.12) / 1.0);
          if (kk <= 0 || kk >= 1) continue;
          const rr = ground.halfWidth * (0.2 + 1.35 * ease(kk));
          c.strokeStyle = `rgba(196,140,255,${0.9 * (1 - kk)})`;
          c.lineWidth = 7 * (1 - kk) + 1;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rr, rr * 0.14, 0, 0, TAU);
          c.stroke();
          if (i === 0) {
            c.beginPath();
            c.arc(cx, cy, rr * 0.8, 0, TAU);
            c.stroke();
          }
        }
        for (const s of sparks) {
          const d = s.v * e;
          glow(
            c,
            cx + Math.cos(s.a) * d,
            cy + Math.sin(s.a) * d * 0.8 + 90 * p * p,
            s.s * 3 * f + 0.1,
            `rgba(210,160,255,${f})`,
            "rgba(120,40,220,0)",
          );
        }
        c.restore();
        // souls flee from the blast, in curves, with a trail of flames
        for (const wsp of wisps) {
          const k = clamp(a / 1.6);
          if (k >= 1) continue;
          for (let n = 0; n < 6; n++) {
            const kk = Math.max(k - n * 0.03, 0);
            const d = wsp.v * ease(kk * 1.2);
            const ang = wsp.a + wsp.curve * kk;
            const x = cx + Math.cos(ang) * d;
            const y = cy + Math.sin(ang) * d * 0.8 - 40 * kk * unit;
            soulFlame(c, x, y, wsp.size * (1 - n * 0.14), Math.sin(t * 16 + wsp.a * 4), 0.85 * (1 - n / 6) * (1 - k) * fade);
          }
        }
      }

      // The Pokémon: shadows gather round it, it darkens and flickers on impact.
      if (sprite) {
        const gather = clamp((t - 0.3) / 1.4) * (1 - clamp((t - HIT - 0.6) / 0.6));
        let dark = 0;
        if (t >= HIT && t < HIT + 0.7) dark = (1 - (t - HIT) / 0.7) * (0.6 + 0.4 * Math.sin(t * 60));
        sprite.style.filter =
          gather > 0.02 || dark > 0.02
            ? `drop-shadow(0 0 ${6 + 10 * gather}px rgba(150,60,255,${0.85 * gather})) brightness(${1 - 0.55 * dark}) saturate(${1 + 0.4 * dark})`
            : "";
        sprite.style.translate = dark > 0.05 ? `${Math.sin(t * 160) * 3 * dark}px 0` : "";
        // it is pushed down a little when the ball lands
        sprite.style.scale = t >= HIT && t < HIT + 0.35 ? String(1 - 0.07 * Math.sin(((t - HIT) / 0.35) * Math.PI)) : "";
      }
    };
  },
};

export default ghost;
