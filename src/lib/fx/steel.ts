import type { FxEffect } from "./types";
import { softFlash } from "./shapes";

/**
 * Steel: Gyro Ball with Flash Cannon. Two cogwheels grind on the ground, a
 * silver core charges in the Pokémon and rings of light scan over it while two
 * rings of steel blades spin up around it, with sparks flying off the metal.
 * Then the core bursts in beams of light and the blades are flung out as
 * shrapnel.
 */
const steel: FxEffect = {
  duration: 4.2,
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
    const FLING = 2.0;
    const unit = Math.max(ground.height / 110, 0.7);

    /** How far a ring has turned: it spins faster and faster. */
    const spin = (t: number) => {
      const s = Math.max(t - 0.2, 0);
      const ramp = Math.min(s, 1.6);
      return 2 * t + 2.8 * ramp * ramp + 9 * Math.max(s - 1.6, 0);
    };
    const rings = [
      // the big blades, and the small ones turning the other way, closer in
      { n: 8, radius: 1.0, L: ground.halfWidth * 0.3, W: ground.halfWidth * 0.075, dir: 1, phase: 0 },
      { n: 6, radius: 0.55, L: ground.halfWidth * 0.2, W: ground.halfWidth * 0.052, dir: -1.25, phase: 0.4 },
    ];
    const sparks = Array.from({ length: 70 }, () => ({
      seed: rnd(0, 1),
      ring: Math.random() < 0.7 ? 0 : 1,
      blade: Math.floor(rnd(0, 8)),
      speed: rnd(2.2, 4),
      len: rnd(5, 14),
      lift: rnd(-1, 1),
    }));
    // The shrapnel of the blades that are flung out.
    const shards = Array.from({ length: 44 }, () => ({
      a: rnd(0, TAU),
      v: rnd(150, 430) * unit,
      size: rnd(3, 8) * unit,
      spin: rnd(-14, 14),
      lift: rnd(0.6, 1.2),
    }));
    const burst = Array.from({ length: 64 }, () => ({ a: rnd(0, TAU), v: rnd(120, 360) * unit, len: rnd(6, 16) }));
    let flung = false;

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
      const fade = 1 - clamp((t - 3.4) / 0.8);
      const grow = clamp((t - 0.15) / 0.5);
      const out = clamp((t - FLING) / 1.0); // how far the blades have been flung
      const theta = spin(t);

      if (!flung && t > FLING) {
        flung = true;
        stage?.animate(
          [0, -8, 8, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          550,
        );
        navigator.vibrate?.([30, 20, 70]);
      }

      // The Pokémon shines as light sweeps over it.
      const sweep1 = clamp((t - 0.05) / 0.5);
      const sweep2 = clamp((t - FLING) / 0.4);
      if (sprite) {
        const s = (sweep1 > 0 && sweep1 < 1 ? Math.sin(sweep1 * Math.PI) : 0) + (sweep2 > 0 && sweep2 < 1 ? Math.sin(sweep2 * Math.PI) : 0);
        sprite.style.filter = s > 0.02 ? `brightness(${1 + 0.5 * s}) contrast(${1 + 0.15 * s})` : "";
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
      if (t > 0.25 && t < FLING + 0.2) {
        c.save();
        c.globalCompositeOperation = "lighter";
        for (let j = 0; j < 3; j++) {
          const phase = (t * 0.8 + j / 3) % 1;
          const y = ground.y - phase * ground.height * 2.3;
          const a = Math.sin(phase * Math.PI) * 0.8 * fade * clamp((t - 0.25) / 0.3);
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
        const a = (i / ring.n) * TAU + theta * ring.dir + ring.phase;
        const behind = Math.sin(a) < 0;
        if (behind !== back) return;
        const r = R0 * ring.radius * grow * (1 + 1.4 * out * out);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r * FLAT + out * Math.sin(a) * ground.height * 0.4;
        const depth = 1 + 0.32 * Math.sin(a);
        const alpha = (behind ? 0.6 : 1) * fade * (1 - clamp(out * 1.15 - 0.2));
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
      const charge = clamp((t - 0.1) / 1.85);
      if (charge > 0 && t < FLING + 0.5) {
        const a = t - FLING;
        const burstK = a > 0 ? 1 + 3.5 * clamp(a / 0.35) : 1;
        const coreFade = a > 0 ? 1 - clamp(a / 0.5) : 1;
        const r = ground.height * (0.1 + 0.26 * charge) * (1 + 0.06 * Math.sin(t * 30)) * burstK;
        c.save();
        c.globalCompositeOperation = "lighter";
        const og = c.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
        og.addColorStop(0, `rgba(255,255,255,${coreFade})`);
        og.addColorStop(0.3, `rgba(200,222,255,${0.8 * coreFade})`);
        og.addColorStop(1, "rgba(120,160,255,0)");
        c.fillStyle = og;
        c.beginPath();
        c.arc(cx, cy, r * 2.4, 0, TAU);
        c.fill();
        // rays that turn around the core
        c.fillStyle = `rgba(230,242,255,${0.45 * charge * coreFade})`;
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * TAU + t * 1.6;
          const len = r * (2.6 + 1.6 * Math.sin(t * 9 + i * 1.9)) * (0.5 + charge);
          c.beginPath();
          c.moveTo(cx + Math.cos(ang + 1.57) * r * 0.1, cy + Math.sin(ang + 1.57) * r * 0.1);
          c.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
          c.lineTo(cx + Math.cos(ang - 1.57) * r * 0.1, cy + Math.sin(ang - 1.57) * r * 0.1);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      // Sparks: they fly off the blades while the rings grind through the air.
      if (t > 0.35 && t < FLING + 0.3) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        for (const s of sparks) {
          const ring = rings[s.ring];
          const phase = (t * s.speed + s.seed) % 1;
          const a = ((s.blade % ring.n) / ring.n) * TAU + theta * ring.dir + ring.phase;
          const r = R0 * ring.radius * grow;
          const tx = -Math.sin(a) * Math.sign(ring.dir);
          const ty = Math.cos(a) * FLAT * Math.sign(ring.dir);
          const x = cx + Math.cos(a) * r + tx * phase * 70 + Math.cos(a) * phase * 20;
          const y = cy + Math.sin(a) * r * FLAT + ty * phase * 70 + s.lift * phase * 30 + phase * phase * 24;
          const al = (1 - phase) * clamp((t - 0.35) / 0.3);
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
        c.translate(cx, cy);
        c.rotate(0.35);
        c.translate(-cx, -cy);
        c.fillStyle = band;
        c.fillRect(x - 60, cy - h, 120, h * 2);
        c.restore();
      }

      // The burst: beams of light, a flash, rings, sparks and flying shrapnel.
      if (t > FLING) {
        const a = t - FLING;
        if (a < 0.1) {
          softFlash(c, w, h, "235,245,255", 0.5 * (1 - a / 0.1));
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        // beams from the core
        if (a < 0.5) {
          const q = a / 0.5;
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * TAU + 0.2;
            const len = Math.max(w, h) * 0.65 * (1 - (1 - Math.min(q * 2.5, 1)) ** 2);
            const bg = c.createLinearGradient(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
            bg.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - q)})`);
            bg.addColorStop(1, "rgba(150,190,255,0)");
            c.strokeStyle = bg;
            c.lineWidth = 6 * (1 - q) + 1;
            c.beginPath();
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
            c.stroke();
          }
        }
        for (let i = 0; i < 2; i++) {
          const k = clamp((a - i * 0.18) / 0.8);
          if (k <= 0 || k >= 1) continue;
          c.strokeStyle = `rgba(225,240,255,${0.85 * (1 - k)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(ground.x, ground.y, ground.halfWidth * (0.2 + 1.2 * k), ground.halfWidth * (0.2 + 1.2 * k) * 0.14, 0, 0, TAU);
          c.stroke();
          c.beginPath();
          c.ellipse(cx, cy, ground.halfWidth * (0.2 + 1.2 * k), ground.halfWidth * (0.2 + 1.2 * k) * FLAT * 1.5, 0, 0, TAU);
          c.stroke();
        }
        // sparks from the burst
        c.lineCap = "round";
        for (const b of burst) {
          const age = a;
          if (age > 0.9) continue;
          const x = cx + Math.cos(b.a) * b.v * age;
          const y = cy + Math.sin(b.a) * b.v * age * 0.6 + 320 * age * age * 0.5;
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
          const x = cx + Math.cos(sh.a) * sh.v * age;
          const y = cy + Math.sin(sh.a) * sh.v * age * 0.6 * sh.lift + 380 * unit * age * age * 0.5;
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
    };
  },
};

export default steel;
