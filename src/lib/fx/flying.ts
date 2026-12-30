import { softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Flying: Aeroblast. A tornado of wind builds up inside the light beam round
 * the Pokémon, carrying ribbons of air, clouds, dust and feathers up in a
 * spiral while the Pokémon is lifted and swayed. Then one big crescent of air
 * cuts through it: a flash, a shock wave over the ground, and the tornado
 * bursts apart so that the feathers drift down.
 */
const flying: FxEffect = {
  duration: 6.0,
  pace: 1.25,
  create(w, h, { stage, beam, sprite, ground: given }) {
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
    const FLAT = 0.14;
    const unit = Math.max(ground.height / 110, 0.7);
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.1;
    const BLAST = 3.8; // the crescents burst out
    const LIFT = ground.height * 0.32;

    // The beam widens upwards; the tornado stays inside it.
    const footA = ground.halfWidth;
    const beamTop = ground.y - ground.height * 2.5 - 16;
    const topY = Math.max(24, beamTop);
    const widen = (footA * 0.583) / (ground.y - beamTop);
    const topA = Math.min(footA + (ground.y - topY) * widen, w / 2 - 4);
    const H = ground.y - topY - 8; // height of the tornado
    /** The radius of the tornado at a height 0..1: narrow at the foot, wide at the top. */
    const radiusAt = (hf: number) => (footA + (topA - footA) * hf) * (0.42 + 0.5 * hf);
    const spin = Math.random() < 0.5 ? 1 : -1;

    // The six crescents of the burst go to: the middle of the beam on both sides,
    // and the four corners of the beam (upper and lower, left and right).
    const midA = (footA + (topA - footA) * ((ground.y - cy) / H)) * 0.95;
    const TARGETS: [number, number][] = [
      [-midA, 0],
      [midA, 0],
      [-topA * 0.92, topY + 22 - cy],
      [topA * 0.92, topY + 22 - cy],
      [-footA * 0.95, ground.y - 6 - cy],
      [footA * 0.95, ground.y - 6 - cy],
    ];

    // Ribbons of air that spiral up the funnel.
    const ribbons = Array.from({ length: 30 }, () => ({
      born: rnd(0.2, 2.8),
      h0: Math.random(),
      rise: rnd(0.12, 0.22),
      a0: rnd(0, TAU),
      speed: rnd(2.6, 4.2),
      span: rnd(0.9, 2.0),
      width: rnd(1.1, 2.8) * unit,
      off: rnd(0.8, 1.1),
    }));
    // Clouds and dust that are carried along.
    const clouds = Array.from({ length: 18 }, () => ({
      born: rnd(0.4, 3.0),
      h0: Math.random(),
      rise: rnd(0.08, 0.16),
      a0: rnd(0, TAU),
      speed: rnd(1.4, 2.6),
      size: rnd(16, 34) * unit,
      off: rnd(0.6, 1.1),
    }));
    const dust = Array.from({ length: 70 }, () => ({
      born: rnd(0.2, 3.2),
      h0: Math.random(),
      rise: rnd(0.1, 0.28),
      a0: rnd(0, TAU),
      speed: rnd(2.2, 4.6),
      size: rnd(0.8, 2.2) * unit,
      off: rnd(0.7, 1.15),
    }));
    // Feathers of several kinds and colours.
    const tones = ["255,255,255", "255,244,200", "255,222,232", "200,230,255"];
    const feathers = Array.from({ length: 20 }, () => ({
      born: rnd(0.5, 3.0),
      h0: Math.random(),
      rise: rnd(0.07, 0.14),
      a0: rnd(0, TAU),
      speed: rnd(1.6, 3.0),
      off: rnd(0.6, 1.05),
      big: Math.random() < 0.3,
      len: rnd(9, 15) * unit,
      tone: tones[Math.floor(rnd(0, tones.length))],
      tumble: rnd(2, 6),
      phase: rnd(0, 6),
      drift: rnd(-1, 1),
      fall: rnd(0.7, 1.1),
    }));

    /** A point on the spiral: x, y, and the depth (positive is in front). */
    const spiral = (hf: number, a: number, off: number, push: number): [number, number, number] => {
      const r = Math.min(radiusAt(hf) * off * (1 + push), topA);
      return [cx + Math.cos(a) * r, ground.y - hf * H + Math.sin(a) * r * 0.24, Math.sin(a)];
    };

    function feather(c: CanvasRenderingContext2D, len: number, big: boolean, tone: string) {
      c.fillStyle = `rgb(${tone})`;
      c.beginPath();
      c.moveTo(0, -len);
      c.quadraticCurveTo(len * (big ? 0.6 : 0.5), -len * 0.1, 0, len * 0.9);
      c.quadraticCurveTo(-len * (big ? 0.6 : 0.5), -len * 0.1, 0, -len);
      c.fill();
      c.strokeStyle = "rgba(130,180,230,0.9)";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(0, -len);
      c.lineTo(0, len * 1.2);
      if (big) {
        // barbs: fine lines slanting from the shaft
        for (let i = -3; i <= 3; i++) {
          const y = (i / 3) * len * 0.6;
          const reach = len * 0.42 * (1 - Math.abs(i) / 5);
          c.moveTo(0, y);
          c.lineTo(reach, y - len * 0.22);
          c.moveTo(0, y);
          c.lineTo(-reach, y - len * 0.22);
        }
      }
      c.stroke();
    }

    let hit = false;

    return (c, t) => {
      const fade = 1 - clamp((t - 5.4) / 0.6);
      const release = clamp((t - BLAST) / 1.1); // the tornado bursts apart
      const env = ease((t - 0.3) / 1.8) * (1 - release) * fade;
      const reduce = release;

      // The Pokémon is lifted and swayed in the wind, and sinks back after the blast.
      if (sprite) {
        const up = ease((t - 1.5) / 2.1) * (1 - ease((t - BLAST - 0.1) / 1.8));
        const sway = Math.sin(t * 3.1) * 3 * unit * up + Math.sin(t * 7.3) * 1.2 * up;
        const squash = t > BLAST && t < BLAST + 0.4 ? 1 - 0.05 * Math.sin(((t - BLAST) / 0.4) * Math.PI) : 1;
        sprite.style.translate = up > 0.01 ? `${sway}px ${-LIFT * up}px` : "";
        sprite.style.scale = squash !== 1 ? String(squash) : "";
      }

      // Ground: rings of wind and a bank of mist that spreads over the disc.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      const mist = clamp(t / 0.9) * (1 - release * 0.6) * fade;
      const mg = c.createRadialGradient(0, 0, 0, 0, 0, footA * 1.1);
      mg.addColorStop(0, `rgba(190,230,255,${0.22 * mist})`);
      mg.addColorStop(1, "rgba(120,190,255,0)");
      c.save();
      c.scale(1, FLAT * 1.4);
      c.fillStyle = mg;
      c.beginPath();
      c.arc(0, 0, footA * 1.1, 0, TAU);
      c.fill();
      c.restore();
      for (let i = 0; i < 3; i++) {
        const k = clamp((t - 0.25 - i * 0.5) / 1.1);
        if (k <= 0 || k >= 1) continue;
        c.strokeStyle = `rgba(205,240,255,${0.55 * (1 - k)})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(0, 0, footA * (0.25 + 0.9 * k), footA * (0.25 + 0.9 * k) * FLAT, 0, 0, TAU);
        c.stroke();
      }
      c.restore();

      // The tornado, in two passes: what is behind the Pokémon, then what is in front.
      const pass = (front: boolean) => {
        // clouds
        for (const m of clouds) {
          const age = t - m.born;
          if (age < 0) continue;
          const hf = (m.h0 + age * m.rise * (1 + reduce * 1.5)) % 1;
          const a = m.a0 + spin * m.speed * (t - m.born);
          const [x, y, d] = spiral(hf, a, m.off, reduce * 0.7);
          if (d > 0 !== front) continue;
          const al = Math.sin(hf * Math.PI) ** 0.8 * env * (front ? 0.3 : 0.18);
          if (al <= 0.01) continue;
          const r = m.size * (0.7 + 0.6 * hf);
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(235,246,255,${al})`);
          g.addColorStop(0.6, `rgba(170,208,240,${al * 0.5})`);
          g.addColorStop(1, "rgba(150,195,235,0)");
          c.fillStyle = g;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
        }
        // ribbons of air: curved streaks that wind up the funnel
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        for (const rb of ribbons) {
          const age = t - rb.born;
          if (age < 0) continue;
          const hf = (rb.h0 + age * rb.rise * (1 + reduce * 1.5)) % 1;
          const edge = Math.sin(hf * Math.PI) ** 0.7 * env;
          if (edge <= 0.01) continue;
          const head = rb.a0 + spin * rb.speed * age;
          const N = 14;
          let px = 0;
          let py = 0;
          for (let i = 0; i <= N; i++) {
            const u = i / N; // 0 at the head, 1 at the tail
            const a = head - spin * rb.span * u;
            const [x, y, d] = spiral(Math.max(0, hf - u * 0.06), a, rb.off, reduce * 0.7);
            if (i > 0 && d > 0 === front) {
              const al = (1 - u) ** 1.3 * edge * (front ? 0.85 : 0.4);
              c.strokeStyle = `rgba(${front ? "235,250,255" : "160,205,245"},${al})`;
              c.lineWidth = rb.width * (1 - u * 0.7) * (front ? 1 : 0.8);
              c.beginPath();
              c.moveTo(px, py);
              c.lineTo(x, y);
              c.stroke();
            }
            px = x;
            py = y;
          }
        }
        c.restore();
        // dust: specks of light
        c.save();
        c.globalCompositeOperation = "lighter";
        for (const d0 of dust) {
          const age = t - d0.born;
          if (age < 0) continue;
          const hf = (d0.h0 + age * d0.rise * (1 + reduce * 2)) % 1;
          const a = d0.a0 + spin * d0.speed * age;
          const [x, y, d] = spiral(hf, a, d0.off, reduce);
          if (d > 0 !== front) continue;
          const al = Math.sin(hf * Math.PI) * env * (front ? 0.85 : 0.45);
          if (al <= 0.01) continue;
          c.fillStyle = `rgba(225,243,255,${al})`;
          c.beginPath();
          c.arc(x, y, d0.size, 0, TAU);
          c.fill();
        }
        c.restore();
        // feathers: carried up, and drifting down after the burst
        for (const f of feathers) {
          const age = t - f.born;
          if (age < 0) continue;
          const sink = release * release * ground.height * 0.9 * f.fall;
          const hf = Math.max(0, ((f.h0 + age * f.rise) % 1) - release * 0.25);
          const a = f.a0 + spin * f.speed * age * (1 - release * 0.6);
          const [x0, y0, d] = spiral(hf, a, f.off, release * 0.5);
          if (d > 0 !== front) continue;
          const x = x0 + release * f.drift * ground.halfWidth * 0.5 + Math.sin(age * f.tumble) * release * 10 * unit;
          const y = Math.min(y0 + sink, ground.y - 4);
          const alive = Math.sin(Math.min(age / 0.5, 1) * Math.PI * 0.5) * (1 - clamp((hf - 0.9) / 0.1) * (1 - release)) * (1 - clamp((t - BLAST - 1.4) / 1.4)) * fade;
          if (alive <= 0.01) continue;
          c.save();
          c.translate(x, y);
          c.rotate(a * spin * 0.5 + Math.sin(age * f.tumble + f.phase) * 0.9 + 0.5);
          c.scale(0.35 + 0.65 * Math.abs(Math.cos(age * f.tumble * 1.2 + f.phase)), 1);
          c.globalAlpha = alive * (front ? 1 : 0.6);
          feather(c, f.len, f.big, f.tone);
          c.restore();
        }
      };
      pass(false);
      pass(true);

      // The blast: gusts of air shoot out in all directions.
      const k = clamp((t - BLAST) / 0.9);
      if (t >= BLAST && !hit) {
        hit = true;
        stage?.animate(
          [0, -9, 8, -6, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          480,
        );
        beam?.animate(
          [1, 0.2, 0.9, 0.3, 1].map((opacity) => ({ opacity })),
          600,
        );
        navigator.vibrate?.([50, 25, 40]);
      }
      if (k > 0 && k < 1) {
        c.save();
        c.globalCompositeOperation = "lighter";
        const alpha = Math.sin(k * Math.PI) ** 0.6 * fade;
        // crescents shoot out from the middle in all directions, to the middle of the beam on both sides and to its four corners
        for (let j = 0; j < TARGETS.length; j++) {
          const kj = clamp((t - BLAST - (j % 2) * 0.1) / 1.1);
          if (kj <= 0 || kj >= 1) continue;
          const [tx, ty] = TARGETS[j];
          const travel = 1 - (1 - kj) ** 2.4;
          const aj = Math.sin(kj * Math.PI) ** 0.6 * fade;
          // a gust: a few thin curved lines of wind, one behind the other, with a faint soft band
          // of disturbed air at the front
          c.lineCap = "round";
          for (let i = 0; i < 7; i++) {
            const kk = Math.max(travel - i * 0.04, 0);
            const size = 0.4 + 0.6 * kk;
            const L = ground.height * (0.42 - i * 0.025) * size;
            const W = ground.height * 0.12 * size;
            c.save();
            c.translate(cx + tx * kk, cy + ty * kk);
            c.rotate(Math.atan2(ty, tx));
            const a = aj * (1 - i / 7) ** 1.4;
            if (i === 0) {
              c.strokeStyle = `rgba(190,228,255,${0.12 * a})`;
              c.lineWidth = 9 * unit;
              c.beginPath();
              c.moveTo(0, -L);
              c.quadraticCurveTo(W * 2, 0, 0, L);
              c.stroke();
            }
            c.strokeStyle = `rgba(235,248,255,${0.55 * a})`;
            c.lineWidth = i === 0 ? 1.3 : 0.9;
            c.beginPath();
            c.moveTo(0, -L);
            c.quadraticCurveTo(W * 2, 0, 0, L);
            c.stroke();
            c.restore();
          }
        }
        // and a bright burst in the middle
        const bg = c.createRadialGradient(cx, cy, 0, cx, cy, ground.height * 0.7);
        bg.addColorStop(0, `rgba(255,255,255,${0.3 * alpha})`);
        bg.addColorStop(1, "rgba(150,210,255,0)");
        c.fillStyle = bg;
        c.beginPath();
        c.arc(cx, cy, ground.height * 0.7, 0, TAU);
        c.fill();
        c.restore();
      }
      if (t >= BLAST && t < BLAST + 1.1) {
        const a = (t - BLAST) / 1.1;
        softFlash(c, w, h, "225,242,255", 0.22 * Math.sin(Math.min(a * 3, 1) * Math.PI * 0.5) * (1 - a) * fade, 0.2);
        // two shock waves over the ground
        c.save();
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 2; i++) {
          const kk = clamp((t - BLAST - i * 0.25) / 0.95);
          if (kk <= 0 || kk >= 1) continue;
          const rr = footA * (0.3 + 1.0 * ease(kk));
          c.strokeStyle = `rgba(215,240,255,${0.85 * (1 - kk)})`;
          c.lineWidth = 2.4 * (1 - kk) + 0.6;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rr, rr * FLAT, 0, 0, TAU);
          c.stroke();
        }
        c.restore();
      }
    };
  },
};

export default flying;
