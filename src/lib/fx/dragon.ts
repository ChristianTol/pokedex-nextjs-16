import type { FxEffect } from "./types";
import { softFlash } from "./shapes";

/**
 * Dragon: Draco Meteor. The sky glows blue-violet and meteors of dragon fire
 * (red-orange, gold, cyan and purple, and a blue-violet big one) fall out of it onto the hologram: flaming heads with a streaming tail of
 * embers. Every one leaves a burst of flame and a scorch mark, and the last,
 * big one hits the middle and sends a ring of dragon fire over the ground.
 */
const dragon: FxEffect = {
  duration: 4.4,
  pace: 1.25,
  create(w, h, { stage, ground: given }) {
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const FLAT = 0.14;
    const topY = Math.max(6, ground.y - ground.height * 3.4);
    const lean = ground.halfWidth * 0.9; // how far to the side they come from
    const BIG_AT = 2.25;

    // The colours of a meteor: the big one is blue-violet and white, the others are
    // fire red-orange, gold, cyan or purple, each with its own flames.
    type Pal = {
      tail: [string, string, string, string];
      emberHi: string;
      emberLo: string;
      headMid: string;
      headOuter: string;
      tongue: [string, string];
      flame: [[string, string, string], [string, string, string]];
      blueF: [[string, string, string], [string, string, string], [string, string, string]];
      bloom: [string, string, string];
      ray: [string, string];
      rise: [string, string];
      flash: [string, string, string];
      ring: string;
    };
    const PALS: Pal[] = [
      {
        tail: ["110,90,255", "70,30,200", "235,240,255", "150,190,255"],
        emberHi: "235,240,255",
        emberLo: "130,110,255",
        headMid: "190,200,255",
        headOuter: "100,70,255",
        tongue: ["160,150,255", "230,235,255"],
        flame: [["90,60,255", "150,130,255", "220,230,255"], ["150,200,255", "215,235,255", "255,255,255"]],
        blueF: [["40,70,255", "70,160,255", "150,225,255"], ["90,190,255", "160,235,255", "235,252,255"], ["150,215,255", "200,240,255", "235,250,255"]],
        bloom: ["190,230,255", "60,140,255", "30,60,255"],
        ray: ["200,235,255", "60,120,255"],
        rise: ["200,235,255", "110,170,255"],
        flash: ["235,240,255", "130,110,255", "80,40,220"],
        ring: "170,160,255",
      },
      {
        tail: ["255,90,40", "200,40,10", "255,235,170", "255,160,60"],
        emberHi: "255,240,200",
        emberLo: "255,110,40",
        headMid: "255,220,160",
        headOuter: "255,90,30",
        tongue: ["255,140,60", "255,240,200"],
        flame: [["220,50,20", "255,140,50", "255,220,120"], ["255,170,60", "255,220,120", "255,255,230"]],
        blueF: [["200,40,20", "255,110,40", "255,200,100"], ["255,150,50", "255,210,110", "255,245,200"], ["255,210,110", "255,235,170", "255,250,220"]],
        bloom: ["255,230,170", "255,120,40", "255,50,10"],
        ray: ["255,230,170", "255,90,30"],
        rise: ["255,230,170", "255,120,50"],
        flash: ["255,240,210", "255,110,50", "200,40,10"],
        ring: "255,150,90",
      },
      {
        tail: ["255,190,40","190,100,10","255,248,210","255,215,90"],
        emberHi: "255,248,215",
        emberLo: "255,190,50",
        headMid: "255,238,180",
        headOuter: "255,170,20",
        tongue: ["255,200,70","255,250,225"],
        flame: [["200,100,10","255,190,50","255,235,150"],["255,215,90","255,240,170","255,255,235"]],
        blueF: [["190,90,10","250,170,40","255,225,120"],["250,200,70","255,230,140","255,248,205"],["255,225,130","255,242,185","255,252,230"]],
        bloom: ["255,245,200","255,185,40","200,100,10"],
        ray: ["255,245,205","255,170,30"],
        rise: ["255,245,205","255,190,60"],
        flash: ["255,250,225","255,190,50","190,100,10"],
        ring: "255,210,100",
      },
      {
        tail: ["30,170,255","10,60,190","225,248,255","110,215,255"],
        emberHi: "225,248,255",
        emberLo: "50,170,255",
        headMid: "190,235,255",
        headOuter: "20,140,255",
        tongue: ["80,190,255","230,248,255"],
        flame: [["10,70,200","40,170,255","170,230,255"],["80,200,255","185,238,255","245,252,255"]],
        blueF: [["10,50,170","20,140,255","110,215,255"],["50,180,255","140,225,255","225,248,255"],["120,215,255","190,238,255","235,250,255"]],
        bloom: ["200,240,255","30,150,255","10,60,200"],
        ray: ["210,242,255","20,130,255"],
        rise: ["210,242,255","60,170,255"],
        flash: ["230,250,255","40,160,255","10,60,190"],
        ring: "110,200,255",
      },
      {
        tail: ["170,60,255","80,10,170","245,225,255","200,130,255"],
        emberHi: "245,228,255",
        emberLo: "175,80,255",
        headMid: "230,200,255",
        headOuter: "150,40,255",
        tongue: ["190,100,255","248,235,255"],
        flame: [["80,10,170","170,70,255","225,180,255"],["200,130,255","235,200,255","252,245,255"]],
        blueF: [["70,10,150","140,50,240","205,150,255"],["170,90,255","215,170,255","245,225,255"],["210,160,255","232,200,255","250,240,255"]],
        bloom: ["240,215,255","160,60,255","80,10,170"],
        ray: ["242,222,255","150,50,255"],
        rise: ["242,222,255","180,90,255"],
        flash: ["248,235,255","170,70,255","80,10,170"],
        ring: "195,130,255",
      },
    ];

    const meteors = Array.from({ length: 8 }, (_, i) => {
      const big = i === 7;
      const spots = [-0.8, 0.55, -0.35, 0.8, 0.1, -0.6, 0.35];
      return {
        big,
        pal: PALS[[1, 2, 3, 4, 2, 3, 1, 0][i]],
        born: big ? BIG_AT : 0.25 + i * 0.27 + rnd(-0.05, 0.05),
        fall: big ? 0.8 : rnd(0.5, 0.62),
        tx: ground.x + (big ? 0 : spots[i] * ground.halfWidth),
        ty: ground.y + (big ? 0 : rnd(-0.6, 0.6) * ground.halfWidth * FLAT),
        r: big ? 12 : rnd(5, 7.5),
        // embers that stream behind it, each at its own place in the tail
        embers: Array.from({ length: big ? 46 : 26 }, () => ({
          s: Math.random(),
          off: rnd(-1, 1),
          size: rnd(0.8, 1),
          seed: rnd(0, 20),
        })),
        sparks: Array.from({ length: big ? 28 : 12 }, () => ({
          a: rnd(0, Math.PI * 2),
          v: rnd(50, big ? 220 : 130),
        })),
        // tongues of blue fire that rise from the impact
        blue: Array.from({ length: big ? 24 : 6 }, () => ({
          dx: rnd(-1, 1),
          hgt: rnd(0.45, 1),
          wid: rnd(0.7, 1.3),
          lean: rnd(-1, 1),
          phase: rnd(0, 6),
          delay: rnd(0, 0.25),
        })),
        // embers and rays of the blast
        rise: Array.from({ length: big ? 46 : 8 }, () => ({
          dx: rnd(-1, 1),
          v: rnd(40, 150),
          drift: rnd(-1, 1),
          size: rnd(0.8, 2),
          phase: rnd(0, 6),
        })),
        rays: Array.from({ length: big ? 16 : 0 }, (_, i) => ({
          a: (i / 16) * Math.PI * 2 + rnd(-0.12, 0.12),
          len: rnd(0.6, 1.2),
        })),
        flames: Array.from({ length: big ? 8 : 4 }, () => ({
          dx: rnd(-1, 1),
          hgt: rnd(0.6, 1),
          phase: rnd(0, 6),
        })),
      };
    });
    // Small meteors far away, in the sky behind the big ones.
    const distant = Array.from({ length: 18 }, () => ({
      born: rnd(0.05, 3.2),
      x: rnd(-0.1, 1.1) * w,
      len: rnd(40, 90),
      speed: rnd(700, 1100),
      pal: PALS[Math.floor(rnd(0, PALS.length))],
    }));
    let shaken = false;

    /** A flame: a teardrop with a bright core; it flickers by `wobble`. */
    function flame(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      hh: number,
      ww: number,
      a: number,
      pal: Pal,
      wobble = 0,
    ) {
      for (const [scale, from, mid, to] of [
        [1, ...pal.flame[0]],
        [0.55, ...pal.flame[1]],
      ] as const) {
        const hs = hh * (scale === 1 ? 1 : 0.7);
        const ws = ww * scale;
        const g = c.createLinearGradient(x, y, x, y - hs);
        g.addColorStop(0, `rgba(${from},${a})`);
        g.addColorStop(0.5, `rgba(${mid},${a})`);
        g.addColorStop(1, `rgba(${to},${a * 0.15})`);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - ws, y);
        c.quadraticCurveTo(x - ws * 1.1 + wobble, y - hs * 0.5, x + wobble * 1.6, y - hs);
        c.quadraticCurveTo(x + ws * 1.1 + wobble, y - hs * 0.5, x + ws, y);
        c.closePath();
        c.fill();
      }
    }

    /** A tongue of blue fire: dark blue edge, cyan body, white core, a split, flickering tip. */
    function blueFlame(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      hh: number,
      ww: number,
      a: number,
      sway: number,
      flick: number,
      pal: Pal,
    ) {
      for (const [scale, hs, from, mid, to] of [
        [1, 1, ...pal.blueF[0]],
        [0.62, 0.8, ...pal.blueF[1]],
        [0.26, 0.5, ...pal.blueF[2]],
      ] as const) {
        const H = hh * hs;
        const W = ww * scale;
        const g = c.createLinearGradient(x, y, x, y - H);
        g.addColorStop(0, `rgba(${from},${a})`);
        g.addColorStop(0.5, `rgba(${mid},${a * 0.9})`);
        g.addColorStop(1, `rgba(${to},0)`);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - W, y);
        c.quadraticCurveTo(x - W * 1.15 + sway * 0.4, y - H * 0.45, x + sway * 0.8 - W * 0.25, y - H * (0.8 + 0.08 * flick));
        c.lineTo(x + sway * 1.2, y - H);
        c.lineTo(x + sway * 0.8 + W * 0.3, y - H * (0.75 - 0.08 * flick));
        c.quadraticCurveTo(x + W * 1.15 + sway * 0.4, y - H * 0.45, x + W, y);
        c.closePath();
        c.fill();
      }
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 3.7) / 0.7);

      c.save();
      c.globalCompositeOperation = "lighter";

      // The sky glows blue-violet, strongest at the top.
      const sky = c.createLinearGradient(0, 0, 0, h * 0.7);
      const skyPower = clamp(t / 0.5) * fade;
      sky.addColorStop(0, `rgba(90,55,235,${0.34 * skyPower})`);
      sky.addColorStop(1, "rgba(60,30,200,0)");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h * 0.7);

      // Small meteors far away.
      c.lineCap = "round";
      for (const d of distant) {
        const age = t - d.born;
        const life = (h * 1.1) / d.speed;
        if (age < 0 || age > life) continue;
        const k = age / life;
        const x = d.x + lean * 0.5 * (1 - k * 1.2) - lean * 0.2;
        const y = -d.len * 0.3 + (h + d.len) * k;
        const ux = -0.38;
        const uy = 1;
        const m = Math.hypot(ux, uy);
        const g = c.createLinearGradient(x, y, x - (ux / m) * d.len, y - (uy / m) * d.len);
        g.addColorStop(0, `rgba(${d.pal.emberHi},${0.65 * fade})`);
        g.addColorStop(1, `rgba(${d.pal.tail[0]},0)`);
        c.strokeStyle = g;
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - (ux / m) * d.len, y - (uy / m) * d.len);
        c.stroke();
      }

      // The ground glows while the meteors fall.
      const glow = clamp(t / 0.6) * fade;
      c.save();
      c.translate(ground.x, ground.y);
      c.scale(1, FLAT * 1.6);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.15);
      gg.addColorStop(0, `rgba(110,90,255,${0.32 * glow})`);
      gg.addColorStop(1, "rgba(70,40,220,0)");
      c.fillStyle = gg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.15, 0, 7);
      c.fill();
      c.restore();
      c.restore();

      // Scorch marks of the meteors that have landed, until the end.
      for (const m of meteors) {
        if (t < m.born + m.fall) continue;
        const R = ground.halfWidth * (m.big ? 0.62 : 0.2);
        const grow = clamp((t - m.born - m.fall) / 0.25);
        c.save();
        c.globalAlpha = 0.6 * grow * fade;
        const sg = c.createRadialGradient(m.tx, m.ty, 0, m.tx, m.ty, R);
        sg.addColorStop(0, "rgba(10,4,30,0.95)");
        sg.addColorStop(0.75, "rgba(20,8,50,0.6)");
        sg.addColorStop(1, "rgba(20,8,50,0)");
        c.fillStyle = sg;
        c.beginPath();
        c.ellipse(m.tx, m.ty, R, R * FLAT * 1.4, 0, 0, 7);
        c.fill();
        c.restore();
      }

      c.save();
      c.globalCompositeOperation = "lighter";
      for (const m of meteors) {
        const age = t - m.born;
        if (age < 0) continue;
        const k = age / m.fall;
        const sx = m.tx + lean;
        if (k < 1) {
          // in the air: a flaming head with a wavy tail of fire and embers
          const e = k ** 1.5;
          const hx = sx + (m.tx - sx) * e;
          const hy = topY + (m.ty - topY) * e;
          const dx = m.tx - sx;
          const dy = m.ty - topY;
          const len = Math.hypot(dx, dy);
          const ux = dx / len;
          const uy = dy / len;
          const nx = -uy;
          const ny = ux;
          const tail = Math.min(len * 0.5, 210) * (m.big ? 1.3 : 1) * Math.min(k * 3, 1);
          // the tail: a ribbon whose edges wave, in two layers
          for (const [wide, from, to] of [
            [1, `rgba(${m.pal.tail[0]},0.65)`, `rgba(${m.pal.tail[1]},0)`],
            [0.42, `rgba(${m.pal.tail[2]},0.95)`, `rgba(${m.pal.tail[3]},0)`],
          ] as const) {
            const N = 16;
            const left: [number, number][] = [];
            const right: [number, number][] = [];
            for (let i = 0; i <= N; i++) {
              const s = i / N;
              const wv = 1 + 0.3 * Math.sin(s * 13 - t * 38 + m.born * 9);
              const half = m.r * (1 - s) * wv * wide * 1.1;
              const px = hx - ux * tail * s;
              const py = hy - uy * tail * s;
              left.push([px + nx * half, py + ny * half]);
              right.push([px - nx * half, py - ny * half]);
            }
            const tg = c.createLinearGradient(hx, hy, hx - ux * tail, hy - uy * tail);
            tg.addColorStop(0, from);
            tg.addColorStop(1, to);
            c.fillStyle = tg;
            c.beginPath();
            left.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
            for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
            c.closePath();
            c.fill();
          }
          // embers streaming off the tail
          for (const em of m.embers) {
            const s = em.s;
            const px = hx - ux * tail * s + nx * em.off * m.r * (0.4 + 2.4 * s) + Math.sin(t * 25 + em.seed) * 1.5;
            const py = hy - uy * tail * s + ny * em.off * m.r * (0.4 + 2.4 * s);
            const a = (1 - s) * (0.55 + 0.45 * Math.sin(t * 30 + em.seed));
            c.fillStyle = s < 0.35 ? `rgba(${m.pal.emberHi},${a})` : `rgba(${m.pal.emberLo},${a})`;
            c.beginPath();
            c.arc(px, py, em.size * (m.big ? 2.2 : 1.5) * (1 - s * 0.6), 0, 7);
            c.fill();
          }
          // the head: a glow, with flame tongues streaming backwards
          const hg = c.createRadialGradient(hx, hy, 0, hx, hy, m.r * 3.4);
          hg.addColorStop(0, "rgba(255,255,255,1)");
          hg.addColorStop(0.25, `rgba(${m.pal.headMid},0.9)`);
          hg.addColorStop(1, `rgba(${m.pal.headOuter},0)`);
          c.fillStyle = hg;
          c.beginPath();
          c.arc(hx, hy, m.r * 3.4, 0, 7);
          c.fill();
          const back = Math.atan2(-uy, -ux);
          for (let i = 0; i < 7; i++) {
            const a = back + (i - 3) * 0.4;
            const tl = m.r * (1.9 + 0.7 * Math.sin(t * 32 + i * 2.1));
            const bx = hx + Math.cos(a) * m.r * 0.5;
            const by = hy + Math.sin(a) * m.r * 0.5;
            const tx2 = hx + Math.cos(a) * (m.r * 0.5 + tl);
            const ty2 = hy + Math.sin(a) * (m.r * 0.5 + tl);
            const px = -Math.sin(a) * m.r * 0.38;
            const py = Math.cos(a) * m.r * 0.38;
            c.fillStyle = i % 2 ? `rgba(${m.pal.tongue[0]},0.8)` : `rgba(${m.pal.tongue[1]},0.85)`;
            c.beginPath();
            c.moveTo(bx + px, by + py);
            c.lineTo(tx2, ty2);
            c.lineTo(bx - px, by - py);
            c.closePath();
            c.fill();
          }
          continue;
        }

        // The impact.
        const a = age - m.fall; // seconds since it landed
        const life = m.big ? 1.6 : 1.0;
        if (a > life) continue;
        const q = a / life;
        if (!shaken && !m.big && a < 0.05) {
          shaken = true;
          stage?.animate(
            [0, -3, 3, -2, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            350,
          );
          navigator.vibrate?.(25);
        }
        if (m.big && a < 0.08) {
          softFlash(c, w, h, "190,190,255", 0.5 * (1 - a / 0.08));
          if (a < 0.05) {
            stage?.animate(
              [0, -8, 8, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
              550,
            );
            navigator.vibrate?.([40, 30, 40]);
          }
        }
        // a flash and rings spreading flat on the ground
        const R = ground.halfWidth * (m.big ? 1.05 : 0.36);
        const flash = (1 - q) ** 2;
        const fg = c.createRadialGradient(m.tx, m.ty, 0, m.tx, m.ty, R * 0.7);
        fg.addColorStop(0, `rgba(${m.pal.flash[0]},${0.9 * flash})`);
        fg.addColorStop(0.4, `rgba(${m.pal.flash[1]},${0.5 * flash})`);
        fg.addColorStop(1, `rgba(${m.pal.flash[2]},0)`);
        c.save();
        c.translate(m.tx, m.ty);
        c.scale(1, FLAT * 2);
        c.translate(-m.tx, -m.ty);
        c.fillStyle = fg;
        c.beginPath();
        c.arc(m.tx, m.ty, R * 0.7, 0, 7);
        c.fill();
        c.restore();
        for (let i = 0; i < (m.big ? 2 : 1); i++) {
          const rq = clamp((q - i * 0.15) / (1 - i * 0.15));
          c.strokeStyle = `rgba(${m.pal.ring},${0.8 * (1 - rq)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(m.tx, m.ty, R * (0.1 + 0.9 * rq), R * (0.1 + 0.9 * rq) * FLAT, 0, 0, 7);
          c.stroke();
        }
        // flames that burst up and flicker out
        m.flames.forEach((f, i) => {
          const fq = clamp(a / (life * 0.75));
          if (fq >= 1) return;
          const flick = Math.sin(a * 30 + f.phase + i);
          const hh = f.hgt * (m.big ? 105 : 46) * Math.sin(fq * Math.PI) * (0.8 + 0.2 * flick);
          flame(c, m.tx + f.dx * R * (m.big ? 0.7 : 0.5), m.ty, hh, (m.big ? 15 : 8) * (1 - fq * 0.5), 0.85 * (1 - fq), m.pal, flick * 3);
        });
        // blue fire: a bloom, rays, tongues of flame and rising embers
        {
          const bq = clamp(a / life);
          const grow = Math.sin(clamp(a / (life * 0.8)) * Math.PI);
          const bloomR = R * (m.big ? 0.75 : 0.5);
          const bg = c.createRadialGradient(m.tx, m.ty - bloomR * 0.25, 0, m.tx, m.ty - bloomR * 0.25, bloomR);
          bg.addColorStop(0, `rgba(${m.pal.bloom[0]},${0.4 * grow})`);
          bg.addColorStop(0.35, `rgba(${m.pal.bloom[1]},${0.3 * grow})`);
          bg.addColorStop(1, `rgba(${m.pal.bloom[2]},0)`);
          c.fillStyle = bg;
          c.beginPath();
          c.arc(m.tx, m.ty - bloomR * 0.25, bloomR, 0, 7);
          c.fill();
          for (const ray of m.rays) {
            const rl = bloomR * 1.5 * ray.len * clamp(a / 0.25) * (1 - bq);
            const rx = m.tx + Math.cos(ray.a) * rl;
            const ry = m.ty - bloomR * 0.25 + Math.sin(ray.a) * rl * 0.7;
            const rg = c.createLinearGradient(m.tx, m.ty, rx, ry);
            rg.addColorStop(0, `rgba(${m.pal.ray[0]},${0.7 * (1 - bq)})`);
            rg.addColorStop(1, `rgba(${m.pal.ray[1]},0)`);
            c.strokeStyle = rg;
            c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(m.tx, m.ty - bloomR * 0.25);
            c.lineTo(rx, ry);
            c.stroke();
          }
          m.blue.forEach((b, i) => {
            const bt = clamp((a - b.delay) / (life * 0.8));
            if (bt <= 0 || bt >= 1) return;
            const flick = Math.sin(a * 28 + b.phase + i);
            const hh = b.hgt * (m.big ? 120 : 52) * Math.sin(bt * Math.PI) ** 0.8 * (0.85 + 0.15 * flick);
            blueFlame(
              c,
              m.tx + b.dx * R * (m.big ? 0.85 : 0.6),
              m.ty + Math.abs(b.dx) * 3,
              hh,
              (m.big ? 14 : 7) * b.wid * (1 - bt * 0.4),
              0.4 * (1 - bt ** 2),
              b.lean * 10 * bt + flick * 3,
              flick,
              m.pal,
            );
          });
          for (const e of m.rise) {
            const ex = m.tx + e.dx * R * 0.7 + Math.sin(a * 6 + e.phase) * 6 * e.drift;
            const ey = m.ty - e.v * a * (1 - bq * 0.4);
            c.fillStyle = `rgba(${bq < 0.4 ? m.pal.rise[0] : m.pal.rise[1]},${(1 - bq) * (0.6 + 0.4 * Math.sin(a * 30 + e.phase))})`;
            c.beginPath();
            c.arc(ex, ey, e.size * (1 - bq * 0.5), 0, 7);
            c.fill();
          }
        }
        // the big one: a ring of dragon fire rolls over the ground
        if (m.big && a > 0.05) {
          const rq = clamp((a - 0.05) / 1.3);
          const Rr = ground.halfWidth * (0.12 + 0.95 * (1 - (1 - rq) ** 2));
          const N = 34;
          const order = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2).sort(
            (p1, p2) => Math.sin(p1) - Math.sin(p2),
          );
          for (const ang of order) {
            const flick = Math.sin(a * 26 + ang * 5);
            const hh = (24 + 14 * Math.sin(ang * 3 + a * 6)) * (1 - rq) ** 0.8 * (0.85 + 0.15 * flick);
            flame(
              c,
              m.tx + Math.cos(ang) * Rr,
              m.ty + Math.sin(ang) * Rr * FLAT,
              hh,
              6.5,
              0.8 * (1 - rq),
              m.pal,
              flick * 2,
            );
          }
        }
        // sparks that fly out and fall
        c.strokeStyle = "rgba(255,225,150,0.9)";
        c.lineWidth = 1.4;
        for (const s of m.sparks) {
          const sx2 = m.tx + Math.cos(s.a) * s.v * a;
          const sy2 = m.ty - Math.abs(Math.sin(s.a)) * s.v * a * 0.9 + 320 * a * a;
          c.globalAlpha = 1 - q;
          c.beginPath();
          c.moveTo(sx2, sy2);
          c.lineTo(sx2 - Math.cos(s.a) * 5, sy2 + 3);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
      c.restore();
    };
  },
};

export default dragon;
