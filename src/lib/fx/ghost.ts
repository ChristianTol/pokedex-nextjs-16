import { getPlasma, releasePlasma } from "./plasma";
import { ballBeat, softFlash } from "./shapes";
import type { FxEffect } from "./types";

type Bolt = { pts: [number, number][]; main: boolean };

/**
 * Ghost: Shadow Ball. Shadows are drawn up out of the hologram's foot, wisps
 * of soul fire circle the Pokémon and a plasma ball charges above it. The ball
 * drops onto the Pokémon, and the impact throws out rings, smoke, sparks and
 * a big billow of dark smoke, plumes of smoke from the pool, lightning and fleeing souls.
 */
const ghost: FxEffect = {
  duration: 7.2,
  pace: 1.3,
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
    const R = ground.height * 0.4; // the ball
    const BALL_AT = 1.5; // the pool is there first; then the ball starts to form
    const HIT = 4.3; // the ball has risen to the middle and bangs
    const CHARGED = HIT - 0.6;
    const DROP = HIT - 0.4;
    const SMOKE_AT = 1.3; // the smoke and dark matter start to grow after the pool
    const foot = ground.y - ground.height * 0.12;
    const ballY = (t: number) => foot + (cy - foot) * ease((t - BALL_AT) / (HIT - BALL_AT));

    // Shadows that are drawn up from the ground into the ball.
    const motes = Array.from({ length: 90 }, () => ({
      x: ground.x + rnd(-1, 1) * ground.halfWidth,
      born: BALL_AT + rnd(0, 1.0),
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
    // Dark smoke that rolls over the pool and rises from it in plumes.
    const puffs = Array.from({ length: 60 }, () => ({
      born: SMOKE_AT + 3.6 * Math.random() ** 0.6,
      life: rnd(1.4, 2.4),
      a: rnd(0, TAU),
      rr: Math.sqrt(rnd(0.01, 1)) * 1.6,
      size: rnd(16, 34) * unit,
      rise: rnd(0.15, 0.6) * ground.height,
      spin: rnd(-0.8, 0.8),
      drift: rnd(-18, 18),
    }));
    // Dark matter: dense blobs with violet veins that hang and swirl over the pool.
    const matter = Array.from({ length: 12 }, () => ({
      a: rnd(0, TAU),
      rr: Math.sqrt(rnd(0.03, 1)) * 1.4,
      size: rnd(12, 22) * unit,
      lift: rnd(0.06, 0.35) * ground.height,
      v: rnd(0.4, 1.0) * (Math.random() < 0.5 ? -1 : 1),
      phase: rnd(0, 6),
    }));
    // Purple flames that flicker up between the smoke and dark matter.
    const flames = Array.from({ length: 30 }, () => ({
      born: SMOKE_AT + 0.2 + 3.4 * Math.random() ** 0.6,
      life: rnd(1.0, 1.9),
      ...(() => {
        const a = rnd(0, TAU);
        const rr = Math.sqrt(rnd(0.01, 1)) * 1.5 * ground.halfWidth;
        return { x: Math.cos(a) * rr, dy: Math.sin(a) * rr * 0.15 };
      })(),
      rise: rnd(0.07, 0.3) * ground.height,
      size: rnd(6, 11) * unit,
      sway: rnd(0, 6),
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
    const smoke = Array.from({ length: 46 }, () => ({
      a: rnd(0, TAU),
      v: rnd(30, 125) * unit,
      size: rnd(20, 40) * unit,
      delay: rnd(0, 0.35),
      rise: rnd(10, 60) * unit,
      spin: rnd(-1, 1),
    }));
    const orbit = Array.from({ length: 30 }, () => ({
      a: rnd(0, 7),
      d: rnd(1.1, 1.75),
      v: rnd(1.5, 4),
      tilt: rnd(-1.2, 1.2),
      s: rnd(0.02, 0.055),
    }));
    // The blast: spikes of shadow, plumes of smoke that blow up from the pool, souls that flee.
    const columns = Array.from({ length: 9 }, () => ({
      x: ground.x + rnd(-0.85, 0.85) * ground.halfWidth,
      y: ground.y + rnd(-0.5, 0.5) * ground.halfWidth * 0.14,
      height: rnd(0.9, 1.9) * ground.height,
      width: rnd(9, 15) * unit,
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
    let aftershock = false;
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
      const fade = 1 - clamp((t - 5.3) / 0.7);
      // it gets dark right away: a vignette round the Pokémon, which stays until the end
      const dim = clamp(t / 0.6) * (1 - clamp((t - 5.4) / 1.6));
      softFlash(c, w, h, "6,0,16", 0.7 * dim, 0.3);

      // The ground: a pool of shadow with a ragged edge that slowly writhes,
      // a violet rim, flat banks of mist, and dark smoke and dark matter rising from the pool.
      {
        const spread = ease(t / 1.9) * (1 - clamp((t - HIT - 0.8) / 2.0));
        const sm = ease((t - SMOKE_AT) / 1.6) * (1 - clamp((t - HIT - 1.2) / 1.2)) * fade;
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
        // dark smoke: puffs roll round the pool and rise from it in plumes, each a
        // dark body with violet light from the pool shining up into its underside
        for (const p of puffs) {
          const age = (t - p.born) / p.life;
          if (age < 0 || age > 1) continue;
          const env = Math.sin(age * Math.PI) ** 0.8 * sm;
          const ang = p.a + p.spin * age;
          const x = ground.x + Math.cos(ang) * ground.halfWidth * p.rr * 0.9 + p.drift * age;
          const y = ground.y + Math.sin(ang) * ground.halfWidth * p.rr * FLAT - p.rise * ease(age);
          const r = p.size * (0.6 + 0.9 * age);
          c.save();
          c.globalCompositeOperation = "source-over";
          const body = c.createRadialGradient(x, y, 0, x, y, r);
          body.addColorStop(0, `rgba(10,1,22,${0.55 * env})`);
          body.addColorStop(0.65, `rgba(26,5,56,${0.38 * env})`);
          body.addColorStop(1, "rgba(26,5,56,0)");
          c.fillStyle = body;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
          c.globalCompositeOperation = "lighter";
          const lit = c.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 0.8);
          lit.addColorStop(0, `rgba(140,60,235,${0.3 * env * (1 - age)})`);
          lit.addColorStop(1, "rgba(90,20,190,0)");
          c.fillStyle = lit;
          c.beginPath();
          c.arc(x, y + r * 0.45, r * 0.8, 0, TAU);
          c.fill();
          c.restore();
        }
        // dark matter: dense, almost black blobs that swirl, with veins of violet light
        for (const m of matter) {
          const ang = m.a + t * m.v;
          const x = ground.x + Math.cos(ang) * ground.halfWidth * m.rr * 0.9;
          const y = ground.y + Math.sin(ang) * ground.halfWidth * m.rr * FLAT - m.lift - 4 * Math.sin(t * 2 + m.phase);
          const r = m.size * sm * (1 + 0.1 * Math.sin(t * 3 + m.phase));
          if (r < 1) continue;
          c.save();
          // a cloud of black: a few soft overlapping lobes that churn, no hard edge
          for (let lobe = 0; lobe < 4; lobe++) {
            const la = t * 1.4 * (lobe % 2 ? 1 : -1) + m.phase + lobe * 1.7;
            const lx = x + Math.cos(la) * r * 0.45;
            const ly = y + Math.sin(la) * r * 0.38;
            const lr = r * (0.75 + 0.1 * lobe);
            c.globalCompositeOperation = "source-over";
            const g = c.createRadialGradient(lx, ly, 0, lx, ly, lr);
            g.addColorStop(0, `rgba(3,0,8,${0.8 * spread})`);
            g.addColorStop(0.6, `rgba(10,1,22,${0.5 * spread})`);
            g.addColorStop(1, "rgba(14,2,30,0)");
            c.fillStyle = g;
            c.beginPath();
            c.arc(lx, ly, lr, 0, TAU);
            c.fill();
          }
          // violet light leaks through at the edges, and a few veins swirl inside
          c.globalCompositeOperation = "lighter";
          const rim = c.createRadialGradient(x, y, r * 0.7, x, y, r * 1.5);
          rim.addColorStop(0, `rgba(140,60,235,${0.28 * spread})`);
          rim.addColorStop(1, "rgba(90,20,190,0)");
          c.fillStyle = rim;
          c.beginPath();
          c.arc(x, y, r * 1.5, 0, TAU);
          c.fill();
          c.strokeStyle = `rgba(200,140,255,${0.35 * spread})`;
          c.lineWidth = 0.8;
          for (let v = 0; v < 2; v++) {
            const va = t * 1.3 + m.phase + v * 2.6;
            c.beginPath();
            c.arc(x, y, r * (0.4 + 0.22 * v), va, va + 1.1);
            c.stroke();
          }
          c.restore();
        }
        c.restore();
      }

      // Purple flames between the smoke and the dark matter, also left and right of the pool.
      {
        const sm = ease((t - SMOKE_AT) / 1.6) * (1 - clamp((t - HIT - 1.2) / 1.2)) * fade;
        if (sm > 0.01) {
          for (const fl of flames) {
            const age = (t - fl.born) / fl.life;
            if (age <= 0 || age >= 1) continue;
            const env = Math.sin(age * Math.PI) ** 0.7 * sm;
            const x = ground.x + fl.x + Math.sin(t * 3 + fl.sway) * 4 * unit;
            const y = ground.y + fl.dy - fl.rise * ease(age);
            soulFlame(c, x, y, fl.size * (0.6 + 0.6 * Math.sin(age * Math.PI)), Math.sin(t * 15 + fl.sway * 3), 0.85 * env);
          }
        }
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
          const y = ground.y + (ballY(t) - ground.y) * e;
          glow(c, x, y, m.s * 3, `rgba(190,130,255,${0.9 * Math.sin(p * Math.PI)})`, "rgba(120,40,220,0)");
        }
        c.globalCompositeOperation = "source-over";
      }

      // 2. Soul fire circles the Pokémon until the ball falls.
      if (t > BALL_AT && t < HIT) {
        const k = clamp((t - BALL_AT) / 0.4) * (1 - clamp((t - DROP) / 0.4));
        for (const s of souls) {
          const a = s.a + t * s.v;
          const x = cx + Math.cos(a) * ground.halfWidth * s.d * 0.85;
          const y = cy + Math.sin(a) * ground.halfWidth * 0.12 + s.lift * ground.height;
          const front = Math.sin(a) > 0 ? 1 : 0.55;
          soulFlame(c, x, y, s.size * (0.7 + 0.3 * front), Math.sin(t * 14 + s.a * 3), 0.9 * k * front);
        }
      }

      // 3. The ball forms low over the foot and rises to the middle of the Pokémon.
      if (t > BALL_AT && t < HIT) {
        const grow = ease((t - BALL_AT) / 2.6);
        const rise = clamp((t - BALL_AT) / (HIT - BALL_AT));
        const y = ballY(t);
        const r = R * grow * ballBeat(t, HIT);
        // the trail below the rising ball
        for (let i = 4; i > 0 && rise > 0; i--) {
          glow(c, cx, y + i * r * 0.35, r * (2.2 - i * 0.25), `rgba(130,50,240,${0.3 / i})`, "rgba(60,0,120,0)");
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
            [0, -26, 24, -19, 15, -11, 7, -4, 2, 0].map((x, k) => ({ transform: `translate(${x}px, ${k % 2 ? x * 0.3 : -x * 0.3}px)` })),
            900,
          );
          beam?.animate(
            [1, 0.1, 0.85, 0.2, 1].map((opacity) => ({ opacity })),
            700,
          );
          navigator.vibrate?.([90, 30, 120, 30, 50]);
        }
        if (!aftershock && a > 0.3) {
          aftershock = true;
          stage?.animate(
            [0, -11, 10, -8, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            550,
          );
          navigator.vibrate?.(45);
        }
        const reach = ground.halfWidth * 1.1;
        // the whole scene dims for a moment, as if the light is sucked in
        if (a < 0.6) {
          softFlash(c, w, h, "14,2,32", 0.5 * Math.sin(clamp(a / 0.6) * Math.PI) * fade);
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
        // plumes of dark smoke blow up out of the pool: stacked, churning puffs
        // that swell as they rise, with violet light from below
        for (const col of columns) {
          const k = clamp((a - col.delay) / 1.4);
          if (k <= 0 || k >= 1) continue;
          const up = ease(k * 1.3);
          const PUFFS = 7;
          for (let n = 0; n < PUFFS; n++) {
            const q = n / (PUFFS - 1);
            const reach = q * up;
            if (reach <= 0.01) continue;
            const x = col.x + Math.sin(q * 4 + col.sway + a * 3) * 10 * q + (q * 10 * col.sway) / 6;
            const y = col.y - reach * col.height;
            const r = col.width * (1.1 + 1.6 * q) * (0.7 + 0.5 * k);
            const al = (1 - k) ** 0.7 * (1 - q * 0.5) * fade;
            c.save();
            c.globalCompositeOperation = "source-over";
            const body = c.createRadialGradient(x, y, 0, x, y, r);
            body.addColorStop(0, `rgba(10,1,22,${0.7 * al})`);
            body.addColorStop(0.65, `rgba(26,5,56,${0.45 * al})`);
            body.addColorStop(1, "rgba(26,5,56,0)");
            c.fillStyle = body;
            c.beginPath();
            c.arc(x, y, r, 0, TAU);
            c.fill();
            c.globalCompositeOperation = "lighter";
            const lit = c.createRadialGradient(x, y + r * 0.4, 0, x, y + r * 0.4, r * 0.8);
            lit.addColorStop(0, `rgba(150,70,240,${0.3 * al * (1 - q)})`);
            lit.addColorStop(1, "rgba(90,20,190,0)");
            c.fillStyle = lit;
            c.beginPath();
            c.arc(x, y + r * 0.4, r * 0.8, 0, TAU);
            c.fill();
            c.restore();
          }
        }
        // a big billow of dark smoke rolls out of the impact and drifts up: each
        // puff is a dark body with a violet glow on the side facing the impact
        for (const sm of smoke) {
          const k = clamp((a - sm.delay) / 1.6);
          if (k <= 0 || k >= 1) continue;
          const ee = ease(k);
          const ang = sm.a + sm.spin * k * 0.6;
          const x = cx + Math.cos(ang) * sm.v * ee * 1.7;
          const y = cy + Math.sin(ang) * sm.v * ee * 1.1 - sm.rise * k;
          const r = sm.size * (0.55 + 0.9 * ee);
          const body = c.createRadialGradient(x, y, 0, x, y, r);
          body.addColorStop(0, `rgba(14,2,30,${0.8 * (1 - k) ** 0.8 * fade})`);
          body.addColorStop(0.6, `rgba(30,6,66,${0.55 * (1 - k) ** 0.8 * fade})`);
          body.addColorStop(1, "rgba(30,6,66,0)");
          c.fillStyle = body;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
          // the violet light of the blast on the inner side of the puff
          const lx = x - Math.cos(ang) * r * 0.35;
          const ly = y - Math.sin(ang) * r * 0.35;
          c.save();
          c.globalCompositeOperation = "lighter";
          const rim = c.createRadialGradient(lx, ly, 0, lx, ly, r * 0.8);
          rim.addColorStop(0, `rgba(150,70,235,${0.32 * (1 - k) ** 1.6 * fade})`);
          rim.addColorStop(1, "rgba(90,20,190,0)");
          c.fillStyle = rim;
          c.beginPath();
          c.arc(lx, ly, r * 0.8, 0, TAU);
          c.fill();
          c.restore();
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        // the core flash: sickly pale violet
        glow(c, cx, cy, reach * (0.3 + 0.8 * e), `rgba(235,200,255,${0.9 * f ** 2})`, "rgba(110,30,220,0)");
        if (a < 0.1) {
          softFlash(c, w, h, "200,140,255", 0.45 * (1 - a / 0.1));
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
        const gather = Math.max(clamp((t - BALL_AT) / 1.4) * (1 - clamp((t - HIT - 0.6) / 0.6)), dim);
        let dark = 0;
        if (t >= HIT && t < HIT + 0.7) dark = (1 - (t - HIT) / 0.7) * (0.6 + 0.4 * Math.sin(t * 60));
        sprite.style.filter =
          gather > 0.02 || dark > 0.02
            ? `brightness(${Math.max(0.2, 1 - 0.5 * dim - 0.2 * gather - 0.55 * dark)}) drop-shadow(0 0 ${12 + 14 * gather}px rgba(28,4,60,${0.95 * gather})) drop-shadow(0 0 ${5 + 8 * gather}px rgba(150,60,255,${0.8 * gather})) saturate(${1 + 0.4 * dark})`
            : "";
        // it draws itself up as the ball starts to rise, not yet while the pool forms, and swells when the ball bangs
        const up = clamp((t - BALL_AT) / 0.6) * (1 - clamp((t - 5.4) / 1.6));
        sprite.style.rotate = "";
        sprite.style.translate = up > 0.01 ? `0px ${-4 * up}px` : "";
        const swell = t >= HIT ? 0.09 * Math.exp(-(t - HIT) * 4) : 0;
        sprite.style.scale = up > 0.01 || swell > 0 ? String(1 + 0.03 * up + swell) : "";
      }
    };
  },
};

export default ghost;
