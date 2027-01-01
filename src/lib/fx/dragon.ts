import type { FxEffect } from "./types";
import { softFlash } from "./shapes";

/**
 * Dragon: Draco Meteor. The sky glows blue-violet and meteors of dragon fire
 * (red-orange, and a blue-violet big one) fall out of it onto the hologram: flaming heads with a streaming tail of
 * embers. Every one leaves a burst of flame and a scorch mark, and the last,
 * big one hits the middle and sends a ring of dragon fire over the ground.
 * The fires keep burning for a good while (the big one longest), then dwindle
 * to embers and thin smoke and go out.
 */
const dragon: FxEffect = {
  duration: 6.8,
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
    const FLAT = 0.14;
    const topY = Math.max(6, ground.y - ground.height * 3.4);
    const lean = ground.halfWidth * 0.9; // how far to the side they come from
    const BIG_AT = 2.25;

    // The colours of a meteor: the big one is blue-violet and white, the others are dragon violet, with a crimson one and a pink one,
    // each with its own flames.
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
        tail: ["235,40,70","140,10,50","255,215,225","255,110,140"],
        emberHi: "255,225,232",
        emberLo: "245,60,95",
        headMid: "255,200,215",
        headOuter: "235,30,70",
        tongue: ["250,80,110","255,230,236"],
        flame: [["140,10,45","235,45,80","255,170,190"],["255,110,140","255,195,210","255,245,248"]],
        blueF: [["120,10,40","215,35,70","250,120,150"],["240,80,115","255,160,185","255,225,232"],["255,150,175","255,200,215","255,240,244"]],
        bloom: ["255,215,225","235,50,85","130,10,45"],
        ray: ["255,220,230","225,30,65"],
        rise: ["255,220,230","245,70,105"],
        flash: ["255,235,240","240,55,90","130,10,45"],
        ring: "250,110,140",
      },
      {
        tail: ["255,70,200","150,20,150","255,225,245","250,130,220"],
        emberHi: "255,230,250",
        emberLo: "240,80,200",
        headMid: "255,215,245",
        headOuter: "230,50,190",
        tongue: ["255,110,220","255,235,250"],
        flame: [["140,20,130","240,80,200","255,190,240"],["250,130,220","255,200,245","255,245,252"]],
        blueF: [["130,20,120","220,60,190","250,150,230"],["240,110,215","250,180,235","255,230,250"],["250,170,235","255,210,245","255,240,252"]],
        bloom: ["255,215,245","230,60,190","120,20,120"],
        ray: ["255,220,245","220,50,180"],
        rise: ["255,220,245","240,90,200"],
        flash: ["255,235,250","235,70,190","130,20,130"],
        ring: "245,130,220",
      },
    ];

    const meteors = Array.from({ length: 11 }, (_, i) => {
      const big = i === 10;
      const spots = [-0.8, 0.55, -0.35, 0.8, 0.1, -0.6, 0.35, -0.1, -0.9, 0.65];
      return {
        big,
        // 1 is a fireball with all three colours: red, pink and violet
        pal: PALS[[0, 0, 0, 2, 0, 2, 0, 0, 0, 2, 0][i]],
        mixed: [0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0][i] ? ([PALS[1], PALS[2], PALS[0]] as Pal[]) : null,
        born: big ? BIG_AT : 0.25 + i * 0.21 + rnd(-0.05, 0.05),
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
        flames: Array.from({ length: big ? 14 : 4 }, () => ({
          dx: rnd(-1, 1),
          hgt: rnd(0.6, 1),
          phase: rnd(0, 6),
        })),
        // the ground breaks open: glowing cracks run out from the crater
        cracks: Array.from({ length: big ? 13 : 6 }, (_, i) => {
          const ang = (i / (big ? 13 : 6)) * Math.PI * 2 + rnd(-0.25, 0.25);
          const len = rnd(0.55, 1) * (big ? 1 : 0.8);
          const pts: [number, number][] = [[0, 0]];
          let a2 = ang;
          for (let s = 1; s <= 5; s++) {
            a2 += rnd(-0.4, 0.4);
            pts.push([Math.cos(a2) * len * (s / 5) + rnd(-0.03, 0.03), Math.sin(a2) * len * (s / 5) + rnd(-0.03, 0.03)]);
          }
          return pts;
        }),
        // chunks of rock and burning earth that are thrown up
        debris: Array.from({ length: big ? 22 : 7 }, () => {
          const dir = Math.random() < 0.5 ? -1 : 1;
          return {
            vx: dir * rnd(25, big ? 200 : 95),
            vy: rnd(150, big ? 430 : 240),
            size: rnd(2.5, 5.5) * (big ? 1.4 : 1),
            spin: rnd(-12, 12),
            seed: rnd(0, 6),
            lie: rnd(-1, 1),
          };
        }),
        // clouds of dust and ash that roll away over the ground
        dust: Array.from({ length: big ? 10 : 4 }, () => ({
          dx: rnd(-1, 1),
          size: rnd(0.7, 1.3),
          lag: rnd(0, 0.15),
        })),
        // wisps of smoke that rise when the fire dies down
        smoke: Array.from({ length: big ? 9 : 2 }, () => ({
          dx: rnd(-1, 1),
          rise: rnd(0.7, 1.2),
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
    type Met = (typeof meteors)[number];
    /** The palette to use for the k-th part of a meteor: the mixed ones take turns. */
    const col = (m: Met, k: number): Pal => (m.mixed ? m.mixed[((Math.floor(k) % 3) + 3) % 3] : m.pal);
    const hits = new Set<unknown>(); // the impacts that have already shaken the stage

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
      const fade = 1 - clamp((t - 6.0) / 0.7);
      const skyFade = 1 - clamp((t - 3.7) / 1.8);

      // The Pokémon glows in dragon fire from the start, stronger when the big one hits, until the big fire dies.
      if (sprite) {
        const gl = clamp(t / 0.6) * fade;
        const big = clamp((t - BIG_AT - 0.8) / 0.4);
        sprite.style.filter =
          gl > 0.02
            ? `drop-shadow(0 0 ${5 * gl}px rgba(255,225,245,${0.9 * gl})) drop-shadow(0 0 ${(11 + 9 * big) * gl * (0.85 + 0.15 * Math.sin(t * 7))}px rgba(170,90,255,${0.95 * gl}))`
            : "";
      }

      c.save();
      c.globalCompositeOperation = "lighter";

      // The sky glows blue-violet, strongest at the top.
      const sky = c.createLinearGradient(0, 0, 0, h * 0.7);
      const skyPower = clamp(t / 0.5) * skyFade;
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
        // the crater: a glowing rim, and cracks that glow like lava and slowly cool
        const since = t - m.born - m.fall;
        const heat = (1 - clamp(since / (m.big ? 4.2 : 2.4))) ** 1.4 * fade;
        const spread = 1 - (1 - clamp(since / 0.3)) ** 3;
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineJoin = "round";
        c.strokeStyle = `rgba(${m.pal.ray[1]},${0.55 * heat * grow})`;
        c.lineWidth = m.big ? 3 : 1.8;
        c.beginPath();
        c.ellipse(m.tx, m.ty, R * 0.55 * spread, R * 0.55 * spread * FLAT * 1.4, 0, 0, 7);
        c.stroke();
        for (const [wide, color, alpha] of [
          [m.big ? 5 : 3, m.pal.ray[1], 0.35],
          [m.big ? 1.8 : 1.1, m.pal.ray[0], 0.9],
        ] as const) {
          c.strokeStyle = `rgba(${color},${alpha * heat})`;
          c.lineWidth = wide;
          for (const crack of m.cracks) {
            const n = Math.floor(spread * (crack.length - 1));
            if (n < 1) continue;
            c.beginPath();
            crack.slice(0, n + 1).forEach(([px, py], i) => {
              const x = m.tx + px * R * 0.95;
              const y = m.ty + py * R * 0.95 * FLAT * 1.4;
              if (i) c.lineTo(x, y);
              else c.moveTo(x, y);
            });
            c.stroke();
          }
        }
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
            if (m.mixed) {
              // red at the head, pink in the middle, violet at the end
              const lay = wide === 1 ? 0 : 2;
              const A = wide === 1 ? 0.65 : 0.95;
              tg.addColorStop(0, `rgba(${m.mixed[0].tail[lay]},${A})`);
              tg.addColorStop(0.4, `rgba(${m.mixed[1].tail[lay]},${A * 0.85})`);
              tg.addColorStop(0.75, `rgba(${m.mixed[2].tail[lay]},${A * 0.5})`);
              tg.addColorStop(1, `rgba(${m.mixed[2].tail[lay + 1]},0)`);
            } else {
              tg.addColorStop(0, from);
              tg.addColorStop(1, to);
            }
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
            const ep = col(m, em.seed);
            c.fillStyle = s < 0.35 ? `rgba(${ep.emberHi},${a})` : `rgba(${ep.emberLo},${a})`;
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
            const tp = col(m, i);
            c.fillStyle = i % 2 ? `rgba(${tp.tongue[0]},0.8)` : `rgba(${tp.tongue[1]},0.85)`;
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
        const burst = m.big ? 1.6 : 1.0; // the blast itself
        const life = m.big ? 3.5 : 1.9; // how long the fire burns
        if (a > life) continue;
        const q = clamp(a / burst);
        // the fire: it flares up at once, burns steadily, then dwindles and goes out
        const lq = a / life;
        const die = 1 - ((s) => s * s * (3 - 2 * s))(clamp((lq - 0.42) / 0.58));
        const fire = (1 - (1 - clamp(a / 0.22)) ** 2) * die;
        const dying = 1 - die;
        if (!m.big && !hits.has(m)) {
          hits.add(m);
          stage?.animate(
            [0, -6, 6, -4, 3, -1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            380,
          );
          navigator.vibrate?.(30);
        }
        // a small flash of light on every hit
        if (!m.big && a < 0.07) softFlash(c, w, h, "170,160,255", 0.16 * (1 - a / 0.07));
        if (m.big && a < 0.08) {
          softFlash(c, w, h, "190,190,255", 0.5 * (1 - a / 0.08));
          if (a < 0.05) {
            stage?.animate(
              [0, -20, 18, -14, 11, -8, 5, -3, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
              800,
            );
            navigator.vibrate?.([60, 30, 60, 30, 40]);
          }
        }
        // the Pokémon is jolted by the big one
        if (m.big && sprite && a < 0.9) {
          const jolt = Math.exp(-a * 6);
          sprite.style.translate = a < 0.7 ? `${Math.sin(a * 55) * 5 * jolt}px ${-14 * jolt * Math.abs(Math.cos(a * 16))}px` : "";
        }
        const R = ground.halfWidth * (m.big ? 1.05 : 0.36);
        // the big one drives a pillar of light into the sky
        if (m.big && a < 0.7) {
          const pk = 1 - clamp(a / 0.7);
          const pw = R * 0.22 * (0.4 + 0.6 * pk);
          const pg = c.createLinearGradient(0, m.ty, 0, topY);
          pg.addColorStop(0, `rgba(${m.pal.flash[0]},${0.7 * pk})`);
          pg.addColorStop(0.5, `rgba(${m.pal.flash[1]},${0.35 * pk})`);
          pg.addColorStop(1, `rgba(${m.pal.flash[2]},0)`);
          c.fillStyle = pg;
          c.fillRect(m.tx - pw, topY, pw * 2, m.ty - topY);
        }
        // dust and ash roll away over the ground
        c.save();
        c.globalCompositeOperation = "source-over";
        for (const d of m.dust) {
          const dk = clamp((a - d.lag) / (m.big ? 1.6 : 1.0));
          if (dk <= 0 || dk >= 1) continue;
          const dx = m.tx + d.dx * R * (0.3 + 0.9 * (1 - (1 - dk) ** 2));
          const dy = m.ty - 4 - dk * (m.big ? 34 : 16);
          const dr = (m.big ? 30 : 14) * d.size * (0.5 + dk);
          const dg = c.createRadialGradient(dx, dy, 0, dx, dy, dr);
          dg.addColorStop(0, `rgba(80,62,135,${0.32 * (1 - dk)})`);
          dg.addColorStop(1, "rgba(60,45,110,0)");
          c.fillStyle = dg;
          c.beginPath();
          c.ellipse(dx, dy, dr * 1.4, dr * 0.7, 0, 0, 7);
          c.fill();
        }
        // rock and burning earth fly up, spin, fall back and lie there glowing
        const ground0 = m.ty;
        for (const r of m.debris) {
          const air = r.vy / 260; // the time it is in the air
          const ra = Math.min(a, air);
          const rx = m.tx + r.vx * ra;
          const ry = a < air ? ground0 - r.vy * a + 260 * a * a : ground0 + r.lie * 3;
          const lie = clamp((a - air) / 0.4);
          const al = (a < air ? 1 : 1 - lie) * 0.95;
          if (al <= 0.02) continue;
          c.save();
          c.translate(rx, ry);
          c.rotate(a < air ? r.seed + r.spin * a : r.seed + r.spin * air);
          c.fillStyle = `rgba(32,20,58,${al})`;
          c.beginPath();
          c.moveTo(-r.size, -r.size * 0.3);
          c.lineTo(-r.size * 0.2, -r.size);
          c.lineTo(r.size, -r.size * 0.4);
          c.lineTo(r.size * 0.6, r.size * 0.7);
          c.lineTo(-r.size * 0.7, r.size * 0.6);
          c.closePath();
          c.fill();
          c.strokeStyle = `rgba(${m.pal.emberLo},${al * (0.9 - 0.7 * lie)})`;
          c.lineWidth = 1.2;
          c.stroke();
          c.restore();
        }
        c.restore();
        // a flash and rings spreading flat on the ground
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
        for (let i = 0; i < (m.big ? 3 : 2); i++) {
          const rq = clamp((q - i * 0.15) / (1 - i * 0.15));
          c.strokeStyle = `rgba(${m.pal.ring},${0.8 * (1 - rq)})`;
          c.lineWidth = m.big ? 4 * (1 - rq) + 1 : 2.5 * (1 - rq) + 0.8;
          c.beginPath();
          c.ellipse(m.tx, m.ty, R * (0.1 + 0.9 * rq), R * (0.1 + 0.9 * rq) * FLAT, 0, 0, 7);
          c.stroke();
        }
        // flames that burst up and flicker out
        m.flames.forEach((f, i) => {
          if (fire <= 0.02) return;
          const flick = Math.sin(a * 30 + f.phase + i);
          // as the fire dies down it gutters: it gets lower and flickers harder
          const gutter = 1 + 0.5 * dying * Math.sin(a * 11 + f.phase * 3);
          const hh = Math.max(f.hgt * (m.big ? 105 : 46) * fire * (0.8 + 0.2 * flick * (1 + dying)) * gutter, 0);
          flame(c, m.tx + f.dx * R * (m.big ? 0.7 : 0.5), m.ty, hh, (m.big ? 15 : 8) * (0.55 + 0.45 * die), 0.85 * Math.min(fire * 1.4, 1), col(m, i), flick * (3 + dying * 4));
        });
        // blue fire: a bloom, rays, tongues of flame and rising embers
        {
          const bq = q;
          const grow = fire;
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
            const bt = fire * clamp((a - b.delay) / 0.2);
            if (bt <= 0.02) return;
            const flick = Math.sin(a * 28 + b.phase + i);
            const hh = b.hgt * (m.big ? 120 : 52) * bt * (0.85 + 0.15 * flick * (1 + dying));
            blueFlame(
              c,
              m.tx + b.dx * R * (m.big ? 0.85 : 0.6),
              m.ty + Math.abs(b.dx) * 3,
              hh,
              (m.big ? 14 : 7) * b.wid * (0.6 + 0.4 * die),
              0.4 * Math.min(bt * 1.3, 1),
              b.lean * 10 * Math.min(lq * 2, 1) + flick * 3,
              flick,
              col(m, i),
            );
          });
          // embers keep drifting up from the fire for as long as it burns
          for (const e of m.rise) {
            const cyc = ((a * 0.85 + e.phase / 6) % 1.2) / 1.2;
            const ex = m.tx + e.dx * R * 0.7 + Math.sin(a * 6 + e.phase) * 6 * e.drift;
            const ey = m.ty - e.v * cyc * 1.2 * (m.big ? 1.1 : 0.8);
            const rp = col(m, e.phase);
            const ea = Math.sin(cyc * Math.PI) * Math.min(fire * 1.2, 1) * (0.6 + 0.4 * Math.sin(a * 30 + e.phase));
            c.fillStyle = `rgba(${cyc < 0.4 ? rp.rise[0] : rp.rise[1]},${ea})`;
            c.beginPath();
            c.arc(ex, ey, e.size * (1 - cyc * 0.5), 0, 7);
            c.fill();
          }
          // when the fire is nearly out: thin smoke, curling up from the glowing ashes
          if (dying > 0.35) {
            const sq = clamp((dying - 0.35) / 0.65);
            c.save();
            c.globalCompositeOperation = "source-over";
            for (const sm of m.smoke) {
              const k = (sq * 1.3 + sm.phase / 12) % 1;
              const sx = m.tx + sm.dx * R * 0.5 + Math.sin(k * 5 + sm.phase) * 8;
              const sy = m.ty - 8 - k * sm.rise * (m.big ? 90 : 40);
              const sr = (m.big ? 16 : 9) * (0.6 + 1.4 * k);
              const sa = Math.sin(k * Math.PI) * 0.22 * (1 - clamp((lq - 0.9) / 0.1)) * fade;
              const smg = c.createRadialGradient(sx, sy, 0, sx, sy, sr);
              smg.addColorStop(0, `rgba(95,75,150,${sa})`);
              smg.addColorStop(1, "rgba(70,50,120,0)");
              c.fillStyle = smg;
              c.beginPath();
              c.arc(sx, sy, sr, 0, 7);
              c.fill();
            }
            c.restore();
            // the ashes still glow, and slowly cool
            const ag = c.createRadialGradient(m.tx, m.ty, 0, m.tx, m.ty, R * 0.5);
            ag.addColorStop(0, `rgba(${m.pal.ray[1]},${0.3 * (1 - clamp((lq - 0.55) / 0.45)) * (0.7 + 0.3 * Math.sin(a * 9 + m.born * 7))})`);
            ag.addColorStop(1, `rgba(${m.pal.ray[1]},0)`);
            c.fillStyle = ag;
            c.save();
            c.translate(m.tx, m.ty);
            c.scale(1, FLAT * 2);
            c.translate(-m.tx, -m.ty);
            c.beginPath();
            c.arc(m.tx, m.ty, R * 0.5, 0, 7);
            c.fill();
            c.restore();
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
