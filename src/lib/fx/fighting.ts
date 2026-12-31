import { speedLines, starburst, softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Fighting: Close Combat. Glowing fists hammer the Pokémon from all sides, one
 * blow after another, each with a flash of impact, and the last blow is a
 * giant fist that comes down from above and cracks the ground.
 */
const fighting: FxEffect = {
  duration: 4.6,
  pace: 1.35,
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
    const FINAL = 3.0;
    const unit = Math.max(ground.height / 110, 0.7);
    // The blows throw the Pokémon up; it hangs in the air, and the last blow slams it back down.
    const LIFT = ground.height * 0.35;
    const liftAt = (tt: number) => {
      const slam = clamp((tt - (FINAL - 0.28)) / 0.28);
      const up = clamp((tt - 0.8) / 1.7); // it starts to rise only after the first blows, slowly
      return LIFT * up * up * (3 - 2 * up) * (1 - slam * slam);
    };

    // The blows come quicker and quicker, from the left and the right, with
    // some from a slant. `dir` is the way the fist travels.
    const blows = Array.from({ length: 14 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return {
        at: 0.3 + 1.75 * (1 - (1 - i / 14) ** 1.6),
        x: cx + rnd(-0.6, 0.6) * ground.halfWidth,
        y: cy + rnd(-0.85, 0.75) * ground.height - liftAt(0.3 + 1.75 * (1 - (1 - i / 14) ** 1.6)),
        dir: side > 0 ? Math.PI + rnd(-0.45, 0.45) : rnd(-0.45, 0.45),
        size: rnd(26, 34) * unit,
        rot: rnd(0, TAU),
      };
    });
    // Cracks in the ground from the last blow.
    type Pt = [number, number];
    const cracks = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU + rnd(-0.25, 0.25);
      const pts: Pt[] = [[0, 0]];
      let ang = a;
      let d = 0;
      const len = ground.halfWidth * rnd(0.6, 1.15);
      while (d < len) {
        const step = rnd(0.07, 0.13) * ground.halfWidth;
        d += step;
        ang += rnd(-0.5, 0.5);
        const [lx, ly] = pts[pts.length - 1];
        pts.push([lx + Math.cos(ang) * step, ly + Math.sin(ang) * step]);
      }
      return pts;
    });
    // A fiery aura: soft tongues of fire that rise along the Pokémon.
    const aura = Array.from({ length: 34 }, () => {
      const side = rnd(-1, 1);
      return {
        x: cx + side * ground.halfWidth * 0.55,
        base: ground.y - ground.height * rnd(0.05, 1.5),
        born: rnd(0, 3),
        life: rnd(0.6, 1.1),
        rise: rnd(0.5, 1.0) * ground.height,
        size: rnd(9, 16) * unit,
        sway: rnd(0, 6),
      };
    });
    let finalHit = false;

    /** A fist, seen from the side, pointing along +x, glowing with energy. */
    function fist(c: CanvasRenderingContext2D, x: number, y: number, s: number, ang: number, alpha: number) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.globalAlpha = alpha;
      // a glow around it
      c.globalCompositeOperation = "lighter";
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, s * 2.2);
      glow.addColorStop(0, "rgba(255,150,60,0.65)");
      glow.addColorStop(1, "rgba(255,60,20,0)");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, 0, s * 2.2, 0, TAU);
      c.fill();
      c.globalCompositeOperation = "source-over";
      const body = c.createLinearGradient(0, -s * 0.7, 0, s * 0.7);
      body.addColorStop(0, "rgb(255,196,120)");
      body.addColorStop(0.55, "rgb(238,110,50)");
      body.addColorStop(1, "rgb(150,40,25)");
      c.fillStyle = body;
      c.strokeStyle = "rgba(255,236,210,0.95)";
      c.lineWidth = Math.max(1, s * 0.07);
      c.lineJoin = "round";
      // the wrist and the back of the hand
      c.beginPath();
      c.roundRect(-s * 1.7, -s * 0.5, s * 1.1, s * 1.0, s * 0.18);
      c.fill();
      c.stroke();
      c.beginPath();
      c.roundRect(-s * 0.7, -s * 0.62, s * 1.35, s * 1.24, s * 0.3);
      c.fill();
      c.stroke();
      // four fingers, curled: knuckles at the front
      for (let i = 0; i < 4; i++) {
        const fy = -s * 0.46 + i * s * 0.307;
        c.beginPath();
        c.roundRect(s * 0.3, fy - s * 0.16, s * 0.55, s * 0.32, s * 0.15);
        c.fill();
        c.stroke();
      }
      // the thumb, folded over the fingers
      c.beginPath();
      c.roundRect(-s * 0.05, s * 0.28, s * 0.95, s * 0.3, s * 0.15);
      c.fill();
      c.stroke();
      // a highlight along the top
      c.strokeStyle = "rgba(255,255,255,0.7)";
      c.lineWidth = Math.max(1, s * 0.05);
      c.beginPath();
      c.moveTo(-s * 0.55, -s * 0.5);
      c.lineTo(s * 0.7, -s * 0.5);
      c.stroke();
      c.restore();
    }

    return (c, t) => {
      const fade = 1 - clamp((t - 3.9) / 0.7);
      const spirit = clamp(t / 0.4) * fade;

      // The Pokémon takes the blows: it jolts at every one.
      let jolt = 0;
      for (const b of blows) {
        const age = t - b.at;
        if (age >= 0 && age < 0.12) jolt = Math.max(jolt, 1 - age / 0.12);
      }
      if (sprite) {
        // up in the air (with a little drifting while it hangs), and a hop after the slam
        const hover = t < FINAL - 0.28 ? Math.sin(t * 5) * 3 * ease((t - 2.4) / 0.4) : 0;
        const hop = t > FINAL ? Math.abs(Math.sin((t - FINAL) * 11)) * ground.height * 0.1 * Math.exp(-(t - FINAL) * 6) : 0;
        const dy = -liftAt(t) - hover - hop + Math.cos(t * 170) * 2 * jolt;
        sprite.style.translate = jolt > 0 || dy !== 0 ? `${Math.sin(t * 200) * 4 * jolt}px ${dy}px` : "";
        const glow = clamp(t / 0.3) * fade;
        sprite.style.filter = glow > 0.02 ? `drop-shadow(0 0 ${5 + 6 * jolt}px rgba(255,90,40,${0.4 * glow + 0.3 * jolt * glow})) brightness(${1 + 0.5 * jolt})` : "";
      }

      c.save();
      c.globalCompositeOperation = "lighter";
      // Red-hot glow on the ground and around the Pokémon, pulsing with the blows.
      c.save();
      c.translate(ground.x, ground.y);
      c.scale(1, 0.15);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.2);
      gg.addColorStop(0, `rgba(255,80,40,${(0.16 + 0.15 * jolt) * spirit})`);
      gg.addColorStop(1, "rgba(220,40,20,0)");
      c.fillStyle = gg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.2, 0, TAU);
      c.fill();
      c.restore();
      // The aura: flames that lick up along both sides of the Pokémon.
      for (const f of aura) {
        const age = (t - f.born) / f.life;
        if (age < 0 || age > 1) continue;
        const e = Math.sin(age * Math.PI);
        const x = f.x + Math.sin(age * 8 + f.sway) * 6;
        const y = f.base - f.rise * age - liftAt(t); // the flames go up with the Pokémon
        const rx = f.size * (1 - 0.5 * age);
        const ry = rx * 2.1;
        c.save();
        c.translate(x, y);
        const fg = c.createRadialGradient(0, ry * 0.2, 0, 0, 0, ry);
        fg.addColorStop(0, `rgba(255,235,180,${0.55 * e * spirit})`);
        fg.addColorStop(0.4, `rgba(255,130,40,${0.4 * e * spirit})`);
        fg.addColorStop(1, "rgba(220,30,10,0)");
        c.scale(rx / ry, 1);
        c.fillStyle = fg;
        c.beginPath();
        c.arc(0, 0, ry, 0, TAU);
        c.fill();
        c.restore();
      }
      c.restore();

      // The blows: a fist flies in, hits, and the impact flashes.
      for (const b of blows) {
        const age = t - b.at;
        if (age < -0.12 || age > 0.36) continue;
        const dx = Math.cos(b.dir);
        const dy = Math.sin(b.dir) * 0.55;
        if (age < 0) {
          // coming in: motion lines behind the fist, then the fist
          const k = (age + 0.12) / 0.12;
          const e = k * k;
          const L = 150 * unit;
          const hx = b.x - dx * L * (1 - e);
          const hy = b.y - dy * L * (1 - e);
          c.save();
          c.globalCompositeOperation = "lighter";
          const g = c.createLinearGradient(hx, hy, hx - dx * L * 0.9, hy - dy * L * 0.9);
          g.addColorStop(0, `rgba(255,230,200,${0.9 * k})`);
          g.addColorStop(1, "rgba(255,90,40,0)");
          c.strokeStyle = g;
          c.lineWidth = b.size * 1.3;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(hx, hy);
          c.lineTo(hx - dx * L * 0.9, hy - dy * L * 0.9);
          c.stroke();
          c.restore();
          fist(c, hx, hy, b.size, Math.atan2(dy, dx), k);
        } else {
          const q = age / 0.36;
          // the fist stays at the point of impact for a moment, then fades
          if (q < 0.45) fist(c, b.x, b.y, b.size, Math.atan2(dy, dx), 1 - q / 0.45);
          c.save();
          starburst(c, b.x + dx * b.size * 0.6, b.y + dy * b.size * 0.6, b.size * (1.1 + q * 1.4), (1 - q) ** 1.4, "255,70,30", 9, 0.4, b.rot);
          speedLines(c, b.x + dx * b.size * 0.6, b.y + dy * b.size * 0.6, b.size * 0.5, b.size * (1.5 + q * 1.6), 9, 0.9 * (1 - q), "255,230,200", b.rot);
          c.strokeStyle = `rgba(255,220,180,${0.75 * (1 - q)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(b.x + dx * b.size * 0.6, b.y + dy * b.size * 0.6, b.size * (0.7 + 1.7 * q), b.size * (0.7 + 1.7 * q) * 0.9, 0, 0, TAU);
          c.stroke();
          c.restore();
        }
      }

      // The last blow: a giant fist comes down from above onto the middle.
      const fall = clamp((t - (FINAL - 0.28)) / 0.28);
      if (fall > 0 && t < FINAL + 0.18) {
        const S = 46 * unit;
        const y = cy - ground.height * 1.5 + (ground.y - ground.height * 0.55 - (cy - ground.height * 1.5)) * fall * fall;
        c.save();
        c.globalCompositeOperation = "lighter";
        const g = c.createLinearGradient(cx, y, cx, y - ground.height * 2.2);
        g.addColorStop(0, `rgba(255,220,180,${0.9 * fall})`);
        g.addColorStop(1, "rgba(255,80,30,0)");
        c.fillStyle = g;
        c.fillRect(cx - S * 0.9, y - ground.height * 2.2, S * 1.8, ground.height * 2.2);
        c.restore();
        fist(c, cx, y, S, Math.PI / 2, Math.min(fall * 2, 1) * (t < FINAL ? 1 : 1 - (t - FINAL) / 0.18));
      }
      if (t >= FINAL) {
        const a = t - FINAL;
        if (!finalHit) {
          finalHit = true;
          stage?.animate(
            [0, -28, 26, -22, 19, -15, 11, -8, 5, -3, 1, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? x * 0.35 : -x * 0.35}px)` })),
            1100,
          );
          navigator.vibrate?.([80, 30, 140, 30, 70]);
        }
        const ix = cx;
        const iy = ground.y - ground.height * 0.4;
        c.save();
        c.globalCompositeOperation = "lighter";
        if (a < 0.12) {
          softFlash(c, w, h, "255,225,205", 0.8 * (1 - a / 0.12));
        }
        const e = ease(a / 0.25);
        const al = (1 - clamp(a / 0.8)) * fade;
        starburst(c, ix, iy, ground.halfWidth * 0.85 * e, al, "255,60,30", 16, 0.38, a * 0.3);
        speedLines(c, ix, iy, ground.height * 0.35, Math.min(w, h) * 0.5 * e, 30, 0.8 * al, "255,225,190", 7);
        for (let i = 0; i < 3; i++) {
          const k = clamp((a - i * 0.12) / 0.9);
          if (k <= 0 || k >= 1) continue;
          const rr = ground.halfWidth * (0.15 + 1.1 * ease(k));
          c.strokeStyle = `rgba(255,${150 - i * 30},90,${0.9 * (1 - k)})`;
          c.lineWidth = 5 * (1 - k) + 1;
          c.beginPath();
          c.ellipse(ground.x, ground.y, rr, rr * 0.15, 0, 0, TAU);
          c.stroke();
        }
        c.restore();
        // cracks run over the ground from the impact
        const grow = clamp(a / 0.35);
        c.save();
        c.lineJoin = "round";
        c.lineCap = "round";
        for (const [color, width, alpha] of [
          ["25,10,5", 4, 0.85],
          ["255,150,60", 1.6, 0.95],
        ] as const) {
          c.strokeStyle = `rgba(${color},${alpha * (1 - clamp((a - 1.3) / 0.9)) * fade})`;
          c.lineWidth = width;
          for (const crack of cracks) {
            const upto = grow * (crack.length - 1);
            c.beginPath();
            for (let i = 0; i <= Math.floor(upto); i++) {
              const [lx, ly] = crack[i];
              if (i) c.lineTo(ground.x + lx, ground.y + ly * 0.18);
              else c.moveTo(ground.x + lx, ground.y + ly * 0.18);
            }
            c.stroke();
          }
        }
        c.restore();
        // dust that bursts over the ground
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * TAU;
          const k = clamp(a / 1.0);
          if (k >= 1) continue;
          const rr = ground.halfWidth * (0.1 + 0.9 * ease(k));
          const x = ground.x + Math.cos(ang) * rr;
          const y = ground.y + Math.sin(ang) * rr * 0.15;
          const r = (10 + 12 * k) * unit;
          const dg = c.createRadialGradient(x, y, 0, x, y, r);
          dg.addColorStop(0, `rgba(200,170,140,${0.55 * (1 - k)})`);
          dg.addColorStop(1, "rgba(170,140,110,0)");
          c.fillStyle = dg;
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.fill();
        }
      }
    };
  },
};

export default fighting;
