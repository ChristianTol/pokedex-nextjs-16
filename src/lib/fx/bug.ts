import { withScene } from "./scenes";
import type { FxEffect } from "./types";

/**
 * Bug: Bug Buzz. A swarm of different insects (beetles, ladybirds, wasps, dragonflies, butterflies) flies in from all sides, circles the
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

    // the kinds: 0 beetle, 1 ladybird, 2 wasp, 3 dragonfly, 4 butterfly
    const KINDS = [0, 0, 0, 1, 1, 2, 2, 3, 4, 4];
    const beetleShells = [
      ["30,150,120", "40,60,170"],
      ["30,120,60", "190,170,40"],
      ["110,40,150", "30,130,170"],
    ];
    const butterflyColors = [
      ["245,140,30", "70,30,10"],
      ["70,140,235", "20,30,90"],
      ["235,80,140", "80,20,50"],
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
        kind: KINDS[Math.floor(rnd(0, KINDS.length))],
        variant: Math.floor(rnd(0, 3)),
        size: rnd(5.5, 10) * unit,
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

    /** Wings: see-through, with veins. Drawn out to both sides. */
    function wing(c: CanvasRenderingContext2D, x: number, side: number, len: number, wid: number, flap: number, tint: string) {
      c.save();
      c.translate(x, 0);
      c.rotate(side * (0.9 + 0.5 * flap));
      c.fillStyle = tint;
      c.beginPath();
      c.ellipse(0, side * len * 0.5 * flap, wid, len * 0.5 * flap + 0.3, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(60,80,40,0.35)";
      c.lineWidth = 0.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, side * len * flap);
      c.stroke();
      c.restore();
    }
    /** Legs and feelers: thin dark lines. */
    function legs(c: CanvasRenderingContext2D, s: number, spread: number) {
      c.strokeStyle = "rgba(15,12,8,0.85)";
      c.lineWidth = Math.max(0.6, s * 0.08);
      c.beginPath();
      for (const side of [-1, 1]) {
        for (let i = -1; i <= 1; i++) {
          c.moveTo(i * s * 0.3, 0);
          c.lineTo(i * s * 0.3 + i * s * 0.25, side * s * spread);
        }
        c.moveTo(s * 0.85, side * s * 0.1);
        c.quadraticCurveTo(s * 1.3, side * s * 0.3, s * 1.55, side * s * 0.55);
      }
      c.stroke();
    }
    function shade(c: CanvasRenderingContext2D, rx: number, ry: number, light: string, mid: string, dark: string) {
      const g = c.createRadialGradient(-rx * 0.2, -ry * 0.45, 0, 0, 0, Math.max(rx, ry) * 1.05);
      g.addColorStop(0, light);
      g.addColorStop(0.5, mid);
      g.addColorStop(1, dark);
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, 0, TAU);
      c.fill();
    }
    /** One insect, seen from above, flying to the right. */
    function drawBug(c: CanvasRenderingContext2D, kind: number, variant: number, s: number, flap: number) {
      if (kind === 0) {
        // beetle: a shiny shell with a seam, the wings peek out below it
        const [c1, c2] = beetleShells[variant];
        legs(c, s, 0.85);
        wing(c, -s * 0.2, -1, s * 1.4, s * 0.45, flap, "rgba(225,235,245,0.5)");
        wing(c, -s * 0.2, 1, s * 1.4, s * 0.45, flap, "rgba(225,235,245,0.5)");
        shade(c, s * 0.95, s * 0.55, `rgb(${c2})`, `rgb(${c1})`, "rgb(8,18,14)");
        c.strokeStyle = "rgba(0,0,0,0.55)";
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(-s * 0.9, 0);
        c.lineTo(s * 0.6, 0);
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.55)";
        c.beginPath();
        c.ellipse(-s * 0.1, -s * 0.25, s * 0.45, s * 0.1, -0.05, 0, TAU);
        c.fill();
        c.fillStyle = "rgb(22,18,14)";
        c.beginPath();
        c.ellipse(s * 0.95, 0, s * 0.3, s * 0.28, 0, 0, TAU);
        c.fill();
      } else if (kind === 1) {
        // ladybird: a red dome with black spots
        legs(c, s, 0.7);
        wing(c, -s * 0.1, -1, s * 1.1, s * 0.4, flap, "rgba(235,240,245,0.5)");
        wing(c, -s * 0.1, 1, s * 1.1, s * 0.4, flap, "rgba(235,240,245,0.5)");
        shade(c, s * 0.8, s * 0.68, "rgb(255,110,90)", "rgb(215,30,25)", "rgb(110,6,10)");
        c.fillStyle = "rgb(18,10,10)";
        c.strokeStyle = "rgba(18,10,10,0.9)";
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(-s * 0.75, 0);
        c.lineTo(s * 0.7, 0);
        c.stroke();
        for (const [sx, sy] of [[-0.35, -0.3], [-0.35, 0.3], [0.15, -0.32], [0.15, 0.32], [-0.7, 0]] as const) {
          c.beginPath();
          c.arc(sx * s, sy * s, s * 0.14, 0, TAU);
          c.fill();
        }
        c.beginPath();
        c.ellipse(s * 0.85, 0, s * 0.28, s * 0.32, 0, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.8)";
        c.beginPath();
        c.arc(s * 0.95, -s * 0.2, s * 0.07, 0, TAU);
        c.arc(s * 0.95, s * 0.2, s * 0.07, 0, TAU);
        c.fill();
      } else if (kind === 2) {
        // wasp: yellow and black bands, a thin waist, long glassy wings
        legs(c, s, 0.6);
        wing(c, s * 0.1, -1, s * 1.9, s * 0.4, flap, "rgba(235,245,255,0.45)");
        wing(c, s * 0.1, 1, s * 1.9, s * 0.4, flap, "rgba(235,245,255,0.45)");
        c.save();
        c.beginPath();
        c.ellipse(-s * 0.75, 0, s * 0.8, s * 0.4, 0, 0, TAU);
        c.clip();
        c.fillStyle = "rgb(250,200,20)";
        c.fillRect(-s * 1.7, -s, s * 2, s * 2);
        c.fillStyle = "rgb(20,14,6)";
        for (let i = 0; i < 4; i++) c.fillRect(-s * 1.5 + i * s * 0.4, -s, s * 0.2, s * 2);
        c.restore();
        c.fillStyle = "rgb(20,14,6)";
        c.beginPath();
        c.moveTo(-s * 1.5, 0);
        c.lineTo(-s * 1.85, s * 0.05);
        c.lineTo(-s * 1.5, s * 0.1);
        c.fill();
        shade(c, s * 0.45, s * 0.36, "rgb(120,90,30)", "rgb(50,34,10)", "rgb(14,10,4)");
        c.fillStyle = "rgb(250,190,20)";
        c.beginPath();
        c.ellipse(s * 0.62, 0, s * 0.3, s * 0.3, 0, 0, TAU);
        c.fill();
        c.fillStyle = "rgb(20,14,6)";
        c.beginPath();
        c.arc(s * 0.75, -s * 0.15, s * 0.1, 0, TAU);
        c.arc(s * 0.75, s * 0.15, s * 0.1, 0, TAU);
        c.fill();
      } else if (kind === 3) {
        // dragonfly: a long blue body and four long wings
        const wl = s * 2.2;
        wing(c, s * 0.45, -1, wl, s * 0.35, flap, "rgba(190,230,250,0.4)");
        wing(c, s * 0.45, 1, wl, s * 0.35, flap, "rgba(190,230,250,0.4)");
        wing(c, s * 0.0, -1, wl, s * 0.35, 1.2 - flap * 0.5, "rgba(190,230,250,0.35)");
        wing(c, s * 0.0, 1, wl, s * 0.35, 1.2 - flap * 0.5, "rgba(190,230,250,0.35)");
        const bg = c.createLinearGradient(0, -s * 0.2, 0, s * 0.2);
        bg.addColorStop(0, "rgb(120,220,255)");
        bg.addColorStop(0.5, "rgb(20,110,200)");
        bg.addColorStop(1, "rgb(10,40,110)");
        c.fillStyle = bg;
        c.beginPath();
        c.ellipse(-s * 0.4, 0, s * 1.5, s * 0.17, 0, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(10,20,60,0.7)";
        for (let i = 0; i < 6; i++) c.fillRect(-s * 1.7 + i * s * 0.4, -s * 0.17, s * 0.06, s * 0.34);
        c.fillStyle = "rgb(30,170,150)";
        c.beginPath();
        c.arc(s * 1.15, 0, s * 0.3, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.6)";
        c.beginPath();
        c.arc(s * 1.2, -s * 0.12, s * 0.09, 0, TAU);
        c.fill();
      } else {
        // butterfly: big coloured wings with a dark edge and spots
        const [wc, edge] = butterflyColors[variant];
        const beat = 0.25 + 0.75 * flap;
        for (const side of [-1, 1]) {
          for (const [fx, fy, rx, ry, rot] of [[0.35, 0.75, 0.95, 0.95, -0.25], [-0.5, 0.55, 0.7, 0.65, 0.4]] as const) {
            c.save();
            c.scale(1, side * beat);
            c.translate(fx * s, fy * s);
            c.rotate(rot);
            const wg = c.createRadialGradient(0, -ry * s * 0.2, 0, 0, 0, Math.max(rx, ry) * s);
            wg.addColorStop(0, `rgba(${wc},0.95)`);
            wg.addColorStop(0.75, `rgba(${wc},0.9)`);
            wg.addColorStop(1, `rgba(${edge},0.95)`);
            c.fillStyle = wg;
            c.beginPath();
            c.ellipse(0, 0, rx * s, ry * s, 0, 0, TAU);
            c.fill();
            c.fillStyle = "rgba(255,245,225,0.85)";
            c.beginPath();
            c.arc(0, ry * s * 0.35, s * 0.1, 0, TAU);
            c.fill();
            c.restore();
          }
        }
        c.fillStyle = "rgb(30,20,14)";
        c.beginPath();
        c.ellipse(-s * 0.1, 0, s * 0.85, s * 0.13, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(s * 0.8, 0, s * 0.18, 0, TAU);
        c.fill();
        c.strokeStyle = "rgb(30,20,14)";
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(s * 0.85, 0);
        c.quadraticCurveTo(s * 1.3, -s * 0.3, s * 1.5, -s * 0.2);
        c.moveTo(s * 0.85, 0);
        c.quadraticCurveTo(s * 1.3, s * 0.3, s * 1.5, s * 0.2);
        c.stroke();
      }
    }

    const WAVES = ["205,240,100", "255,200,90", "120,215,235", "240,140,175", "205,240,100", "255,200,90"];
    let buzzed = false;

    return (c, t) => {
      const fade = 1 - clamp((t - 3.5) / 0.7);
      const calm = clamp((t - 0.5) / 0.4) * (1 - clamp((t - SCATTER) / 0.4));

      // Buzzing makes the Pokémon tremble a little.
      if (sprite) {
        sprite.style.translate = calm > 0.05 ? `${Math.sin(t * 130) * 1.3 * calm}px ${Math.cos(t * 110) * 0.7 * calm}px` : "";
        // a green glow while the swarm gathers; it swells and flares the moment the bugs are thrown off
        const glow = clamp((t - 0.4) / 0.8) * fade;
        const surge = t > SCATTER ? Math.exp(-(t - SCATTER) * 5) : 0;
        sprite.style.scale = surge > 0.02 ? String(1 + 0.1 * surge) : "";
        sprite.style.filter =
          glow > 0.02
            ? `drop-shadow(0 0 ${5 * glow}px rgba(235,255,150,${0.9 * glow})) drop-shadow(0 0 ${(12 + 14 * surge) * glow * (0.85 + 0.15 * Math.sin(t * 9))}px rgba(140,220,50,${Math.min(0.95 * glow + 0.3 * surge, 1)}))`
            : "";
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
      gg.addColorStop(0, `rgba(255,200,80,${0.3 * calm * fade})`);
      gg.addColorStop(0.5, `rgba(190,230,70,${0.22 * calm * fade})`);
      gg.addColorStop(1, "rgba(80,170,200,0)");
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
        c.strokeStyle = `rgba(${WAVES[i % WAVES.length]},${0.7 * (1 - k) * fade})`;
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
          drawBug(c, b.kind, b.variant, s, flap);
          c.restore();
        }
      };
      draw(true);
      draw(false);
    };
  },
};

export default withScene(bug, "bug");
