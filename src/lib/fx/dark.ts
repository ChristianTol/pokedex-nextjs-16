import { getDusk, releaseDusk } from "./dusk";
import type { FxEffect } from "./types";

/**
 * Dark: a dark pulse. The light dims, black rings of smoke with a violet edge
 * spread from the Pokémon, and dark motes rise from the ground. Before the
 * first ring leaves, dark energy is drawn into the Pokémon and gathers in a
 * black orb; every pulse flashes violet, cracks of light run over the ground
 * and strands of black smoke curl up from the pool.
 */
const dark: FxEffect = {
  duration: 3.8,
  dispose: releaseDusk,
  create(w, h, { stage, sprite, ground: given }) {
    // Phones draw the smoke smaller and scale it up: less memory, less heat.
    const quality = window.matchMedia("(pointer: coarse)").matches ? 0.8 : 1;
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
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.15;
    const START = 0.45; // when the first ring leaves

    // Dark motes that rise from the ground and fade.
    const motes = Array.from({ length: 34 }, () => ({
      born: rnd(0.3, 2.6),
      x: ground.x + rnd(-1, 1) * ground.halfWidth * 0.9,
      rise: rnd(0.6, 1.8) * ground.height,
      size: rnd(1.5, 4),
      sway: rnd(0, 6),
    }));
    const TAU = Math.PI * 2;
    const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
    const unit = Math.max(ground.height / 110, 0.7);
    // Dark energy that is drawn in from outside, curving towards the orb.
    const pulls = Array.from({ length: 46 }, () => ({
      a: rnd(0, TAU),
      dist: ground.halfWidth * rnd(1.1, 1.9),
      born: rnd(0, 0.3),
      turn: rnd(0.4, 1.0) * (Math.random() < 0.5 ? -1 : 1),
      size: rnd(1.1, 2.4) * unit,
    }));
    // Cracks of violet light in the ground, from the middle outwards.
    type Pt = [number, number];
    const cracks = Array.from({ length: 11 }, (_, i) => {
      const pts: Pt[] = [[0, 0]];
      let ang = (i / 11) * TAU + rnd(-0.2, 0.2);
      let d = 0;
      const len = ground.halfWidth * rnd(0.6, 1.05);
      while (d < len) {
        const step = rnd(0.06, 0.12) * ground.halfWidth;
        d += step;
        ang += rnd(-0.55, 0.55);
        const [lx, ly] = pts[pts.length - 1];
        pts.push([lx + Math.cos(ang) * step, ly + Math.sin(ang) * step]);
      }
      return pts;
    });
    // Strands of black smoke that curl up from the pool.
    const strands = Array.from({ length: 16 }, () => ({
      a: rnd(0, TAU),
      rr: rnd(0.4, 0.98),
      born: rnd(0.3, 2.6),
      life: rnd(1.2, 1.9),
      height: rnd(0.5, 1.2) * ground.height,
      width: rnd(4, 8) * unit,
      sway: rnd(0, 6),
    }));
    let shaken = false;

    return (c, t) => {
      // How much the light is dimmed: in quickly, out slowly.
      const dim = clamp(t / 0.45) * (1 - clamp((t - 2.7) / 1.0));

      // The Pokémon goes dark, with a violet rim of light.
      if (sprite) {
        sprite.style.filter =
          dim > 0.02
            ? `brightness(${1 - 0.5 * dim}) drop-shadow(0 0 ${8 * dim}px rgba(165,70,255,${0.9 * dim}))`
            : "";
      }

      // The edges of the hologram darken: a vignette around the Pokémon.
      const vignette = c.createRadialGradient(cx, cy, ground.height * 0.9, cx, cy, Math.max(w, h) * 0.75);
      vignette.addColorStop(0, "rgba(6,0,16,0)");
      vignette.addColorStop(1, `rgba(6,0,16,${0.7 * dim})`);
      c.fillStyle = vignette;
      c.fillRect(0, 0, w, h);

      // A black pool on the ground with a violet rim.
      const pool = clamp((t - 0.1) / 0.8) * dim;
      if (pool > 0.01) {
        const rx = ground.halfWidth * (0.5 + 0.65 * clamp((t - 0.1) / 1.2));
        const ry = rx * FLAT;
        const g = c.createRadialGradient(ground.x, ground.y, 0, ground.x, ground.y, rx);
        c.save();
        c.translate(0, 0);
        g.addColorStop(0, `rgba(0,0,0,${0.85 * pool})`);
        g.addColorStop(0.8, `rgba(8,0,20,${0.7 * pool})`);
        g.addColorStop(1, "rgba(8,0,20,0)");
        c.fillStyle = g;
        const outline = (k: number) => {
          c.beginPath();
          for (let n = 0; n <= 56; n++) {
            const a = (n / 56) * TAU;
            const rag = 1 + 0.07 * Math.sin(a * 5 + t * 1.4) + 0.045 * Math.sin(a * 9 - t * 2.2) + 0.03 * Math.sin(a * 13 + t * 3);
            const px = ground.x + Math.cos(a) * rx * rag * k;
            const py = ground.y + Math.sin(a) * ry * rag * k;
            if (n) c.lineTo(px, py);
            else c.moveTo(px, py);
          }
          c.closePath();
        };
        outline(1);
        c.fill();
        c.strokeStyle = `rgba(170,80,255,${0.7 * pool})`;
        c.lineWidth = 1.5;
        outline(0.97);
        c.stroke();
        c.restore();
        // cracks of violet light that spread over the ground
        const spread = ease((t - 0.15) / 0.9);
        if (spread > 0) {
          c.save();
          c.globalCompositeOperation = "lighter";
          c.lineJoin = "round";
          c.lineCap = "round";
          for (const [width, color, al] of [
            [4, "140,50,255", 0.25],
            [1.1, "225,175,255", 0.9],
          ] as const) {
            c.strokeStyle = `rgba(${color},${al * pool})`;
            c.lineWidth = width;
            for (const crack of cracks) {
              const upto = spread * (crack.length - 1);
              c.beginPath();
              for (let n = 0; n <= Math.floor(upto); n++) {
                const [lx, ly] = crack[n];
                if (n) c.lineTo(ground.x + lx * 0.97, ground.y + ly * 0.15);
                else c.moveTo(ground.x + lx * 0.97, ground.y + ly * 0.15);
              }
              c.stroke();
            }
          }
          c.restore();
        }
      }

      // Before the first ring leaves: dark energy is drawn in and gathers in an
      // orb of black with a violet corona, which ripples with smoke.
      if (t < START + 0.25) {
        const charge = ease(t / START);
        const release = clamp((t - START) / 0.25);
        const r = ground.height * (0.06 + 0.24 * charge) * (1 + 0.5 * release) * (1 - release * 0.7);
        c.save();
        c.globalCompositeOperation = "lighter";
        for (const m of pulls) {
          const k = clamp((t - m.born) / (START - m.born));
          if (k <= 0 || k >= 1) continue;
          const e = k * k;
          const d = m.dist * (1 - e);
          const ang = m.a + m.turn * 2 * e;
          const x = cx + Math.cos(ang) * d;
          const y = cy + Math.sin(ang) * d * 0.7;
          c.fillStyle = `rgba(150,70,235,${0.45 * Math.sin(k * Math.PI)})`;
          c.beginPath();
          c.arc(x, y, m.size * 2.6, 0, TAU);
          c.fill();
        }
        const corona = c.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 3.2);
        corona.addColorStop(0, `rgba(170,80,255,${0.7 * (1 - release)})`);
        corona.addColorStop(1, "rgba(90,20,190,0)");
        c.fillStyle = corona;
        c.beginPath();
        c.arc(cx, cy, r * 3.2, 0, TAU);
        c.fill();
        c.restore();
        // the black core, with ragged smoke spokes round it
        c.fillStyle = `rgba(3,0,9,${0.95 * (1 - release)})`;
        c.beginPath();
        for (let n = 0; n <= 40; n++) {
          const a = (n / 40) * TAU;
          const rag = 1 + 0.07 * Math.sin(a * 5 + t * 9) + 0.04 * Math.sin(a * 11 - t * 14);
          const px = cx + Math.cos(a) * r * rag;
          const py = cy + Math.sin(a) * r * rag;
          if (n) c.lineTo(px, py);
          else c.moveTo(px, py);
        }
        c.closePath();
        c.fill();
        c.save();
        c.globalCompositeOperation = "lighter";
        c.strokeStyle = `rgba(215,150,255,${0.8 * (1 - release)})`;
        c.lineWidth = 1.6;
        c.stroke();
        c.restore();
      }

      // Each pulse leaves with a violet flash and a ring of light that is
      // gone quickly: round round the Pokémon, flat on the ground.
      for (let i = 0; i < 3; i++) {
        const k = clamp((t - START - i * 0.4) / 0.45);
        if (k <= 0 || k >= 1) continue;
        c.save();
        c.globalCompositeOperation = "lighter";
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, ground.halfWidth * (0.4 + 0.5 * k));
        g.addColorStop(0, `rgba(200,130,255,${0.55 * (1 - k)})`);
        g.addColorStop(1, "rgba(100,30,200,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx, cy, ground.halfWidth * (0.4 + 0.5 * k), 0, TAU);
        c.fill();
        c.strokeStyle = `rgba(225,175,255,${0.8 * (1 - k)})`;
        c.lineWidth = 2.2 * (1 - k) + 0.6;
        c.beginPath();
        c.ellipse(ground.x, ground.y, ground.halfWidth * (0.3 + 0.95 * ease(k)), ground.halfWidth * (0.3 + 0.95 * ease(k)) * FLAT, 0, 0, TAU);
        c.stroke();
        c.restore();
      }

      // The three pulses of smoke.
      const p: [number, number, number] = [
        clamp((t - START) / 1.2),
        clamp((t - START - 0.4) / 1.2),
        clamp((t - START - 0.8) / 1.2),
      ];
      if (p[0] > 0) {
        const img = getDusk()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          p,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          center: [cx * quality, cy * quality],
          radius: ground.halfWidth * 1.15 * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      // Motes of darkness drifting up, with a violet shimmer.
      for (const m of motes) {
        const age = (t - m.born) / 1.6;
        if (age < 0 || age > 1) continue;
        const x = m.x + Math.sin(age * 6 + m.sway) * 6;
        const y = ground.y - age * m.rise;
        const a = Math.sin(age * Math.PI);
        c.fillStyle = `rgba(150,70,235,${0.35 * a})`;
        c.beginPath();
        c.arc(x, y, m.size * 2.4, 0, 7);
        c.fill();
        c.fillStyle = `rgba(10,0,24,${0.9 * a})`;
        c.beginPath();
        c.arc(x, y, m.size, 0, 7);
        c.fill();
      }

      // Strands of black smoke curl up from the pool, with a violet edge.
      c.save();
      c.lineCap = "round";
      for (const st of strands) {
        const age = (t - st.born) / st.life;
        if (age < 0 || age > 1) continue;
        const bx = ground.x + Math.cos(st.a) * ground.halfWidth * st.rr * 0.9;
        const by = ground.y + Math.sin(st.a) * ground.halfWidth * st.rr * FLAT;
        for (const [pass, wide] of [[0, 1.7], [1, 1]] as const) {
          let px = bx;
          let py = by;
          for (let n = 1; n <= 9; n++) {
            const q = n / 9;
            if (q > Math.min(1, age * 1.6)) break;
            const x = bx + Math.sin(q * 5 + st.sway + t * 1.5) * 9 * q;
            const y = by - q * st.height * ease(age * 1.4);
            const al = Math.sin(age * Math.PI) * (1 - q * 0.7);
            c.strokeStyle = pass === 0 ? `rgba(150,70,235,${0.4 * al})` : `rgba(6,0,14,${0.9 * al})`;
            c.lineWidth = st.width * wide * (1 - q * 0.8);
            c.beginPath();
            c.moveTo(px, py);
            c.lineTo(x, y);
            c.stroke();
            px = x;
            py = y;
          }
        }
      }
      c.restore();

      if (!shaken && t > START) {
        shaken = true;
        stage?.animate(
          [0, -3, 3, -2, 2, -1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          450,
        );
        navigator.vibrate?.([30, 40, 30]);
      }
    };
  },
};

export default dark;
