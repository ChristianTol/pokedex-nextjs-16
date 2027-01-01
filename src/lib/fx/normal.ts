import { withScene } from "./scenes";
import { sparkle, softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Normal: Giga Impact. Energy spirals into the Pokémon from all around while
 * rings gather over the ground, it glows and crackles, and then everything is
 * released in one burst: a flash, a star, smoke, flying rubble, a ring of dust
 * and glowing embers that rain down.
 */
const normal: FxEffect = {
  duration: 5.0,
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
    const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
    const TAU = Math.PI * 2;
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.1;
    const BURST = 2.3; // the charge-up takes a while; then everything is released
    const unit = Math.max(ground.height / 110, 0.7);

    // Energy that spirals in towards the middle.
    const motes = Array.from({ length: 84 }, () => ({
      ang: rnd(0, TAU),
      dist: ground.halfWidth * rnd(1.0, 1.9),
      turns: rnd(0.5, 1.3) * (Math.random() < 0.5 ? -1 : 1),
      born: rnd(0, 0.75),
      width: rnd(1, 2.4),
      warm: Math.random() < 0.5,
    }));
    const sparks = Array.from({ length: 40 }, () => ({ a: rnd(0, TAU), v: rnd(80, 250) * unit, len: rnd(5, 13) }));
    // Smoke that rolls out of the burst, in all directions.
    const smoke = Array.from({ length: 16 }, () => ({
      a: rnd(0, TAU),
      v: rnd(40, 120) * unit,
      size: rnd(12, 30) * unit,
      delay: rnd(0, 0.15),
    }));
    // Rubble: bits of ground that are thrown up.
    const rubble = Array.from({ length: 18 }, () => ({
      a: rnd(-0.95, 0.95) - Math.PI / 2,
      v: rnd(110, 300) * unit,
      size: rnd(2.5, 6.5) * unit,
      spin: rnd(-9, 9),
      x0: rnd(-0.6, 0.6) * ground.halfWidth,
      radii: Array.from({ length: 5 }, () => rnd(0.65, 1.15)),
    }));
    // Embers that float down afterwards.
    const embers = Array.from({ length: 34 }, () => ({
      x: cx + rnd(-1, 1) * ground.halfWidth * 0.9,
      y: cy + rnd(-1, 0.6) * ground.height,
      born: rnd(0.1, 0.9),
      drift: rnd(-20, 20),
      fall: rnd(40, 110) * unit,
      size: rnd(1.2, 2.8),
    }));
    const stars = Array.from({ length: 9 }, () => ({
      x: cx + rnd(-1, 1) * ground.halfWidth * 0.8,
      y: cy + rnd(-1, 1) * ground.height * 0.9,
      born: rnd(0.05, 0.6),
      size: rnd(9, 18) * unit,
    }));
    const billows = Array.from({ length: 12 }, () => ({
      a: rnd(0, TAU),
      off: rnd(0.05, 0.5),
      size: rnd(0.28, 0.5),
      delay: rnd(0, 0.12),
    }));
    const shocks = [false, false, false];

    return (c, t) => {
      const fade = 1 - clamp((t - 4.1) / 0.9);
      const charge = clamp(t / (BURST - 0.05));

      // The Pokémon glows warmer and warmer, and trembles.
      if (sprite) {
        if (t < BURST) {
          const pulse = 0.65 + 0.35 * Math.sin(t * 22);
          // the glow is there from the very start, and only gets stronger
          const glow = clamp(t / 0.25) * (0.5 + 0.5 * charge);
          sprite.style.filter = `drop-shadow(0 0 ${(6 + 12 * charge) * clamp(t / 0.25)}px rgba(255,205,120,${0.9 * glow * pulse})) brightness(${1 + 0.35 * glow * pulse})`;
          sprite.style.translate = `${Math.sin(t * 90) * 1.8 * charge}px 0`;
          // it braces and gathers its strength
          sprite.style.scale = `${1 + 0.04 * charge} ${1 - 0.05 * charge}`;
          sprite.style.rotate = "";
        } else {
          const a = clamp((t - BURST) / 0.8);
          sprite.style.filter = a < 1 ? `brightness(${1 + 0.9 * (1 - a)})` : "";
          // it rises up as everything is released
          const spring = Math.exp(-(t - BURST) * 5);
          sprite.style.translate = spring > 0.02 ? `0px ${-10 * spring}px` : "";
          sprite.style.scale = spring > 0.02 ? String(1 + 0.08 * spring) : "";
          sprite.style.rotate = "";
        }
      }

      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";

      if (t < BURST) {
        // Rings gather over the ground: they shrink towards the middle, one after the other.
        for (let i = 0; i < 4; i++) {
          const k = ((t * 0.9 + i / 4) % 1);
          const rr = ground.halfWidth * (1.35 - 1.15 * k * k);
          c.strokeStyle = `rgba(255,220,160,${0.6 * Math.sin(k * Math.PI) * charge})`;
          c.lineWidth = 1.8;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rr, rr * 0.14, 0, 0, TAU);
          c.stroke();
        }
        // The streaks of energy: each one curves in and speeds up.
        for (const m of motes) {
          const span = BURST - 0.05 - m.born;
          const k = clamp((t - m.born) / span);
          if (k <= 0) continue;
          const at = (kk: number) => {
            const e = kk * kk;
            const r = m.dist * (1 - e);
            const a = m.ang + m.turns * TAU * e;
            return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62] as const;
          };
          const [x, y] = at(k);
          const [px, py] = at(Math.max(k - 0.06, 0));
          const g = c.createLinearGradient(px, py, x, y);
          g.addColorStop(0, m.warm ? "rgba(255,190,110,0)" : "rgba(255,245,225,0)");
          g.addColorStop(1, m.warm ? `rgba(255,190,110,${0.9 * k})` : `rgba(255,245,225,${0.9 * k})`);
          c.strokeStyle = g;
          c.lineWidth = m.width;
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(x, y);
          c.stroke();
        }
        // The orb that gathers all of it, with little arcs of energy around it.
        const r = ground.height * (0.06 + 0.34 * charge * charge) * (1 + 0.07 * Math.sin(t * 28));
        const og = c.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
        og.addColorStop(0, "rgba(255,255,255,1)");
        og.addColorStop(0.3, "rgba(255,226,170,0.85)");
        og.addColorStop(1, "rgba(255,170,90,0)");
        c.fillStyle = og;
        c.beginPath();
        c.arc(cx, cy, r * 2.2, 0, TAU);
        c.fill();
        const jitter = Math.floor(t * 24);
        c.strokeStyle = `rgba(255,240,205,${0.85 * charge})`;
        c.lineWidth = 1.3;
        for (let i = 0; i < 6; i++) {
          const a0 = (i / 6) * TAU + jitter * 1.7;
          const len = r * (1.6 + 0.9 * ((jitter * 7 + i * 13) % 5) / 5);
          c.beginPath();
          c.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
          let a = a0;
          for (let s = 1; s <= 4; s++) {
            a += (((jitter + i * 3 + s * 5) % 7) / 7 - 0.5) * 1.1;
            c.lineTo(cx + Math.cos(a) * (r + (len * s) / 4), cy + Math.sin(a) * (r + (len * s) / 4));
          }
          c.stroke();
        }
      }
      c.restore();

      // The ground gets lighter while it charges.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, 0.15);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.2);
      gg.addColorStop(0, `rgba(255,215,150,${0.35 * charge * fade})`);
      gg.addColorStop(1, "rgba(255,170,90,0)");
      c.fillStyle = gg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.2, 0, TAU);
      c.fill();
      c.restore();

      if (t >= BURST) {
        const a = t - BURST;
        // the blast hits hard, and rumbles on in two aftershocks
        for (let i = 0; i < 3; i++) {
          if (shocks[i] || a < i * 0.28) continue;
          shocks[i] = true;
          const amp = [28, 17, 10][i];
          stage?.animate(
            [0, -amp, amp, -amp * 0.8, amp * 0.65, -amp * 0.5, amp * 0.35, -amp * 0.2, amp * 0.1, 0].map((x, k) => ({
              transform: `translate(${x}px, ${k % 2 ? x * 0.3 : -x * 0.3}px)`,
            })),
            i === 0 ? 1000 : 650,
          );
          navigator.vibrate?.(i === 0 ? [70, 30, 130, 30, 60] : 45);
        }

        // Smoke first, under the light: cream clouds that roll outwards and thin out.
        for (const s of smoke) {
          const k = clamp((a - s.delay) / 0.65);
          if (k <= 0 || k >= 1) continue;
          const e = ease(k);
          const x = cx + Math.cos(s.a) * s.v * e * 1.6;
          const y = cy + Math.sin(s.a) * s.v * e * 1.1;
          const r = s.size * (0.5 + e);
          const sg = c.createRadialGradient(x, y, 0, x, y, r);
          sg.addColorStop(0, `rgba(235,220,195,${0.5 * (1 - k)})`);
          sg.addColorStop(1, "rgba(200,180,150,0)");
          c.fillStyle = sg;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
        }
        // A ring of dust that rolls over the ground.
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * TAU;
          const k = clamp((a - 0.04) / 0.7);
          if (k <= 0 || k >= 1) continue;
          const rr = ground.halfWidth * (0.15 + 0.95 * ease(k));
          const x = ground.x + Math.cos(ang) * rr;
          const y = ground.y + Math.sin(ang) * rr * 0.14;
          const r = (10 + 12 * k) * unit;
          const dg = c.createRadialGradient(x, y, 0, x, y, r);
          dg.addColorStop(0, `rgba(215,195,160,${0.55 * (1 - k)})`);
          dg.addColorStop(1, "rgba(190,170,135,0)");
          c.fillStyle = dg;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
        }

        c.save();
        c.globalCompositeOperation = "lighter";
        if (a < 0.12) {
          softFlash(c, w, h, "255,245,225", 0.8 * (1 - a / 0.12));
        }
        const e = ease(a / 0.28);
        const al = (1 - clamp(a / 0.45)) * fade;
        // a soft fireball: overlapping billows of warm light that swell, then thin out
        for (const b of billows) {
          const k = clamp((a - b.delay) / 0.6);
          if (k <= 0 || k >= 1) continue;
          const ee = ease(k);
          const x = cx + Math.cos(b.a) * ground.halfWidth * b.off * ee;
          const y = cy + Math.sin(b.a) * ground.halfWidth * b.off * ee * 0.85;
          const r = ground.halfWidth * b.size * (0.4 + 0.6 * ee);
          const bg = c.createRadialGradient(x, y, 0, x, y, r);
          bg.addColorStop(0, `rgba(255,240,205,${0.75 * (1 - k) ** 1.3})`);
          bg.addColorStop(0.5, `rgba(255,175,90,${0.4 * (1 - k) ** 1.3})`);
          bg.addColorStop(1, "rgba(220,110,50,0)");
          c.fillStyle = bg;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
        }
        // a few long, soft rays
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * TAU + 0.3;
          const len = ground.halfWidth * (0.9 + 0.5 * Math.sin(i * 3.1)) * e;
          const rg = c.createLinearGradient(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len * 0.85);
          rg.addColorStop(0, `rgba(255,235,195,${0.4 * al})`);
          rg.addColorStop(1, "rgba(255,170,90,0)");
          c.strokeStyle = rg;
          c.lineWidth = i % 2 ? 2 : 4;
          c.beginPath();
          c.moveTo(cx, cy);
          c.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len * 0.85);
          c.stroke();
        }
        // rings: round, and flat over the ground
        for (let i = 0; i < 3; i++) {
          const k = clamp((a - i * 0.1) / 0.5);
          if (k <= 0 || k >= 1) continue;
          const rr = ground.halfWidth * (0.15 + 0.85 * ease(k));
          c.strokeStyle = `rgba(255,225,170,${0.85 * (1 - k)})`;
          c.lineWidth = 2.6 - i * 0.6;
          c.beginPath();
          c.arc(cx, cy, rr, 0, TAU);
          c.stroke();
          c.beginPath();
          c.ellipse(ground.x, ground.y, rr * 1.15, rr * 1.15 * 0.14, 0, 0, TAU);
          c.stroke();
        }
        // sparks and a few sparkles
        for (const s of sparks) {
          if (a > 0.9) break;
          const x = cx + Math.cos(s.a) * s.v * a;
          const y = cy + Math.sin(s.a) * s.v * a * 0.7 + 280 * a * a * 0.5;
          c.strokeStyle = `rgba(255,214,140,${1 - a / 0.9})`;
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - Math.cos(s.a) * s.len, y - Math.sin(s.a) * s.len * 0.7);
          c.stroke();
        }
        for (const st of stars) {
          const k = clamp((a - st.born) / 0.5);
          if (k > 0 && k < 1) sparkle(c, st.x, st.y, st.size * Math.sin(k * Math.PI), Math.sin(k * Math.PI) * fade, "255,240,205");
        }
        // embers that float down slowly
        for (const em of embers) {
          const k = (a - em.born) / 2.0;
          if (k < 0 || k > 1) continue;
          c.fillStyle = `rgba(255,${190 + Math.floor(40 * (1 - k))},120,${Math.sin(k * Math.PI) * 0.9 * fade})`;
          c.beginPath();
          c.arc(em.x + em.drift * k + Math.sin(k * 9 + em.x) * 4, em.y + em.fall * k, em.size, 0, TAU);
          c.fill();
        }
        c.restore();

        // Rubble thrown up from the ground: it flies, spins and falls back.
        for (const r of rubble) {
          const x = ground.x + r.x0 + Math.cos(r.a) * r.v * a;
          const y = ground.y + Math.sin(r.a) * r.v * a * 1.1 + 520 * unit * a * a * 0.5;
          if (y > ground.y + 6 || a > 1.3) continue;
          c.save();
          c.translate(x, y);
          c.rotate(r.spin * a);
          c.globalAlpha = (1 - clamp((a - 0.8) / 0.5)) * fade;
          c.fillStyle = "rgb(184,164,130)";
          c.beginPath();
          r.radii.forEach((rr, i) => {
            const ang = (i / r.radii.length) * TAU;
            const px = Math.cos(ang) * r.size * rr;
            const py = Math.sin(ang) * r.size * rr;
            if (i) c.lineTo(px, py);
            else c.moveTo(px, py);
          });
          c.closePath();
          c.fill();
          c.strokeStyle = "rgba(255,240,210,0.8)";
          c.lineWidth = 0.8;
          c.stroke();
          c.restore();
        }
      }
    };
  },
};

export default withScene(normal, "normal");
