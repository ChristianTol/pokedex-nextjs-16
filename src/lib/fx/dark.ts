import { withScene } from "./scenes";
import { getDusk, releaseDusk } from "./dusk";
import { ballBeat, softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Dark: a dark pulse. The light dims, black rings of smoke with a violet edge
 * spread from the Pokémon, and dark motes rise from the ground. Before the
 * first ring leaves, dark energy is drawn into the Pokémon and gathers in a
 * black orb; every pulse flashes violet, cracks of light run over the ground.
 */
const dark: FxEffect = {
  duration: 8.0,
  pace: 1.3,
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
    const BALL_AT = 1.5; // the puddle is there first; then the ball starts to form
    const START = 3.8; // when the ball bangs and the first ring leaves

    // Dark motes that rise from the ground and fade.
    const motes = Array.from({ length: 34 }, () => ({
      born: rnd(0.3, 6.5),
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
      born: rnd(0, 0.6),
      turn: rnd(0.4, 1.0) * (Math.random() < 0.5 ? -1 : 1),
      size: rnd(1.1, 2.4) * unit,
    }));
    // Small spheres of black and deep purple that are sucked into the orb as well.
    const orbs = Array.from({ length: 30 }, () => ({
      a: rnd(0, TAU),
      dist: ground.halfWidth * rnd(0.9, 1.7),
      born: rnd(0, 0.9),
      turn: rnd(0.5, 1.2) * (Math.random() < 0.5 ? -1 : 1),
      size: rnd(2.5, 6.5) * unit,
      purple: Math.random() < 0.45,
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
    const thumped = [false, false, false];

    return (c, t) => {
      // How much the light is dimmed: in quickly, out slowly.
      const dim = clamp(t / 0.45) * (1 - clamp((t - 7.0) / 1.0));

      // The Pokémon goes dark, with a violet rim of light.
      if (sprite) {
        // confident: it draws itself up and stands tall in the dark, and the bang makes it swell with power
        const pump = [0].reduce((s, d) => (t > START + d ? s + Math.exp(-(t - START - d) * 4) : s), 0);
        const hit = Math.min(pump, 1);
        // it draws itself up as the ball starts to rise, not yet while the puddle forms
        const up = clamp((t - BALL_AT) / 0.6) * (1 - clamp((t - 7.0) / 1.0));
        sprite.style.scale = up > 0.01 || hit > 0.01 ? String(1 + 0.03 * up + 0.09 * hit) : "";
        sprite.style.rotate = "";
        sprite.style.translate = up > 0.01 || hit > 0.01 ? `0px ${-4 * up - 3 * hit}px` : "";
        sprite.style.filter =
          dim > 0.02
            ? `brightness(${1 - 0.5 * dim}) drop-shadow(0 0 ${8 * dim}px rgba(165,70,255,${0.9 * dim}))`
            : "";
      }

      // The edges of the hologram darken: a vignette around the Pokémon.
      softFlash(c, w, h, "6,0,16", 0.7 * dim, 0.3);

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
      if (t >= BALL_AT && t < START + 0.25) {
        const formT = (t - BALL_AT) / (START - BALL_AT);
        const charge = ease(formT);
        const release = clamp((t - START) / 0.25);
        // the ball forms low over the foot and rises; it bangs in the middle of the Pokémon
        const ru = clamp((t - BALL_AT) / (START - 0.5 - BALL_AT));
        const rise = ru * ru * ru * (ru * (6 * ru - 15) + 10); // smootherstep: no push at the start
        const by = ground.y - ground.height * 0.12 + (cy - (ground.y - ground.height * 0.12)) * rise; // it drifts up slowly, soft at the start and at the end
        const r = ground.height * (0.06 + 0.31 * charge) * ballBeat(t, START, 1.95) * (1 + 0.5 * release) * (1 - release * 0.7);
        // the spheres: dark, a bit glossy, with a violet rim light, drawn into the orb
        for (const o of orbs) {
          const k = clamp((t - BALL_AT - o.born) / (START - BALL_AT - o.born));
          if (k <= 0 || k >= 1) continue;
          const e = k * k;
          const d = o.dist * (1 - e);
          const ang = o.a + o.turn * 2 * e;
          const x = cx + Math.cos(ang) * d;
          const y = by + Math.sin(ang) * d * 0.7;
          const rr = o.size * (1 - 0.45 * e);
          const al = Math.sin(Math.min(k * 1.15, 1) * Math.PI);
          c.save();
          c.globalAlpha = al;
          const sg = c.createRadialGradient(x - rr * 0.35, y - rr * 0.35, rr * 0.1, x, y, rr);
          if (o.purple) {
            sg.addColorStop(0, "rgb(150,70,225)");
            sg.addColorStop(0.55, "rgb(62,16,110)");
            sg.addColorStop(1, "rgb(14,2,30)");
          } else {
            sg.addColorStop(0, "rgb(70,40,110)");
            sg.addColorStop(0.5, "rgb(14,6,26)");
            sg.addColorStop(1, "rgb(2,0,6)");
          }
          c.fillStyle = sg;
          c.beginPath();
          c.arc(x, y, rr, 0, TAU);
          c.fill();
          c.strokeStyle = "rgba(200,120,255,0.55)";
          c.lineWidth = 0.9;
          c.stroke();
          c.restore();
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        for (const m of pulls) {
          const k = clamp((t - BALL_AT - m.born) / (START - BALL_AT - m.born));
          if (k <= 0 || k >= 1) continue;
          const e = k * k;
          const d = m.dist * (1 - e);
          const ang = m.a + m.turn * 2 * e;
          const x = cx + Math.cos(ang) * d;
          const y = by + Math.sin(ang) * d * 0.7;
          c.fillStyle = m.a % 3 < 1 ? `rgba(230,70,190,${0.4 * Math.sin(k * Math.PI)})` : m.a % 3 < 2 ? `rgba(150,70,235,${0.45 * Math.sin(k * Math.PI)})` : `rgba(80,120,255,${0.4 * Math.sin(k * Math.PI)})`;
          c.beginPath();
          c.arc(x, y, m.size * 2.6, 0, TAU);
          c.fill();
        }
        const corona = c.createRadialGradient(cx, by, r * 0.8, cx, by, r * 3.2);
        corona.addColorStop(0, `rgba(190,70,255,${0.7 * (1 - release)})`);
        corona.addColorStop(0.5, `rgba(210,50,170,${0.3 * (1 - release)})`);
        corona.addColorStop(1, "rgba(60,40,200,0)");
        c.fillStyle = corona;
        c.beginPath();
        c.arc(cx, by, r * 3.2, 0, TAU);
        c.fill();
        c.restore();
        // the black core, with ragged smoke spokes round it
        c.fillStyle = `rgba(3,0,9,${0.95 * (1 - release)})`;
        c.beginPath();
        for (let n = 0; n <= 40; n++) {
          const a = (n / 40) * TAU;
          const rag = 1 + 0.07 * Math.sin(a * 5 + t * 9) + 0.04 * Math.sin(a * 11 - t * 14);
          const px = cx + Math.cos(a) * r * rag;
          const py = by + Math.sin(a) * r * rag;
          if (n) c.lineTo(px, py);
          else c.moveTo(px, py);
        }
        c.closePath();
        c.fill();
        // shading, so the black ball looks round: a glossy highlight and a magenta rim light
        c.save();
        c.clip();
        c.globalCompositeOperation = "lighter";
        const rimLight = c.createRadialGradient(cx, by, r * 0.5, cx, by, r * 1.08);
        rimLight.addColorStop(0, "rgba(255,60,170,0)");
        rimLight.addColorStop(1, `rgba(255,70,175,${0.55 * (1 - release)})`);
        c.fillStyle = rimLight;
        c.fillRect(cx - r * 1.2, by - r * 1.2, r * 2.4, r * 2.4);
        const gloss = c.createRadialGradient(cx - r * 0.38, by - r * 0.42, 0, cx - r * 0.38, by - r * 0.42, r * 0.55);
        gloss.addColorStop(0, `rgba(215,170,255,${0.5 * (1 - release)})`);
        gloss.addColorStop(1, "rgba(120,60,200,0)");
        c.fillStyle = gloss;
        c.fillRect(cx - r * 1.2, by - r * 1.2, r * 2.4, r * 2.4);
        c.restore();
        c.save();
        c.globalCompositeOperation = "lighter";
        c.strokeStyle = `rgba(215,150,255,${0.8 * (1 - release)})`;
        c.lineWidth = 1.6;
        c.stroke();
        c.restore();
      }

      // The bang: a flash, a ring of shock and dark spheres thrown out from the middle.
      if (t >= START && t < START + 0.7) {
        const a = t - START;
        const k = clamp(a / 0.7);
        c.save();
        c.globalCompositeOperation = "lighter";
        const bf = c.createRadialGradient(cx, cy, 0, cx, cy, ground.halfWidth * (0.35 + 0.9 * ease(a / 0.35)));
        bf.addColorStop(0, `rgba(255,235,255,${0.9 * (1 - k) ** 2})`);
        bf.addColorStop(0.35, `rgba(215,90,235,${0.5 * (1 - k) ** 2})`);
        bf.addColorStop(1, "rgba(70,50,220,0)");
        c.fillStyle = bf;
        c.beginPath();
        c.arc(cx, cy, ground.halfWidth * 1.3, 0, TAU);
        c.fill();
        c.restore();
        for (const o of orbs) {
          const sp = 170 + (o.size * 40);
          const x = cx + Math.cos(o.a) * sp * ease(a / 0.5) * unit * 0.6;
          const y = cy + Math.sin(o.a) * sp * ease(a / 0.5) * unit * 0.45 + 60 * unit * a * a;
          const rr = o.size * (1 - 0.7 * k);
          c.fillStyle = o.purple ? `rgba(95,35,160,${1 - k})` : `rgba(8,2,18,${1 - k})`;
          c.beginPath();
          c.arc(x, y, rr, 0, TAU);
          c.fill();
          c.strokeStyle = `rgba(210,130,255,${0.6 * (1 - k)})`;
          c.lineWidth = 0.9;
          c.stroke();
        }
      }

      // Each pulse leaves with a violet flash and a ring of light that is
      // gone quickly: round round the Pokémon, flat on the ground.
      for (let i = 0; i < 3; i++) {
        const k = clamp((t - START - i * 0.65) / 0.55);
        if (k <= 0 || k >= 1) continue;
        c.save();
        c.globalCompositeOperation = "lighter";
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, ground.halfWidth * (0.4 + 0.5 * k));
        g.addColorStop(0, `rgba(200,130,255,${0.55 * (1 - k)})`);
        g.addColorStop(0.55, `rgba(235,60,175,${0.28 * (1 - k)})`);
        g.addColorStop(1, "rgba(60,60,220,0)");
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
        clamp((t - START) / 2.7),
        clamp((t - START - 0.65) / 2.7),
        clamp((t - START - 1.3) / 2.7),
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

      // every dark pulse shakes the stage
      for (let i = 0; i < 3; i++) {
        if (thumped[i] || t < START + i * 0.65) continue;
        thumped[i] = true;
        const amp = [15, 6, 5][i]; // the explosion hits hard, the waves after it only a little
        stage?.animate(
          [0, -amp, amp, -amp * 0.75, amp * 0.55, -amp * 0.35, amp * 0.2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          620,
        );
        navigator.vibrate?.(i === 0 ? [70, 30, 80] : 25);
      }
    };
  },
};

export default withScene(dark, "dark");
