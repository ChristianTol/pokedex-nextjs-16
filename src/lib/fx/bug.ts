import type { FxEffect } from "./types";

/**
 * Bug: Bug Buzz. A swarm of insects flies in from all sides, circles the
 * Pokémon in a buzzing cloud while waves of sound spread out, and then
 * scatters.
 */
const bug: FxEffect = {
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
    const cx = ground.x;
    const cy = ground.y - ground.height * 1.1;
    const unit = Math.max(ground.height / 110, 0.75);
    const SCATTER = 3.0;

    const palette = [
      ["96,150,30", "205,235,90"],
      ["60,120,40", "170,225,80"],
      ["150,160,20", "235,225,90"],
      ["90,110,30", "190,220,110"],
    ];
    const bugs = Array.from({ length: 80 }, () => {
      const edge = rnd(0, TAU);
      return {
        born: rnd(0, 0.9),
        // where it comes in from: far out, all round
        sx: cx + Math.cos(edge) * Math.max(w, h) * 0.7,
        sy: cy + Math.sin(edge) * Math.max(w, h) * 0.45,
        a0: rnd(0, TAU),
        speed: rnd(1.8, 3.6) * (Math.random() < 0.7 ? 1 : -1),
        radius: ground.halfWidth * rnd(0.35, 1.2),
        yoff: rnd(-1, 1) * ground.height * 0.9,
        wob: rnd(0, 6),
        size: rnd(4.5, 8.5) * unit,
        colors: palette[Math.floor(rnd(0, palette.length))],
        flap: rnd(40, 55),
        scatterV: rnd(180, 420) * unit,
      };
    });
    type Bug = (typeof bugs)[number];

    /** Where a bug is at a moment: coming in, in the swarm, or scattering. */
    const at = (b: Bug, t: number): [number, number, number] => {
      const swarm = (tt: number): [number, number] => {
        const a = b.a0 + b.speed * (tt - b.born);
        const r = b.radius * (1 + 0.1 * Math.sin(tt * 6 + b.wob));
        return [cx + Math.cos(a) * r, cy + b.yoff + Math.sin(a) * r * 0.3 + Math.sin(tt * 9 + b.wob) * 4];
      };
      const arrive = b.born + 0.9;
      if (t < arrive) {
        const k = clamp((t - b.born) / 0.9);
        const e = 1 - (1 - k) ** 2;
        const [ex, ey] = swarm(arrive);
        // it does not fly straight: it curves in
        return [b.sx + (ex - b.sx) * e + Math.sin(k * 6 + b.wob) * 14 * (1 - k), b.sy + (ey - b.sy) * e, Math.sin(b.a0 + b.speed * (arrive - b.born)) ];
      }
      if (t < SCATTER) {
        const [x, y] = swarm(t);
        return [x, y, Math.sin(b.a0 + b.speed * (t - b.born))];
      }
      const [x0, y0] = swarm(SCATTER);
      const k = t - SCATTER;
      const ang = Math.atan2(y0 - cy, x0 - cx);
      return [x0 + Math.cos(ang) * b.scatterV * k * (1 + k), y0 + Math.sin(ang) * b.scatterV * k * 0.7 * (1 + k) - 30 * k, Math.sin(b.a0)];
    };

    let buzzed = false;

    return (c, t) => {
      const fade = 1 - clamp((t - 3.5) / 0.7);
      const calm = clamp((t - 0.5) / 0.4) * (1 - clamp((t - SCATTER) / 0.4));

      // Buzzing makes the Pokémon tremble a little.
      if (sprite) {
        sprite.style.translate = calm > 0.05 ? `${Math.sin(t * 130) * 1.3 * calm}px ${Math.cos(t * 110) * 0.7 * calm}px` : "";
      }
      if (!buzzed && t > 0.5) {
        buzzed = true;
        stage?.animate(
          Array.from({ length: 20 }, (_, i) => ({ transform: `translateX(${(i % 2 ? 1 : -1) * 2.5 * (1 - i / 20)}px)` })),
          1800,
        );
        navigator.vibrate?.([20, 15, 20, 15, 20, 15, 20, 15, 30]);
      }

      // A sour green glow, on the ground and around the swarm.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, 0.15);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.25);
      gg.addColorStop(0, `rgba(190,230,70,${0.32 * calm * fade})`);
      gg.addColorStop(1, "rgba(120,180,40,0)");
      c.fillStyle = gg;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.25, 0, TAU);
      c.fill();
      c.restore();

      // Waves of sound: broken rings that spread out from the middle.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        const k = clamp((t - 0.5 - i * 0.4) / 1.3);
        if (k <= 0 || k >= 1) continue;
        const rr = ground.halfWidth * (0.2 + 1.25 * k);
        c.strokeStyle = `rgba(205,240,100,${0.7 * (1 - k) * fade})`;
        c.lineWidth = 2.2;
        c.setLineDash([16, 11]);
        c.lineDashOffset = -t * 60 * (i % 2 ? 1 : -1);
        c.beginPath();
        c.arc(cx, cy, rr, 0, TAU);
        c.stroke();
        c.beginPath();
        c.ellipse(ground.x, ground.y, rr, rr * 0.14, 0, 0, TAU);
        c.stroke();
      }
      c.setLineDash([]);
      c.restore();

      // The insects: back ones first.
      const draw = (back: boolean) => {
        for (const b of bugs) {
          if (t < b.born) continue;
          const [x, y, depth] = at(b, t);
          const behind = depth < 0;
          if (behind !== back) continue;
          const [px, py] = at(b, t - 0.025);
          const ang = Math.atan2(y - py, x - px);
          const alpha = fade * (behind ? 0.6 : 1) * (t > SCATTER ? 1 - clamp((t - SCATTER) / 0.7) : 1);
          if (alpha <= 0.02) continue;
          const s = b.size * (1 + 0.25 * depth);
          const flap = 0.3 + 0.7 * Math.abs(Math.sin(t * b.flap + b.wob));
          c.save();
          c.translate(x, y);
          c.rotate(ang);
          c.globalAlpha = alpha;
          // wings: two light, see-through ovals that beat fast
          c.fillStyle = "rgba(235,250,200,0.55)";
          for (const side of [-1, 1]) {
            c.beginPath();
            c.ellipse(-s * 0.1, side * s * 0.55 * flap, s * 0.85, s * 0.5 * flap + 0.4, side * 0.5, 0, TAU);
            c.fill();
          }
          // body and head
          c.fillStyle = `rgb(${b.colors[0]})`;
          c.beginPath();
          c.ellipse(0, 0, s * 0.95, s * 0.42, 0, 0, TAU);
          c.fill();
          c.fillStyle = `rgb(${b.colors[1]})`;
          c.beginPath();
          c.ellipse(s * 0.2, -s * 0.1, s * 0.45, s * 0.14, 0, 0, TAU);
          c.fill();
          c.fillStyle = "rgb(30,40,15)";
          c.beginPath();
          c.arc(s * 0.95, 0, s * 0.3, 0, TAU);
          c.fill();
          c.restore();
        }
      };
      draw(true);
      draw(false);
    };
  },
};

export default bug;
