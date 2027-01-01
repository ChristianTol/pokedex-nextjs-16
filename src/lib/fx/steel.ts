import type { FxEffect } from "./types";
import { ballBeat, featherEdges, softFlash } from "./shapes";

/**
 * Steel: Gyro Ball with Flash Cannon. Two cogwheels grind on the ground, a
 * silver core charges in the Pokémon and rings of light scan over it while two
 * rings of steel blades spin up around it, with sparks flying off the metal.
 * Then the core bursts in beams of light and the blades are flung out as
 * shrapnel.
 */
const steel: FxEffect = {
  duration: 8.0,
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
    const FLAT = 0.3; // the rings around the Pokémon are seen from slightly above
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.1;
    const R0 = ground.halfWidth * 1.0;
    const BALL_AT = 1.5; // the gears turn first; then the ball and the blades rise and form
    const ARRIVE = 4.2; // the ball is in the middle: it hangs there and spins up
    const FLING = 5.8; // it has turned into a ball of light, and bursts
    const unit = Math.max(ground.height / 110, 0.7);

    /** How far a ring has turned: it spins faster and faster. */
    const spin = (t: number) => {
      const s = Math.max(t - BALL_AT, 0);
      const ramp = Math.min(s, ARRIVE - BALL_AT);
      // once the ball hangs in the middle it spins up fast
      const u = Math.min(Math.max(t - ARRIVE, 0), FLING - ARRIVE);
      const after = Math.max(t - FLING, 0);
      return 1.3 * t + ramp * ramp + 5 * u + 5 * u * u + (5 + 10 * (FLING - ARRIVE)) * after;
    };
    const rings = [
      // the big blades, and the small ones turning the other way, closer in
      { n: 8, radius: 0.6, L: ground.halfWidth * 0.3, W: ground.halfWidth * 0.075, dir: 1, phase: 0 },
      { n: 6, radius: 0.38, L: ground.halfWidth * 0.2, W: ground.halfWidth * 0.052, dir: -1.25, phase: 0.4 },
    ];
    const sparks = Array.from({ length: 70 }, () => ({
      seed: rnd(0, 1),
      ring: Math.random() < 0.7 ? 0 : 1,
      blade: Math.floor(rnd(0, 8)),
      speed: rnd(2.2, 4),
      len: rnd(5, 14),
      lift: rnd(-1, 1),
    }));
    // Pieces of metal that come out of the cogwheels and are drawn up into the ball,
    // which fills with them.
    const stream = Array.from({ length: 180 }, () => {
      const left = Math.random() < 0.55;
      return {
        born: BALL_AT - 0.3 + Math.random() * (ARRIVE - BALL_AT - 0.2),
        life: rnd(1.0, 1.6),
        // where it leaves: a spot on one of the two cogwheels
        gx: ground.x + (left ? -1 : 1) * ground.halfWidth * 0.267 + rnd(-1, 1) * ground.halfWidth * (left ? 0.3 : 0.2),
        gy: ground.y + rnd(-1, 1) * ground.halfWidth * 0.05,
        curl: rnd(-1.4, 1.4),
        size: rnd(7, 14) * unit,
        spin: rnd(-12, 12),
        phase: rnd(0, 6),
      };
    });
    // The shrapnel of the blades that are flung out.
    const shards = Array.from({ length: 44 }, () => ({
      a: rnd(0, TAU),
      v: rnd(90, 250) * unit,
      size: rnd(3, 8) * unit,
      spin: rnd(-14, 14),
      lift: rnd(0.6, 1.2),
    }));
    const burst = Array.from({ length: 64 }, () => ({ a: rnd(0, TAU), v: rnd(80, 210) * unit, len: rnd(6, 16) }));
    const aftershock = [false, false, false];

    /** A four-point flare of light. */
    function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const g = c.createRadialGradient(x, y, 0, x, y, r * 0.6);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(190,215,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r * 0.6, 0, TAU);
      c.fill();
      c.strokeStyle = `rgba(235,245,255,${a})`;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - r, y);
      c.lineTo(x + r, y);
      c.moveTo(x, y - r * 0.9);
      c.lineTo(x, y + r * 0.9);
      c.stroke();
      c.restore();
    }

    /**
     * The details of the steel ball: a gyro with panel seams that turn round it, a
     * band with bolts round the equator, a brushed surface, scratches and a
     * highlight, and two thin gyroscope rings round the outside.
     */
    function gyroDetails(c: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, a: number) {
      c.save();
      c.globalAlpha = a;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.clip();
      // brushed metal: fine curved lines that follow the sphere
      c.lineWidth = 0.6;
      for (let i = -9; i <= 9; i++) {
        const yy = y + (i / 9.5) * r;
        const half = Math.sqrt(Math.max(0, 1 - (i / 9.5) ** 2)) * r;
        c.strokeStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.1)";
        c.beginPath();
        c.ellipse(x, yy, half, r * 0.07, 0, 0, TAU);
        c.stroke();
      }
      // panel seams: great circles that turn round the vertical axis
      for (let k = 0; k < 6; k++) {
        const phi = turn + (k * Math.PI) / 6;
        const rx = Math.abs(Math.cos(phi)) * r;
        if (rx < r * 0.04) continue;
        const front = Math.cos(phi) > 0;
        c.strokeStyle = "rgba(14,18,30,0.8)";
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(x, y, rx, r, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : (3 * Math.PI) / 2);
        c.stroke();
        c.strokeStyle = "rgba(215,230,250,0.5)";
        c.lineWidth = 0.7;
        c.beginPath();
        c.ellipse(x + 0.9, y, rx, r, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : (3 * Math.PI) / 2);
        c.stroke();
      }
      // the equator: a darker band with a bolt every so often
      const tilt = 0.3;
      const band = r * 0.22;
      const bandGrad = c.createLinearGradient(x, y - band, x, y + band);
      bandGrad.addColorStop(0, "rgba(20,26,40,0.0)");
      bandGrad.addColorStop(0.2, "rgba(20,26,40,0.55)");
      bandGrad.addColorStop(0.5, "rgba(60,72,96,0.7)");
      bandGrad.addColorStop(0.8, "rgba(14,18,30,0.65)");
      bandGrad.addColorStop(1, "rgba(14,18,30,0)");
      c.fillStyle = bandGrad;
      c.fillRect(x - r, y - band, r * 2, band * 2);
      for (const dy of [-0.2, 0.2]) {
        c.strokeStyle = "rgba(220,234,252,0.55)";
        c.lineWidth = 0.9;
        c.beginPath();
        c.ellipse(x, y + dy * r * 0.6, r, r * tilt * 0.35, 0, 0, Math.PI);
        c.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const ang = turn * 1.4 + (i / 12) * TAU;
        if (Math.sin(ang) <= 0) continue;
        const bx = x + Math.cos(ang) * r * 0.93;
        const by2 = y + Math.sin(ang) * r * 0.1;
        const sz = r * 0.055 * (0.5 + 0.5 * Math.sin(ang));
        c.fillStyle = "rgb(30,38,56)";
        c.beginPath();
        c.arc(bx, by2, sz * 1.5, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(235,245,255,0.9)";
        c.beginPath();
        c.arc(bx - sz * 0.3, by2 - sz * 0.3, sz * 0.7, 0, TAU);
        c.fill();
      }
      // scratches and dents
      c.strokeStyle = "rgba(235,245,255,0.35)";
      c.lineWidth = 0.6;
      c.beginPath();
      for (const [ax, ay, bx2, by3] of [[-0.5, 0.35, -0.2, 0.55], [0.3, -0.2, 0.55, -0.05], [0.1, 0.6, 0.4, 0.5], [-0.6, -0.15, -0.35, -0.3]] as const) {
        c.moveTo(x + ax * r, y + ay * r);
        c.lineTo(x + bx2 * r, y + by3 * r);
      }
      c.stroke();
      // the highlight
      const hl = c.createRadialGradient(x - r * 0.38, y - r * 0.42, 0, x - r * 0.38, y - r * 0.42, r * 0.45);
      hl.addColorStop(0, "rgba(255,255,255,0.85)");
      hl.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = hl;
      c.fillRect(x - r, y - r, r * 2, r * 2);
      c.restore();
      // two thin gyroscope rings round the ball, turning slowly against each other
      c.save();
      c.globalAlpha = a;
      for (const [k, rot, col] of [[1.28, turn * 0.5, "rgba(210,226,250,0.8)"], [1.14, -turn * 0.7 + 1, "rgba(150,172,205,0.75)"]] as const) {
        c.strokeStyle = col;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(x, y, r * k, r * k * Math.abs(Math.cos(rot)) * 0.4 + r * 0.04, rot * 0.3, 0, TAU);
        c.stroke();
      }
      c.restore();
    }

    /** A cogwheel lying on the ground (flattened by hand, so lines stay even). */
    function gear(c: CanvasRenderingContext2D, gx: number, gy: number, R: number, teeth: number, rot: number, alpha: number) {
      const FG = 0.3;
      const pts: [number, number][] = [];
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * TAU + rot;
        const step = TAU / teeth;
        for (const [da, rr] of [[-0.3, 0.8], [-0.17, 1], [0.17, 1], [0.3, 0.8]] as const) {
          const ang = a + da * step * 1.6;
          pts.push([gx + Math.cos(ang) * R * rr, gy + Math.sin(ang) * R * rr * FG]);
        }
      }
      c.save();
      c.globalAlpha = alpha;
      // thickness: a darker copy below
      c.fillStyle = "rgb(40,48,66)";
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py + 5 * unit) : c.moveTo(px, py + 5 * unit)));
      c.closePath();
      c.fill();
      const g = c.createLinearGradient(gx - R, gy, gx + R, gy);
      g.addColorStop(0, "rgb(120,136,160)");
      g.addColorStop(0.45, "rgb(236,244,255)");
      g.addColorStop(1, "rgb(90,104,130)");
      c.fillStyle = g;
      c.beginPath();
      pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.9)";
      c.lineWidth = 1;
      c.stroke();
      // the hub
      c.fillStyle = "rgb(28,34,50)";
      c.beginPath();
      c.ellipse(gx, gy, R * 0.28, R * 0.28 * FG, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(220,235,255,0.8)";
      c.beginPath();
      c.ellipse(gx, gy, R * 0.28, R * 0.28 * FG, 0, 0, TAU);
      c.stroke();
      c.restore();
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 7.2) / 0.8);
      const grow = clamp((t - BALL_AT) / 1.0);
      // the ball forms low over the foot and rises to the middle of the Pokémon
      const formT = clamp((t - BALL_AT) / (ARRIVE - BALL_AT));
      const foot = ground.y - ground.height * 0.12;
      const by = foot + (cy - foot) * (1 - (1 - formT) ** 2);
      /** How far a blade is still away from the ball: 1 far out and low, 0 in its place. */
      const pullOf = (i: number, n: number) => {
        const v = clamp(formT * 1.25 - (i / n) * 0.25);
        return 1 - (1 - (1 - (1 - v) ** 3));
      };
      const out = clamp((t - FLING) / 1.0); // how far the blades have been flung
      const theta = spin(t);

      // the blast hits hard, and rumbles on in two aftershocks
      for (let i = 0; i < 3; i++) {
        if (aftershock[i] || t < FLING + i * 0.3) continue;
        aftershock[i] = true;
        const amp = [32, 20, 12][i];
        stage?.animate(
          [0, -amp, amp, -amp * 0.8, amp * 0.65, -amp * 0.5, amp * 0.35, -amp * 0.2, amp * 0.1, 0].map((x, k) => ({
            transform: `translate(${x}px, ${k % 2 ? x * 0.35 : -x * 0.35}px)`,
          })),
          i === 0 ? 1100 : 700,
        );
        navigator.vibrate?.(i === 0 ? [70, 25, 140, 25, 70] : 50);
      }

      // The Pokémon shines as light sweeps over it.
      const sweep1 = clamp((t - BALL_AT) / 0.5);
      const sweep2 = clamp((t - FLING) / 0.4);
      if (sprite) {
        const quake = Math.exp(-Math.max(t - FLING, 0) * 3.5) * (t > FLING ? 1 : 0);
        // while the ball spins up it strains and vibrates; the blast makes it swell with power and throws it back
        const strain = t > ARRIVE && t < FLING ? clamp((t - ARRIVE) / (FLING - ARRIVE)) : 0;
        // it draws itself up as the ball starts to rise, and relaxes as everything fades
        const up = clamp((t - BALL_AT) / 0.6) * fade;
        sprite.style.translate = quake > 0.03 || strain > 0.02 || up > 0.01 ? `${Math.sin(t * 90) * 7 * quake + Math.sin(t * 140) * 1.6 * strain}px ${Math.cos(t * 70) * 4 * quake - 4 * up}px` : "";
        sprite.style.rotate = quake > 0.03 ? `${Math.sin(t * 40) * 5 * quake}deg` : "";
        sprite.style.scale = quake > 0.03 || up > 0.01 ? String(1 + 0.03 * up + 0.09 * quake) : "";
        const s = (sweep1 > 0 && sweep1 < 1 ? Math.sin(sweep1 * Math.PI) : 0) + (sweep2 > 0 && sweep2 < 1 ? Math.sin(sweep2 * Math.PI) : 0);
        // a cold steel glow that builds with the ball and flares at the blast
        const gl = clamp((t - BALL_AT) / (FLING - BALL_AT)) * fade;
        sprite.style.filter =
          s > 0.02 || gl > 0.02
            ? `brightness(${1 + 0.5 * s}) contrast(${1 + 0.15 * s}) drop-shadow(0 0 ${(5 + 5 * quake) * gl}px rgba(225,240,255,${0.9 * gl})) drop-shadow(0 0 ${(12 + 14 * quake) * gl}px rgba(120,170,230,${0.95 * gl}))`
            : "";
      }

      // The ground: a turntable ring, and two cogwheels that grind together.
      c.save();
      c.translate(ground.x, ground.y);
      c.globalCompositeOperation = "lighter";
      const ga = clamp(t / 0.4) * fade;
      for (const [rr, alpha] of [
        [1.0, 0.7],
        [0.84, 0.4],
      ] as const) {
        c.strokeStyle = `rgba(205,222,245,${alpha * ga})`;
        c.lineWidth = 1.3;
        c.beginPath();
        c.ellipse(0, 0, ground.halfWidth * rr, ground.halfWidth * rr * 0.14, 0, 0, TAU);
        c.stroke();
      }
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU + theta * 0.5;
        const c0 = Math.cos(a);
        const s0 = Math.sin(a);
        c.strokeStyle = `rgba(235,245,255,${0.75 * ga})`;
        c.beginPath();
        c.moveTo(c0 * ground.halfWidth * 0.84, s0 * ground.halfWidth * 0.84 * 0.14);
        c.lineTo(c0 * ground.halfWidth * 1.0, s0 * ground.halfWidth * 1.0 * 0.14);
        c.stroke();
      }
      c.restore();
      const gearAlpha = clamp((t - 0.1) / 0.4) * (1 - clamp((t - FLING - 0.2) / 0.6)) * fade;
      if (gearAlpha > 0) {
        const R1 = ground.halfWidth * 0.34;
        const R2 = ground.halfWidth * 0.24;
        const turn = spin(t) * 0.35;
        const mesh = (R1 + R2) * 0.46;
        gear(c, ground.x - mesh, ground.y, R1, 14, turn, gearAlpha);
        gear(c, ground.x + mesh, ground.y, R2, 10, -turn * (14 / 10) + Math.PI / 10, gearAlpha);
      }

      // Rings of light scan up and down over the Pokémon.
      if (t > BALL_AT && t < FLING + 0.2) {
        c.save();
        c.globalCompositeOperation = "lighter";
        for (let j = 0; j < 3; j++) {
          const phase = (t * 0.8 + j / 3) % 1;
          const y = ground.y - phase * ground.height * 2.3;
          const a = Math.sin(phase * Math.PI) * 0.8 * fade * clamp((t - BALL_AT) / 0.3);
          const rx = R0 * 0.95;
          for (const [width, k] of [[5, 0.25], [1.4, 1]] as const) {
            c.strokeStyle = `rgba(215,232,255,${a * k})`;
            c.lineWidth = width;
            c.beginPath();
            c.ellipse(cx, y, rx, rx * 0.13, 0, 0, TAU);
            c.stroke();
          }
        }
        c.restore();
      }

      // One blade of a ring, drawn back-to-front.
      const blade = (ring: (typeof rings)[number], i: number, back: boolean) => {
        const pull = pullOf(i, ring.n);
        const a = (i / ring.n) * TAU + theta * ring.dir + ring.phase + pull * 2.2 * ring.dir;
        const behind = Math.sin(a) < 0;
        if (behind !== back) return;
        const r = R0 * ring.radius * grow * (1 + 0.25 * out * out) * (1 + 0.5 * pull);
        const x = cx + Math.cos(a) * r;
        const y = by + Math.sin(a) * r * FLAT + out * Math.sin(a) * ground.height * 0.15 + pull * ground.height * 0.3;
        const depth = 1 + 0.32 * Math.sin(a);
        const alpha = (behind ? 0.6 : 1) * fade * (1 - clamp(out * 1.44 - 0.15));
        if (alpha <= 0.01) return;
        const rot = Math.atan2(Math.cos(a) * FLAT * Math.sign(ring.dir), -Math.sin(a) * Math.sign(ring.dir));
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        c.scale(depth * grow, depth * grow);
        c.globalAlpha = alpha;
        const L = ring.L;
        const W = ring.W;
        // a steel blade: a sharp wedge with a bright bevel along it
        const g = c.createLinearGradient(0, -W, 0, W);
        g.addColorStop(0, "rgb(52,62,82)");
        g.addColorStop(0.35, "rgb(188,204,226)");
        g.addColorStop(0.5, "rgb(255,255,255)");
        g.addColorStop(0.72, "rgb(118,134,160)");
        g.addColorStop(1, "rgb(38,46,64)");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(-L, 0);
        c.lineTo(-L * 0.3, -W);
        c.lineTo(L * 1.15, 0);
        c.lineTo(-L * 0.3, W);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(240,248,255,0.95)";
        c.lineWidth = 1;
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.7)";
        c.beginPath();
        c.moveTo(-L * 0.9, 0);
        c.lineTo(L * 1.05, 0);
        c.stroke();
        c.restore();
        // a glint runs along the blade as it turns towards the light
        const glint = Math.max(0, Math.cos(a - 5.0)) ** 12;
        if (glint > 0.05) star(c, x + Math.cos(rot) * ring.L * 0.4 * depth, y + Math.sin(rot) * ring.L * 0.4 * depth, 20 * glint * depth, glint * fade);
      };
      for (const ring of rings) for (let i = 0; i < ring.n; i++) blade(ring, i, true);

      // The core: a silver light that charges in the middle of the Pokémon.
      // a few flashes of light while the ball turns into light
      let flashK = 0;
      for (const ft of [ARRIVE + 0.9, ARRIVE + 1.25, ARRIVE + 1.5]) {
        if (t > ft) flashK = Math.max(flashK, Math.exp(-(t - ft) * 9));
      }
      if (flashK > 0.02 && t < FLING) softFlash(c, w, h, "225,238,255", 0.2 * flashK * fade, 0.25);
      const charge = clamp((t - BALL_AT) / (ARRIVE - BALL_AT));
      // the steel ball turns into a ball of light before it bursts
      const lt = clamp((t - (ARRIVE + 0.6)) / (FLING - ARRIVE - 0.9));
      const light = lt * lt * (3 - 2 * lt);
      if (charge > 0 && t < FLING + 0.5) {
        const a = t - FLING;
        const burstK = a > 0 ? 1 + 3.5 * clamp(a / 0.35) : 1;
        const coreFade = a > 0 ? 1 - clamp(a / 0.5) : 1;
        const rb = ground.height * (0.1 + 0.26 * charge) * (1 + 0.6 * light) * ballBeat(t, FLING);
        const r = rb * burstK;
        // the ball itself only swells a little as it bursts, and its glow stays within the hologram
        const rs = rb * (1 + 1.2 * clamp(a / 0.35));
        const glowR = Math.min(r * 3.0, ground.halfWidth * 2.2);
        c.save();
        c.globalCompositeOperation = "lighter";
        // bright light builds up round the ball while it forms
        const bright = (0.35 * charge ** 1.4 + 0.65 * light) * coreFade;
        const og = c.createRadialGradient(cx, by, Math.min(r * 0.6, glowR * 0.3), cx, by, glowR);
        og.addColorStop(0, `rgba(245,250,255,${0.95 * bright})`);
        og.addColorStop(0.3, `rgba(185,212,255,${0.6 * bright})`);
        og.addColorStop(1, "rgba(110,150,255,0)");
        c.fillStyle = og;
        c.beginPath();
        c.arc(cx, by, glowR, 0, TAU);
        c.fill();
        // a ball of steel: dark metal, lit from the upper left, with a cold rim light
        c.globalCompositeOperation = "source-over";
        const sphere = c.createRadialGradient(cx - rs * 0.35, by - rs * 0.4, rs * 0.05, cx, by, rs * 1.05);
        const sf = coreFade * (1 - light);
        sphere.addColorStop(0, `rgba(238,246,255,${sf})`);
        sphere.addColorStop(0.35, `rgba(150,168,196,${sf})`);
        sphere.addColorStop(0.8, `rgba(52,62,84,${sf})`);
        sphere.addColorStop(1, `rgba(24,30,46,${sf})`);
        c.fillStyle = sphere;
        c.beginPath();
        c.arc(cx, by, rs, 0, TAU);
        c.fill();
        c.strokeStyle = `rgba(200,220,245,${0.7 * sf})`;
        c.lineWidth = 1.2;
        c.stroke();
        gyroDetails(c, cx, by, rs, theta * 0.5, sf * Math.min(charge * 3, 1));
        // the ball of light: white in the middle, blue at the edge
        if (light > 0.01) {
          const lg = c.createRadialGradient(cx, by, 0, cx, by, rs * 1.3);
          lg.addColorStop(0, `rgba(255,255,255,${light * coreFade})`);
          lg.addColorStop(0.5, `rgba(255,255,255,${0.95 * light * coreFade})`);
          lg.addColorStop(0.78, `rgba(220,236,255,${0.65 * light * coreFade})`);
          lg.addColorStop(1, "rgba(150,190,255,0)");
          c.fillStyle = lg;
          c.beginPath();
          c.arc(cx, by, rs * 1.3, 0, TAU);
          c.fill();
        }
        // the light: soft layers of glow that swell as the ball turns into light, and flash
        c.globalCompositeOperation = "lighter";
        const flick = 0.9 + 0.1 * Math.sin(t * (10 + 20 * light)) + 0.25 * flashK;
        for (const [m, al] of [[1.5, 0.6], [2.3, 0.38], [3.4, 0.22]] as const) {
          const lr = Math.min(rs * m, glowR);
          const lg2 = c.createRadialGradient(cx, by, rs * 0.4, cx, by, lr);
          lg2.addColorStop(0, `rgba(240,248,255,${al * light * flick * coreFade})`);
          lg2.addColorStop(1, "rgba(130,170,255,0)");
          c.fillStyle = lg2;
          c.beginPath();
          c.arc(cx, by, lr, 0, TAU);
          c.fill();
        }
        c.restore();
      }

      // Pieces of metal rise out of the cogwheels in curves and fill the ball.
      for (const p of stream) {
        const k = (t - p.born) / p.life;
        if (k <= 0 || k >= 1) continue;
        const e = k * k * (3 - 2 * k);
        const x = p.gx + (cx - p.gx) * e + Math.sin(k * 6 + p.phase) * 16 * p.curl * (1 - k) * unit;
        const y = p.gy + (by - p.gy) * e - Math.sin(k * Math.PI) * ground.height * 0.25;
        const sz = p.size * (1 - 0.55 * k);
        c.save();
        c.translate(x, y);
        c.rotate(p.spin * k + p.phase);
        c.globalAlpha = Math.sin(Math.min(k * 1.6, 1) * Math.PI * 0.5) * (1 - clamp((k - 0.88) / 0.12)) * fade;
        const sg = c.createLinearGradient(-sz, 0, sz, 0);
        sg.addColorStop(0, "rgb(70,82,104)");
        sg.addColorStop(0.5, "rgb(245,250,255)");
        sg.addColorStop(1, "rgb(110,124,150)");
        c.fillStyle = sg;
        c.beginPath();
        c.moveTo(-sz, 0);
        c.lineTo(0, -sz * 0.55);
        c.lineTo(sz * 1.2, 0);
        c.lineTo(0, sz * 0.55);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Sparks: they fly off the blades while the rings grind through the air.
      if (t > BALL_AT && t < FLING + 0.3) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        for (const s of sparks) {
          const ring = rings[s.ring];
          const phase = (t * s.speed + s.seed) % 1;
          const pull = pullOf(s.blade % ring.n, ring.n);
          const a = ((s.blade % ring.n) / ring.n) * TAU + theta * ring.dir + ring.phase + pull * 2.2 * ring.dir;
          const r = R0 * ring.radius * grow * (1 + 0.5 * pull);
          const tx = -Math.sin(a) * Math.sign(ring.dir);
          const ty = Math.cos(a) * FLAT * Math.sign(ring.dir);
          const x = cx + Math.cos(a) * r + tx * phase * 70 + Math.cos(a) * phase * 20;
          const y = by + Math.sin(a) * r * FLAT + ty * phase * 70 + s.lift * phase * 30 + phase * phase * 24;
          const al = (1 - phase) * clamp((t - BALL_AT) / 0.3);
          c.strokeStyle = `rgba(255,${200 + Math.floor(40 * (1 - phase))},120,${al})`;
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - tx * s.len * (1 - phase * 0.5), y - ty * s.len * (1 - phase * 0.5));
          c.stroke();
        }
        c.restore();
      }

      for (const ring of rings) for (let i = 0; i < ring.n; i++) blade(ring, i, false);

      // A silver shine sweeps over the hologram, twice.
      for (const [k, strength] of [
        [sweep1, 0.34],
        [sweep2, 0.55],
      ] as const) {
        if (k <= 0 || k >= 1) continue;
        c.save();
        c.globalCompositeOperation = "lighter";
        const x = -w * 0.2 + w * 1.4 * k;
        const band = c.createLinearGradient(x - 60, 0, x + 60, 0);
        band.addColorStop(0, "rgba(220,235,255,0)");
        band.addColorStop(0.5, `rgba(235,245,255,${strength * Math.sin(k * Math.PI)})`);
        band.addColorStop(1, "rgba(220,235,255,0)");
        c.translate(cx, by);
        c.rotate(0.35);
        c.translate(-cx, -by);
        c.fillStyle = band;
        c.fillRect(x - 60, by - h, 120, h * 2);
        c.restore();
      }

      // The burst: beams of light, a flash, rings, sparks and flying shrapnel.
      if (t > FLING) {
        const a = t - FLING;
        if (a < 0.1) {
          softFlash(c, w, h, "235,245,255", 0.85 * (1 - a / 0.1));
          softFlash(c, w, h, "180,210,255", 0.3 * (1 - clamp(a / 0.5)));
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        // a round ball of light that swells and fades
        if (a < 0.7) {
          const q = a / 0.7;
          const R = ground.halfWidth * (0.8 + 2.4 * (1 - (1 - q) ** 2));
          const bg = c.createRadialGradient(cx, by, 0, cx, by, R);
          bg.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - q) ** 1.2})`);
          bg.addColorStop(0.5, `rgba(215,232,255,${0.55 * (1 - q) ** 1.2})`);
          bg.addColorStop(1, "rgba(140,180,255,0)");
          c.fillStyle = bg;
          c.beginPath();
          c.arc(cx, by, R, 0, TAU);
          c.fill();
        }
        for (let i = 0; i < 2; i++) {
          const k = clamp((a - i * 0.18) / 0.8);
          if (k <= 0 || k >= 1) continue;
          c.strokeStyle = `rgba(225,240,255,${0.9 * (1 - k)})`;
          c.lineWidth = 3.5 * (1 - k) + 1;
          c.beginPath();
          c.ellipse(ground.x, ground.y, ground.halfWidth * (0.2 + 1.3 * k), ground.halfWidth * (0.2 + 1.3 * k) * 0.14, 0, 0, TAU);
          c.stroke();
          c.beginPath();
          c.ellipse(cx, by, ground.halfWidth * (0.2 + 1.3 * k), ground.halfWidth * (0.2 + 1.3 * k) * FLAT * 1.5, 0, 0, TAU);
          c.stroke();
        }
        // sparks from the burst
        c.lineCap = "round";
        for (const b of burst) {
          const age = a;
          if (age > 0.9) continue;
          const x = cx + Math.cos(b.a) * b.v * 1.7 * age;
          const y = by + Math.sin(b.a) * b.v * 1.7 * age * 0.6 + 320 * age * age * 0.5;
          c.strokeStyle = `rgba(255,225,150,${1 - age / 0.9})`;
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - Math.cos(b.a) * b.len, y - Math.sin(b.a) * b.len * 0.6);
          c.stroke();
        }
        c.restore();
        // shrapnel: pieces of metal that spin out and fall
        for (const sh of shards) {
          const age = a;
          if (age > 1.3) continue;
          const x = cx + Math.cos(sh.a) * sh.v * 1.5 * age;
          const y = by + Math.sin(sh.a) * sh.v * 1.5 * age * 0.6 * sh.lift + 380 * unit * age * age * 0.5;
          c.save();
          c.translate(x, y);
          c.rotate(sh.spin * age);
          c.globalAlpha = (1 - clamp((age - 0.8) / 0.5)) * fade;
          const sg = c.createLinearGradient(-sh.size, 0, sh.size, 0);
          sg.addColorStop(0, "rgb(70,82,104)");
          sg.addColorStop(0.5, "rgb(245,250,255)");
          sg.addColorStop(1, "rgb(110,124,150)");
          c.fillStyle = sg;
          c.beginPath();
          c.moveTo(-sh.size, 0);
          c.lineTo(0, -sh.size * 0.55);
          c.lineTo(sh.size * 1.2, 0);
          c.lineTo(0, sh.size * 0.55);
          c.closePath();
          c.fill();
          c.restore();
        }
      }
      // the big ball of light and the blast reach beyond the canvas: they fade out at its edges, so no square shows
      if (t > FLING) featherEdges(c, w, h, w * 0.16, h * 0.12);
    };
  },
};

export default steel;
