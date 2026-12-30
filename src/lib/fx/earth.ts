import type { FxEffect } from "./types";

/**
 * Ground: an earthquake. The hologram trembles, glowing cracks run over the
 * ground, geysers of earth burst out of it and dust rolls over the disc.
 */
const earth: FxEffect = {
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
    const FLAT = 0.2; // the ground is seen at a sharp angle (a bit exaggerated here)
    type Pt = [number, number];
    const scale = ground.height / 110; // everything is sized for a sprite about 220 px high

    // Cracks: jagged lines from the middle, with branches.
    const zig = (from: Pt, angle: number, length: number): Pt[] => {
      const pts: Pt[] = [from];
      let a = angle;
      let d = 0;
      while (d < length) {
        const step = rnd(0.07, 0.14) * ground.halfWidth;
        d += step;
        a += rnd(-0.5, 0.5);
        const [lx, ly] = pts[pts.length - 1];
        pts.push([lx + Math.cos(a) * step, ly + Math.sin(a) * step]);
      }
      return pts;
    };
    const cracks = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * TAU + rnd(-0.25, 0.25);
      const pts = zig([0, 0], a, ground.halfWidth * rnd(0.8, 1.3));
      const branches = Array.from({ length: 2 }, () => {
        const at = pts[Math.floor(rnd(1.5, pts.length - 1))];
        return zig(at, a + rnd(-1.1, 1.1), ground.halfWidth * rnd(0.15, 0.4));
      });
      return { lines: [pts, ...branches], delay: rnd(0, 0.3) };
    });

    // Geysers of earth: where, when, and the clumps they throw up.
    const geysers = Array.from({ length: 9 }, () => {
      const a = rnd(0, TAU);
      const r = ground.halfWidth * rnd(0.25, 0.85);
      return {
        x: ground.x + Math.cos(a) * r,
        y: ground.y + Math.sin(a) * r * FLAT * 0.7,
        born: rnd(0.7, 2.1),
        clumps: Array.from({ length: 11 }, () => ({
          vx: rnd(-38, 38) * scale,
          vy: rnd(150, 320) * scale,
          size: rnd(3, 8.5) * Math.max(scale, 0.7),
          spin: rnd(-5, 5),
          radii: Array.from({ length: 6 }, () => rnd(0.65, 1.15)),
        })),
      };
    });
    // Dust that rolls out over the disc.
    const dust = Array.from({ length: 18 }, () => ({
      born: rnd(0.15, 2.4),
      dir: Math.random() < 0.5 ? -1 : 1,
      reach: rnd(0.3, 1.15),
      dy: rnd(-0.4, 0.5),
      size: rnd(14, 34) * Math.max(scale, 0.7),
    }));
    // Plates of ground that break loose, tilt up with light under them, and fall back.
    const slabs = Array.from({ length: 9 }, () => {
      const a = rnd(0, TAU);
      const r = ground.halfWidth * rnd(0.2, 0.85);
      return {
        x: ground.x + Math.cos(a) * r,
        y: ground.y + Math.sin(a) * r * FLAT * 0.7,
        born: rnd(0.5, 2.0),
        life: rnd(1.1, 1.5),
        w: ground.halfWidth * rnd(0.12, 0.2),
        lift: rnd(28, 62) * Math.max(scale, 0.7),
        tilt: rnd(-0.35, 0.35),
        thick: rnd(5, 9) * Math.max(scale, 0.7),
      };
    });
    // Grains of sand that whirl up out of the ground.
    const grains = Array.from({ length: 110 }, () => ({
      born: rnd(0.6, 2.8),
      x: ground.x + rnd(-1.1, 1.1) * ground.halfWidth,
      y: ground.y + rnd(-0.5, 0.5) * ground.halfWidth * FLAT,
      rise: rnd(40, 190) * Math.max(scale, 0.7),
      drift: rnd(-30, 30),
      size: rnd(0.8, 2.2),
      life: rnd(0.8, 1.6),
    }));
    const tremor = (amp: number, n: number) =>
      Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1) * amp * (1 - i / n)).map(
        (x) => ({ transform: `translateX(${x}px)` }),
      );
    let trembled = false;
    let erupted = false;

    function puff(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(190,160,118,${a})`);
      g.addColorStop(0.6, `rgba(150,120,85,${a * 0.6})`);
      g.addColorStop(1, "rgba(120,95,65,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }

    return (c, t) => {
      const power = clamp(t / 0.3) * (1 - clamp((t - 3.4) / 0.8));

      // The ground trembles for a while, and the Pokémon shakes with it.
      if (!trembled && t > 0.15) {
        trembled = true;
        stage?.animate(tremor(5, 22), 1500);
        navigator.vibrate?.([40, 25, 40, 25, 60]);
      }
      if (!erupted && t > 1.0) {
        erupted = true;
        stage?.animate(tremor(9, 14), 700);
      }
      if (sprite) {
        const shake = t > 0.15 && t < 2.6 ? (1 - clamp((t - 0.15) / 2.45)) * 2.2 : 0;
        sprite.style.translate = shake > 0.05 ? `${Math.sin(t * 70) * shake}px ${Math.cos(t * 83) * shake * 0.5}px` : "";
      }

      // A warm glow where the earth breaks open.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, FLAT * 0.8);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.2);
      gg.addColorStop(0, `rgba(255,150,40,${0.34 * power})`);
      gg.addColorStop(1, "rgba(200,90,20,0)");
      c.fillStyle = gg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.2, 0, TAU);
      c.fill();
      c.restore();

      // The cracks: dark fissures with glowing earth inside, they cool at the end.
      const heat = 1 - clamp((t - 2.6) / 0.9);
      c.save();
      c.lineJoin = "round";
      c.lineCap = "round";
      for (const [color, width, alpha] of [
        ["22,10,4", 4.5, 0.85],
        ["255,140,40", 3, 0.32],
        ["255,215,130", 1.2, 0.95],
      ] as const) {
        c.strokeStyle = `rgba(${color},${alpha * power * (color === "22,10,4" ? 1 : heat)})`;
        c.lineWidth = width;
        for (const crack of cracks) {
          const grow = clamp((t - 0.12 - crack.delay) / 0.7);
          if (grow <= 0) continue;
          for (const line of crack.lines) {
            const upto = grow * (line.length - 1);
            c.beginPath();
            for (let i = 0; i <= Math.floor(upto); i++) {
              const [lx, ly] = line[i];
              const px = ground.x + lx;
              const py = ground.y + ly * FLAT;
              if (i) c.lineTo(px, py);
              else c.moveTo(px, py);
            }
            const next = line[Math.floor(upto) + 1];
            if (next) {
              const f = upto - Math.floor(upto);
              const cur = line[Math.floor(upto)];
              c.lineTo(ground.x + cur[0] + (next[0] - cur[0]) * f, ground.y + (cur[1] + (next[1] - cur[1]) * f) * FLAT);
            }
            c.stroke();
          }
        }
      }
      c.restore();

      // Waves in the ground: rings of earth spread out over the disc.
      c.save();
      for (let i = 0; i < 4; i++) {
        const k = clamp((t - 0.25 - i * 0.42) / 1.3);
        if (k <= 0 || k >= 1) continue;
        const rx = ground.halfWidth * (0.1 + 1.0 * k);
        c.lineWidth = 3.5 * (1 - k * 0.5);
        c.strokeStyle = `rgba(120,90,58,${0.55 * (1 - k) * power})`;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rx, rx * FLAT * 0.75, 0, 0, TAU);
        c.stroke();
        c.lineWidth = 1.2;
        c.strokeStyle = `rgba(255,190,110,${0.55 * (1 - k) * power})`;
        c.beginPath();
        c.ellipse(ground.x, ground.y, rx, rx * FLAT * 0.75, 0, 0, TAU);
        c.stroke();
      }
      c.restore();

      // Plates of ground that tilt up, with a glow underneath.
      for (const sl of slabs) {
        const age = (t - sl.born) / sl.life;
        if (age <= 0 || age >= 1) continue;
        const up = Math.sin(age * Math.PI) * sl.lift;
        const alpha = (1 - clamp((age - 0.85) / 0.15)) * power;
        c.save();
        c.globalCompositeOperation = "lighter";
        const sg2 = c.createRadialGradient(sl.x, sl.y, 0, sl.x, sl.y, sl.w * 1.4);
        sg2.addColorStop(0, `rgba(255,160,50,${0.65 * Math.sin(age * Math.PI) * alpha})`);
        sg2.addColorStop(1, "rgba(255,110,20,0)");
        c.fillStyle = sg2;
        c.beginPath();
        c.ellipse(sl.x, sl.y, sl.w * 1.4, sl.w * 1.4 * FLAT * 1.4, 0, 0, TAU);
        c.fill();
        c.restore();
        c.save();
        c.globalAlpha = alpha;
        c.translate(sl.x, sl.y - up);
        c.rotate(sl.tilt * Math.sin(age * Math.PI));
        // the edge of the plate (dark, with a bright line) and the top (earth)
        c.fillStyle = "rgb(52,34,20)";
        c.fillRect(-sl.w, 0, sl.w * 2, sl.thick);
        c.fillStyle = "rgb(150,112,72)";
        c.beginPath();
        c.moveTo(-sl.w, 0);
        c.lineTo(-sl.w * 0.8, -sl.w * 0.32);
        c.lineTo(sl.w * 0.85, -sl.w * 0.3);
        c.lineTo(sl.w, 0);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(255,200,130,0.85)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-sl.w, 0);
        c.lineTo(sl.w, 0);
        c.stroke();
        c.strokeStyle = "rgba(60,38,20,0.7)";
        c.beginPath();
        c.moveTo(-sl.w * 0.2, -sl.w * 0.3);
        c.lineTo(sl.w * 0.1, -sl.w * 0.12);
        c.lineTo(-sl.w * 0.05, 0);
        c.stroke();
        c.restore();
      }

      // Dust rolling out over the disc.
      for (const d of dust) {
        const age = (t - d.born) / 1.7;
        if (age < 0 || age > 1) continue;
        const e = 1 - (1 - age) ** 2;
        puff(
          c,
          ground.x + d.dir * ground.halfWidth * d.reach * e,
          ground.y + d.dy * ground.halfWidth * FLAT,
          d.size * 1.3 * (0.5 + e),
          0.65 * Math.sin(age * Math.PI) * power,
        );
      }

      // Geysers: a column of dust, and clumps of earth that fly up and fall back.
      for (const g of geysers) {
        const age = t - g.born;
        if (age < 0 || age > 1.6) continue;
        // glowing earth at the foot, a shaft of light, and a column of dust above it
        if (age < 0.9) {
          const q = age / 0.9;
          c.save();
          c.globalCompositeOperation = "lighter";
          const shaft = c.createLinearGradient(0, g.y, 0, g.y - 140 * scale);
          shaft.addColorStop(0, `rgba(255,170,70,${0.55 * (1 - q)})`);
          shaft.addColorStop(1, "rgba(255,130,30,0)");
          c.fillStyle = shaft;
          c.fillRect(g.x - 9 * scale, g.y - 140 * scale, 18 * scale, 140 * scale);
          c.restore();
          c.save();
          c.globalCompositeOperation = "lighter";
          const bg = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, 30 * scale);
          bg.addColorStop(0, `rgba(255,170,60,${0.7 * (1 - q)})`);
          bg.addColorStop(1, "rgba(255,110,20,0)");
          c.fillStyle = bg;
          c.beginPath();
          c.arc(g.x, g.y, 30 * scale, 0, TAU);
          c.fill();
          c.restore();
          for (let i = 0; i < 5; i++) {
            const up = (i + 1) * 19 * scale * Math.sin(q * Math.PI * 0.9);
            puff(c, g.x + Math.sin(i * 2 + age * 8) * 4, g.y - up, (17 + i * 7) * scale, 0.85 * (1 - q) * power);
          }
        }
        for (const k of g.clumps) {
          const x = g.x + k.vx * age;
          const y = g.y - k.vy * age + 560 * scale * age * age * 0.5;
          if (y > g.y + 2) continue; // it has landed
          c.save();
          c.translate(x, y);
          c.rotate(k.spin * age);
          c.globalAlpha = 1 - clamp((age - 1.1) / 0.5);
          const grad = c.createLinearGradient(-k.size, -k.size, k.size, k.size);
          grad.addColorStop(0, "rgb(168,128,86)");
          grad.addColorStop(1, "rgb(70,48,30)");
          c.fillStyle = grad;
          c.beginPath();
          k.radii.forEach((r, i) => {
            const a = (i / k.radii.length) * TAU;
            const px = Math.cos(a) * k.size * r;
            const py = Math.sin(a) * k.size * r;
            if (i) c.lineTo(px, py);
            else c.moveTo(px, py);
          });
          c.closePath();
          c.fill();
          c.strokeStyle = "rgba(215,180,130,0.7)";
          c.lineWidth = 0.8;
          c.stroke();
          c.restore();
        }
      }

      // Sand whirling up.
      c.fillStyle = "rgb(214,182,134)";
      for (const gr of grains) {
        const age = (t - gr.born) / gr.life;
        if (age < 0 || age > 1) continue;
        c.globalAlpha = Math.sin(age * Math.PI) * 0.85 * power;
        c.beginPath();
        c.arc(gr.x + gr.drift * age + Math.sin(age * 9 + gr.x) * 4, gr.y - gr.rise * age, gr.size, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    };
  },
};

export default earth;
