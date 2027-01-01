import { softFlash, sparkle } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Flying: Aeroblast. A violent tornado of wind builds up inside the light beam
 * round the Pokémon, carrying ribbons of air, clouds, dust and feathers up in a
 * spiral while gales tear across the scene, the stage rumbles and the Pokémon
 * is thrown about. Blades of air slash through it, faster and faster. Then a
 * huge burst: a flash, shock waves over the ground, and the tornado explodes
 * so that the feathers are blown away.
 */
const flying: FxEffect = {
  duration: 6.8,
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
    const LIFT = ground.height * 0.5;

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
      [-topA * 0.45, topY + 6 - cy],
      [topA * 0.45, topY + 6 - cy],
      [-footA * 0.5, ground.y - 6 - cy],
      [footA * 0.5, ground.y - 6 - cy],
      // and a ring of gusts in between
      ...Array.from({ length: 8 }, (_, i): [number, number] => {
        const an = ((i + 0.5) / 8) * Math.PI * 2;
        return [Math.cos(an) * topA * 0.9, Math.sin(an) * ground.height * 1.5];
      }),
    ];

    // Ribbons of air that spiral up the funnel.
    const ribbons = Array.from({ length: 46 }, () => ({
      born: rnd(0.2, 2.8),
      h0: Math.random(),
      rise: rnd(0.12, 0.22),
      a0: rnd(0, TAU),
      speed: rnd(3.8, 6.0),
      span: rnd(0.9, 2.2),
      width: rnd(1.1, 2.8) * unit,
      off: rnd(0.8, 1.1),
    }));
    // Clouds and dust that are carried along.
    const clouds = Array.from({ length: 18 }, () => ({
      born: rnd(0.4, 3.0),
      h0: Math.random(),
      rise: rnd(0.08, 0.16),
      a0: rnd(0, TAU),
      speed: rnd(2.2, 3.8),
      size: rnd(16, 34) * unit,
      off: rnd(0.6, 1.1),
    }));
    const dust = Array.from({ length: 110 }, () => ({
      born: rnd(0.2, 3.2),
      h0: Math.random(),
      rise: rnd(0.1, 0.28),
      a0: rnd(0, TAU),
      speed: rnd(3.4, 6.6),
      size: rnd(0.8, 2.2) * unit,
      off: rnd(0.7, 1.15),
    }));
    // Feathers of several kinds and colours.
    const tones = ["255,255,255", "255,244,200", "255,222,232", "200,230,255"];
    const feathers = Array.from({ length: 26 }, () => ({
      born: rnd(0.5, 3.0),
      h0: Math.random(),
      rise: rnd(0.07, 0.14),
      a0: rnd(0, TAU),
      speed: rnd(2.4, 4.4),
      off: rnd(0.6, 1.05),
      big: Math.random() < 0.3,
      len: rnd(9, 15) * unit,
      tone: tones[Math.floor(rnd(0, tones.length))],
      tumble: rnd(2, 6),
      phase: rnd(0, 6),
      drift: rnd(-1, 1),
      fall: rnd(0.7, 1.1),
    }));

    // Gales that tear across the whole scene while the tornado builds up.
    const gales = Array.from({ length: 34 }, () => ({
      born: rnd(0.2, 3.7),
      y: rnd(0.04, 0.98) * ground.y,
      len: rnd(0.25, 0.65) * w,
      speed: rnd(1500, 2400),
      width: rnd(0.8, 2.2),
      wave: rnd(0, 6),
    }));
    // Blades of air that slash through the tornado, faster and faster.
    const slashes = [1.4, 1.85, 2.25, 2.6, 2.9, 3.15, 3.38, 3.58].map((at, i) => ({
      at,
      ang: (i % 2 ? 1 : -1) * rnd(0.3, 0.85) + (i % 3 === 0 ? Math.PI : 0),
      ox: rnd(-0.45, 0.45) * ground.halfWidth,
      oy: rnd(-0.4, 0.4) * ground.height,
      len: ground.height * rnd(0.9, 1.4),
    }));
    let rumbleAt = 1.0;
    let slashed = 0;

    /** A point on the spiral: x, y, and the depth (positive is in front). */
    const spiral = (hf: number, a: number, off: number, push: number): [number, number, number] => {
      const r = Math.min(radiusAt(hf) * off * (1 + push), w * 0.62);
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
      const fade = 1 - clamp((t - 6.1) / 0.7);
      const release = clamp((t - BLAST) / 0.55); // the tornado explodes apart
      const env = ease((t - 0.2) / 1.1) * (1 - release) * fade;
      const reduce = release;

      // The Pokémon rises on the wind it calls, and sinks back after the blast.
      if (sprite) {
        // lifted high, hangs there after the blast, then drops
        const drop = clamp((t - BLAST - 1.3) / 1.0);
        const up = ease((t - 1.5) / 2.1) * (1 - drop * drop);
        const bob = Math.sin(t * 2.2) * 3 * unit * up;
        const land = BLAST + 2.3; // it settles on the ground again
        // it swells with power at the blast
        const swell = t > BLAST && t < BLAST + 0.6 ? 0.06 * Math.sin(((t - BLAST) / 0.6) * Math.PI) : 0;
        // before the big lift it rises a little, as if it is pushing off
        const pre = ease((t - 0.3) / 0.9) * (1 - clamp((t - land) / 0.4));
        const lifted = -LIFT * up + bob - 3 * pre * (1 - up);
        sprite.style.translate = up > 0.01 || pre > 0.01 ? `0px ${lifted}px` : "";
        sprite.style.scale = swell > 0 || (t > land && t < land + 0.35) ? String(1 + swell) : "";
        sprite.style.rotate = "";
      }

      // The stage rumbles harder and harder, and every blade of air hits it.
      if (t > rumbleAt && t < BLAST) {
        const amp = 1.5 + 3.5 * clamp((t - 1.0) / 2.8);
        rumbleAt = t + 0.26;
        stage?.animate(
          [0, -amp, amp, -amp * 0.6, amp * 0.4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          240,
        );
      }
      if (slashed < slashes.length && t >= slashes[slashed].at) {
        stage?.animate(
          [0, -7, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          260,
        );
        navigator.vibrate?.(20);
        slashed++;
      }

      // Gales tear across the scene: long, thin streaks of wind in the direction of the spin.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      const galeK = clamp((t - 0.2) / 0.6) * (1 - release) * fade;
      for (const gl of gales) {
        const life = (w + gl.len) / gl.speed;
        const k = (t - gl.born) / life;
        if (k < 0 || k > 1 || galeK <= 0) continue;
        const head = spin > 0 ? -gl.len * 0.2 + k * (w + gl.len * 1.2) : w + gl.len * 0.2 - k * (w + gl.len * 1.2);
        const y = gl.y + Math.sin(k * 7 + gl.wave) * 6 * unit;
        const tail = head - spin * gl.len;
        const g = c.createLinearGradient(head, y, tail, y);
        g.addColorStop(0, `rgba(240,252,255,${0.7 * galeK * Math.sin(k * Math.PI) ** 0.5})`);
        g.addColorStop(1, "rgba(160,210,255,0)");
        c.strokeStyle = g;
        c.lineWidth = gl.width;
        c.beginPath();
        c.moveTo(head, y);
        c.quadraticCurveTo((head + tail) / 2, y - 5 * unit * Math.sin(gl.wave), tail, y + 2);
        c.stroke();
      }
      c.restore();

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
          const [x, y, d] = spiral(hf, a, m.off, reduce * 2.4);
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
            const [x, y, d] = spiral(Math.max(0, hf - u * 0.06), a, rb.off, reduce * 2.4);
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
          const [x, y, d] = spiral(hf, a, d0.off, reduce * 3);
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

      // Blades of air slash through the tornado: a thin bright crescent that races out, with a flash where it cuts.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (const s of slashes) {
        const k = (t - s.at) / 0.34;
        if (k < 0 || k > 1) continue;
        const grow = 1 - (1 - clamp(k * 2.5)) ** 3;
        const a = (1 - k) ** 1.1 * fade;
        const L = s.len * grow;
        const W = ground.height * 0.2 * (1 - k * 0.4);
        c.save();
        c.translate(cx + s.ox, cy + s.oy);
        c.rotate(s.ang);
        c.strokeStyle = `rgba(150,205,255,${0.35 * a})`;
        c.lineWidth = 9 * unit;
        c.beginPath();
        c.moveTo(-L, 0);
        c.quadraticCurveTo(0, -W * 2, L, 0);
        c.stroke();
        const sg = c.createLinearGradient(-L, 0, L, 0);
        sg.addColorStop(0, "rgba(255,255,255,0)");
        sg.addColorStop(0.5, `rgba(255,255,255,${a})`);
        sg.addColorStop(1, "rgba(220,240,255,0)");
        c.fillStyle = sg;
        c.beginPath();
        c.moveTo(-L, 0);
        c.quadraticCurveTo(0, -W * 2, L, 0);
        c.quadraticCurveTo(0, -W * 0.5, -L, 0);
        c.fill();
        c.restore();
        if (k < 0.45) sparkle(c, cx + s.ox, cy + s.oy - W * 0.5, ground.height * 0.3 * (1 - k * 2), 0.85 * (1 - k / 0.45) * fade, "225,245,255");
      }
      c.restore();

      // The blast: gusts of air shoot out in all directions.
      const k = clamp((t - BLAST) / 0.9);
      if (t >= BLAST && !hit) {
        hit = true;
        stage?.animate(
          [0, -30, 27, -22, 18, -13, 9, -5, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          950,
        );
        beam?.animate(
          [1, 0.2, 0.9, 0.3, 1].map((opacity) => ({ opacity })),
          600,
        );
        navigator.vibrate?.([100, 30, 80, 30, 60, 30, 40]);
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
          const travel = (1 - (1 - kj) ** 2.4) * 1.4;
          const aj = Math.sin(kj * Math.PI) ** 0.6 * fade;
          // a gust: a few thin curved lines of wind, one behind the other, with a faint soft band
          // of disturbed air at the front
          c.lineCap = "round";
          for (let i = 0; i < 7; i++) {
            const kk = Math.max(travel - i * 0.04, 0);
            const size = 0.4 + 0.6 * kk;
            const L = ground.height * (0.7 - i * 0.04) * size;
            const W = ground.height * 0.12 * size;
            c.save();
            c.translate(cx + tx * kk, cy + ty * kk);
            c.rotate(Math.atan2(ty, tx));
            const a = aj * (1 - i / 7) ** 1.4;
            if (i === 0) {
              c.strokeStyle = `rgba(190,228,255,${0.3 * a})`;
              c.lineWidth = 20 * unit;
              c.beginPath();
              c.moveTo(0, -L);
              c.quadraticCurveTo(W * 2, 0, 0, L);
              c.stroke();
            }
            c.strokeStyle = `rgba(245,252,255,${a})`;
            c.lineWidth = i === 0 ? 4 : 2.2;
            c.beginPath();
            c.moveTo(0, -L);
            c.quadraticCurveTo(W * 2, 0, 0, L);
            c.stroke();
            c.restore();
          }
        }
        // and a bright burst in the middle
        const bg = c.createRadialGradient(cx, cy, 0, cx, cy, ground.height * 0.7);
        bg.addColorStop(0, `rgba(255,255,255,${0.6 * alpha})`);
        bg.addColorStop(1, "rgba(150,210,255,0)");
        c.fillStyle = bg;
        c.beginPath();
        c.arc(cx, cy, ground.height * 0.7, 0, TAU);
        c.fill();
        c.restore();
      }
      // The mega blast: a white-hot core, a huge shock sphere, rays and a starburst.
      if (t >= BLAST && t < BLAST + 1.6) {
        const a = t - BLAST;
        c.save();
        c.globalCompositeOperation = "lighter";
        c.lineCap = "round";
        const core = (1 - clamp(a / 0.55)) ** 1.5 * fade;
        const cr = ground.height * (1.2 + 2.2 * ease(a / 0.5));
        const cg = c.createRadialGradient(cx, cy, 0, cx, cy, cr);
        cg.addColorStop(0, `rgba(255,255,255,${core})`);
        cg.addColorStop(0.35, `rgba(215,240,255,${0.7 * core})`);
        cg.addColorStop(1, "rgba(120,190,255,0)");
        c.fillStyle = cg;
        c.beginPath();
        c.arc(cx, cy, cr, 0, TAU);
        c.fill();
        // gales of wind sweep out from the middle in curved streaks, tapering to a point at the tail
        const GALES = 34;
        for (let i = 0; i < GALES; i++) {
          const k = clamp((a - (i % 6) * 0.035) / 1.0);
          if (k <= 0 || k >= 1) continue;
          const ang = (i / GALES) * TAU + Math.sin(i * 12.9) * 0.1;
          const head = ground.height * (0.45 + 3.8 * ease(k));
          const tailLen = ground.height * (0.7 + 0.5 * ((i * 7) % 5) / 5);
          const N = 12;
          let px = 0;
          let py = 0;
          for (let j = 0; j <= N; j++) {
            const rad = Math.max(head - tailLen * (1 - j / N), 0);
            const an = ang + spin * 0.55 * (rad / ground.height) * 0.3;
            const x = cx + Math.cos(an) * rad;
            const y = cy + Math.sin(an) * rad * 0.85;
            if (j > 0) {
              const u = j / N; // 0 at the tail, 1 at the head
              c.strokeStyle = `rgba(235,248,255,${0.8 * u ** 1.4 * (1 - k) ** 0.7 * fade})`;
              c.lineWidth = (0.5 + 2.8 * u) * (i % 3 === 0 ? 1.4 : 1);
              c.beginPath();
              c.moveTo(px, py);
              c.lineTo(x, y);
              c.stroke();
            }
            px = x;
            py = y;
          }
        }
        for (let i = 0; i < 3; i++) {
          const kk = clamp((a - i * 0.13) / 1.0);
          if (kk <= 0 || kk >= 1) continue;
          const rr = ground.height * (0.3 + 3.4 * ease(kk));
          c.strokeStyle = `rgba(150,205,255,${0.28 * (1 - kk) * fade})`;
          c.lineWidth = 34 * (1 - kk) + 4;
          c.beginPath();
          c.arc(cx, cy, rr, 0, TAU);
          c.stroke();
          c.strokeStyle = `rgba(240,250,255,${0.95 * (1 - kk) ** 1.2 * fade})`;
          c.lineWidth = 9 * (1 - kk) + 1.5;
          c.beginPath();
          c.arc(cx, cy, rr, 0, TAU);
          c.stroke();
        }
        c.restore();
      }
      if (t >= BLAST && t < BLAST + 1.1) {
        const a = (t - BLAST) / 1.1;
        softFlash(c, w, h, "235,248,255", 0.95 * Math.sin(Math.min(a * 5, 1) * Math.PI * 0.5) * (1 - a) ** 1.5 * fade);
        softFlash(c, w, h, "170,215,255", 0.4 * (1 - a) * fade, 0.2);
        // two shock waves over the ground
        c.save();
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 3; i++) {
          const kk = clamp((t - BLAST - i * 0.2) / 0.95);
          if (kk <= 0 || kk >= 1) continue;
          const rr = footA * (0.3 + 1.6 * ease(kk));
          c.strokeStyle = `rgba(225,245,255,${0.95 * (1 - kk)})`;
          c.lineWidth = 6 * (1 - kk) + 1;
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
