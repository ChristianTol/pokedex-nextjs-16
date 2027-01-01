import { getOoze, releaseOoze } from "./ooze";
import { ballBeat, featherEdges, softFlash } from "./shapes";
import type { FxEffect } from "./types";

/**
 * Poison: a pool of toxic sludge spreads over the ground and bubbles, under a
 * poisonous smog with gas clouds. Globs of sludge are lobbed up and splash
 * into the pool. At the end the pool spins away down a drain in the middle.
 */
const poison: FxEffect = {
  duration: 13.8,
  pace: 1.25,
  dispose: releaseOoze,
  create(w, h, { stage, sprite, ground: given }) {
    // Phones draw the sludge smaller and scale it up: less memory, less heat.
    const quality = window.matchMedia("(pointer: coarse)").matches ? 0.8 : 1.25;
    // The ground is the disc of the hologram; without it the bottom middle.
    const ground = given ?? {
      x: w / 2,
      y: h * 0.82,
      halfWidth: w * 0.3,
      height: h * 0.6,
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const DRAIN_FROM = 9.4;
    const DRAIN_TIME = 3.2;
    const FLAT = 0.14;
    // How far the pool has drained: slow at first, then faster, like water going down a drain.
    const drainAt = (t: number) => clamp((t - DRAIN_FROM) / DRAIN_TIME);
    // The pool grows slowly and stays within the foot of the hologram; at the end it shrinks into the drain.
    const reachAt = (t: number) => clamp((t - 0.15) / 2.6) * 0.95 * (1 - drainAt(t) ** 1.6);
    // The wave on the edge stays low: a thick swell, not a wall.
    const waveHeight = ground.halfWidth * 0.075;

    // Bubbles that rise out of the pool, wobble up and pop.
    const bubbles = Array.from({ length: 22 }, () => ({
      born: rnd(1.0, 8.0),
      life: rnd(0.8, 1.5),
      x: rnd(-0.7, 0.7),
      rise: rnd(30, ground.height * 1.4),
      size: rnd(3, 8),
      wobble: rnd(0, 6),
    }));
    // Drops that are thrown up where the wave passes, and fall back.
    const drops = Array.from({ length: 30 }, () => ({
      born: rnd(0.4, 2.8),
      side: Math.random() < 0.5 ? -1 : 1,
      vx: rnd(-20, 60),
      vy: rnd(50, 150),
      size: rnd(1.6, 4),
    }));

    // Globs of sludge that are lobbed up and splash into the pool.
    const globs = Array.from({ length: 8 }, (_, i) => {
      const born = 0.9 + i * 0.5 + rnd(0, 0.2);
      return {
        born,
        flight: rnd(0.85, 1.1),
        x0: rnd(-0.6, 0.6),
        x1: rnd(-0.6, 0.6),
        peak: rnd(1.1, 1.9) * ground.height,
        size: rnd(4, 7),
        drops: Array.from({ length: 7 }, () => ({ a: rnd(0, Math.PI), v: rnd(30, 80), size: rnd(1, 2.2) })),
      };
    });
    // Gas clouds that billow up from the pool.
    const gas = Array.from({ length: 16 }, () => ({
      born: rnd(0.4, 9.0),
      x: rnd(-0.85, 0.85),
      rise: rnd(0.8, 1.7) * ground.height,
      size: rnd(26, 52),
      life: rnd(1.8, 2.8),
      sway: rnd(0, 6),
    }));
    // Specks of sludge that are pulled round into the drain.
    // The climax: a huge bubble grows out of the pool, floats, and bursts.
    const BUBBLE_FROM = 2.9;
    const TRAVEL_FROM = 5.0; // full grown: it comes loose and travels upwards
    const POP = 7.8;
    const bubbleTop = ground.height * 0.42 * 1.28 * 1.1 + 6; // as high as the centre of the bubble may go
    /** Where the centre of the bubble is: it sits in the pool, then wanders upwards like a drifting bubble. */
    const bubblePos = (tt: number, R: number): [number, number] => {
      const tr = clamp((tt - TRAVEL_FROM) / (POP - TRAVEL_FROM));
      const go = clamp((tt - TRAVEL_FROM) / 0.7); // sway builds up as it comes loose
      const calm = go * (1 - tr) ** 0.7; // and dies down again: it comes to rest in the middle and bursts there
      const prog = (1 - (1 - tr) ** 1.6) * (1 + 0.12 * Math.sin(tr * 19) * (1 - tr)); // it hurries and hangs
      const y0 = ground.y - R * 0.9;
      const y = Math.max(bubbleTop, y0 + (h * 0.4 - y0) * prog);
      const x =
        ground.x +
        Math.sin(tt * 2.2) * R * 0.04 * (1 - tr) +
        (Math.sin(tt * 1.9) * 0.5 + Math.sin(tt * 3.3 + 1.2) * 0.3 + Math.sin(tt * 0.9 + 2.5) * 0.45) * ground.halfWidth * 0.5 * calm;
      return [x, y + Math.sin(tt * 4.1) * R * 0.05 * calm + Math.sin(tt * 6.7) * R * 0.02 * calm];
    };
    const G = 520; // gravity for the drops of the burst
    const strands = Array.from({ length: 6 }, () => ({ a: rnd(-1, 1), b: rnd(-0.7, 0.7), sag: rnd(0.1, 0.35) }));
    const skin = Array.from({ length: 16 }, (_, i) => ({ ang: (i / 16) * Math.PI * 2 + rnd(-0.15, 0.15), span: rnd(0.25, 0.5), spin: rnd(-1.4, 1.4), v: rnd(0.8, 1.3) }));
    const burstDrops = Array.from({ length: 80 }, () => {
      const ang = rnd(0, Math.PI * 2);
      const v = rnd(60, 270);
      const r0 = Math.random() ** 0.5 * ground.height * 0.5;
      const x0 = Math.cos(ang) * r0;
      const y0 = Math.sin(ang) * r0 * 0.9;
      const vx = Math.cos(ang) * v * 1.1;
      const vy = Math.sin(ang) * v - 120;
      return { x0, y0, vx, vy, size: rnd(1.6, 4.6), landX: 0, land: 0 };
    });
    const puffs = Array.from({ length: 36 }, (_, i) => ({ a: rnd(0, Math.PI * 2), v: rnd(50, 200), size: rnd(40, 95), rise: rnd(-10, 70), life: rnd(3, 5), dark: i % 3 === 0 }));
    const drips = Array.from({ length: 14 }, (_, i) => ({ a: Math.PI * (0.08 + 0.84 * ((i * 0.618 + 0.1) % 1)), len: rnd(0.3, 0.7), speed: rnd(0.24, 0.42), ph: rnd(0, 1), th: rnd(3, 6.5) }));
    const smoke = Array.from({ length: 26 }, () => ({ a: rnd(0, Math.PI * 2), r: rnd(0.1, 0.95), ph: rnd(0, 1), speed: rnd(0.1, 0.2), size: rnd(34, 70) }));
    const inner = Array.from({ length: 10 }, () => ({ x: rnd(-0.6, 0.6), ph: rnd(0, 1), speed: rnd(0.15, 0.35), size: rnd(0.04, 0.1) }));
    const shocked = [false, false, false];

    const swirl = Array.from({ length: 46 }, () => ({
      a: rnd(0, Math.PI * 2),
      r: rnd(0.2, 0.95),
      size: rnd(1.2, 3),
      speed: rnd(0.8, 1.5),
    }));

    return (c, t) => {
      const reach = reachAt(t);
      const drain = drainAt(t);
      const power = clamp(t / 0.5) * (1 - clamp((t - 12.5) / 0.8));
      // the smog gets thick for a moment when the bubble bursts
      const smog = clamp(t / 1.2) * (1 - clamp((t - 10.8) / 2.4)) + 0.6 * Math.exp(-Math.max(t - POP, 0) * 2) * (t > POP ? 1 : 0);

      // The sprite glows a sickly purple, and breathes with the poison.
      if (sprite) {
        const g = clamp((t - 0.5) / 0.6) * (1 - clamp((t - 10.6) / 1.8));
        const pulse = 0.7 + 0.3 * Math.sin(t * 5);
        // the burst hits the Pokémon: it flares up and is shaken
        const hit = t > POP ? Math.exp(-(t - POP) * 3.5) : 0;
        sprite.style.filter =
          g > 0.02 || hit > 0.03
            ? `drop-shadow(0 0 ${10 * g * pulse + 24 * hit}px rgba(190,80,255,${Math.min(0.9 * g + 0.8 * hit, 1)})) hue-rotate(${-12 * g}deg) brightness(${1 + 0.4 * hit})`
            : "";
        // it draws itself up tall as the bubble starts to grow, and relaxes once it has burst
        const tall = clamp((t - BUBBLE_FROM) / 0.8) * (1 - clamp((t - POP) / 1.0));
        sprite.style.scale = tall > 0.01 ? `${1 - 0.02 * tall} ${1 + 0.07 * tall}` : "";
        sprite.style.translate = hit > 0.03 ? `${Math.sin(t * 90) * 6 * hit}px ${Math.cos(t * 70) * 3 * hit}px` : "";
      }

      // The huge bubble grows straight out of the pool.
      const MX = ground.x;
      const mh = 0;
      const bw = ground.halfWidth * 0.3;
      const popAge = Math.max(t - POP, 0);
      const plop = clamp(popAge / 0.16);
      if (t > BUBBLE_FROM && t < POP + 0.16) {
        // the huge poison bubble (in front of the Pokémon, nearly clear so it stays visible): it grows out of the top of the mound, pulses, breathes in, swells and bursts
        const x0g = clamp((t - BUBBLE_FROM) / (TRAVEL_FROM - BUBBLE_FROM));
        const grow = x0g * x0g * (3 - 2 * x0g); // it swells slowly out of the heap
        const R = ground.height * 0.42 * grow * ballBeat(t, POP, 1.28) * (1 + 0.4 * plop);
        const travel = clamp((t - TRAVEL_FROM) / 0.8);
        const [bx, by] = bubblePos(t, R);
        // it wobbles as it travels: now tall, now wide
        const sq = (0.03 + 0.06 * travel) * Math.sin(t * 5.3) + 0.03 * travel * Math.sin(t * 8.9);
        const rx = R * (1 + sq);
        const ry = R * (1 - sq);
        c.save();
        c.globalAlpha = power * (1 - plop);
        // strands of slime that stretch between the mound and the bubble, and tighten before it bursts
        const tight = clamp((t - TRAVEL_FROM) / 0.5); // they stretch and snap as it comes loose
        c.lineCap = "round";
        for (const s of tight < 1 ? strands : []) {
          const x0 = MX + s.a * bw * 0.5;
          const y0 = ground.y - mh * 0.85;
          const x1 = bx + s.b * R * 0.55;
          const y1 = by + R * 0.9;
          const cxs = (x0 + x1) / 2 + s.a * R * s.sag * (1 - tight * 0.3);
          const cys = (y0 + y1) / 2;
          for (const [wide, col] of [[5, "rgba(95,32,150,0.8)"], [1.4, "rgba(215,150,255,0.6)"]] as const) {
            c.strokeStyle = col;
            c.lineWidth = wide * grow * (1 - tight);
            c.beginPath();
            c.moveTo(x0, y0);
            c.quadraticCurveTo(cxs, cys, x1, y1);
            c.stroke();
          }
        }
        // the skin: nearly clear in the middle, thick and purple at the edge, with slow swirls of sludge inside
        const body = c.createRadialGradient(bx - R * 0.15, by - R * 0.2, R * 0.1, bx, by, R);
        body.addColorStop(0, "rgba(120,60,190,0.3)");
        body.addColorStop(0.65, "rgba(95,60,150,0.6)");
        body.addColorStop(1, "rgba(45,15,80,0.85)");
        c.fillStyle = body;
        c.beginPath();
        for (let n = 0; n <= 56; n++) {
          const a = (n / 56) * Math.PI * 2;
          const rag = 1 + 0.025 * Math.sin(a * 3 + t * 4) + 0.015 * Math.sin(a * 7 - t * 6) + 0.03 * clamp((t - (POP - 0.7)) / 0.7) * Math.sin(a * 11 + t * 30) + 0.16 * plop * Math.sin(a * 9);
          const px = bx + Math.cos(a) * rx * rag;
          const py = by + Math.sin(a) * ry * rag;
          if (n) c.lineTo(px, py);
          else c.moveTo(px, py);
        }
        c.closePath();
        c.fill();
        // a thick, dark, oily skin with a sickly green light on the inside of it
        c.strokeStyle = "rgba(35,8,60,0.95)";
        c.lineWidth = Math.max(R * 0.07, 3);
        c.stroke();
        c.strokeStyle = "rgba(175,110,235,0.5)";
        c.lineWidth = 1.6;
        c.stroke();
        c.save();
        c.clip();
        for (let i = 0; i < 4; i++) {
          const a = t * (0.5 + i * 0.2) + i * 1.7;
          const sx = bx + Math.cos(a) * R * 0.4;
          const sy = by + Math.sin(a * 1.3) * R * 0.4;
          const sg = c.createRadialGradient(sx, sy, 0, sx, sy, R * 0.45);
          const light = i % 2 === 0;
          sg.addColorStop(0, light ? "rgba(150,80,220,0.35)" : "rgba(40,10,70,0.45)");
          sg.addColorStop(1, light ? "rgba(150,80,220,0)" : "rgba(40,10,70,0)");
          c.fillStyle = sg;
          c.fillRect(bx - R, by - R, R * 2, R * 2);
        }
        // small bubbles of gas that rise inside it
        for (const g of inner) {
          const k = (t * g.speed + g.ph) % 1;
          c.strokeStyle = `rgba(215,170,255,${Math.sin(k * Math.PI) * 0.6})`;
          c.lineWidth = 1.2;
          c.beginPath();
          c.arc(bx + g.x * R * 0.8 + Math.sin(t * 2 + g.ph * 9) * R * 0.05, by + R * 0.7 - k * R * 1.4, R * g.size, 0, 7);
          c.stroke();
        }
        c.restore();
        // a dull shine only (it is sludge, not soap)
        c.strokeStyle = "rgba(235,215,255,0.35)";
        c.lineWidth = Math.max(R * 0.04, 1.5);
        c.beginPath();
        c.arc(bx, by, R * 0.8, Math.PI * 1.15, Math.PI * 1.38);
        c.stroke();
        // slime that drips off it: a bulge swells at the skin, stretches into a thread with a heavy bulb on the end,
        // the thread snaps and pulls back into the skin, and the drop falls away on its own (under the bubble, not with it)
        c.lineCap = "round";
        const SNAP = 0.58;
        const FALL_G = 520;
        const bulbPaint = (x: number, y: number, r: number, stretchY: number) => {
          const bg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.3);
          bg.addColorStop(0, "rgb(122,68,178)");
          bg.addColorStop(1, "rgb(50,15,86)");
          c.fillStyle = bg;
          c.beginPath();
          c.ellipse(x, y, r, r * stretchY, 0, 0, 7);
          c.fill();
          c.fillStyle = "rgba(235,210,255,0.5)";
          c.beginPath();
          c.ellipse(x - r * 0.35, y - r * 0.3 * stretchY, r * 0.2, r * 0.3, 0.4, 0, 7);
          c.fill();
        };
        for (const d of drips) {
          const k = (t * d.speed + d.ph) % 1;
          const cyc = 1 / d.speed;
          const born = Math.min(grow * 2.5, 1);
          const th = d.th * born;
          const swayAt = (tt: number) => Math.sin(tt * 1.8 + d.ph * 7) * 2;
          const fullLen = R * d.len + th * 0.5;
          if (k < SNAP + 0.12) {
            // the thread: it lengthens slowly, the bulb at the end fills up, then it snaps and whips back
            const g = Math.min(k / SNAP, 1);
            const back = k > SNAP ? 1 - (k - SNAP) / 0.12 : 1;
            const len = (fullLen * g ** 2.2 + th * 0.4) * back * back;
            const sx = bx + Math.cos(d.a) * rx * 0.98;
            const sy = by + Math.sin(d.a) * ry * 0.98;
            const ex = sx + swayAt(t) * (0.4 + g);
            const ey = sy + len;
            const waist = th * (0.5 - 0.22 * g);
            const sg = c.createLinearGradient(sx - th * 1.5, 0, sx + th * 1.5, 0);
            sg.addColorStop(0, "rgb(46,13,80)");
            sg.addColorStop(0.4, "rgb(90,40,142)");
            sg.addColorStop(1, "rgb(44,12,76)");
            c.fillStyle = sg;
            c.beginPath();
            c.moveTo(sx - th * 0.85, sy - 3);
            c.quadraticCurveTo(sx - waist, sy + len * 0.25, ex - waist * 0.6, ey);
            c.lineTo(ex + waist * 0.6, ey);
            c.quadraticCurveTo(sx + waist, sy + len * 0.25, sx + th * 0.85, sy - 3);
            c.closePath();
            c.fill();
            if (k < SNAP) bulbPaint(ex, ey + th * 0.2, th * (0.55 + 0.65 * g), 1.2 + 0.25 * g);
          }
          if (k >= SNAP) {
            // the drop that has come loose falls by itself
            const tau = (k - SNAP) * cyc;
            const [sbx, sby] = bubblePos(t - tau, R);
            const x0 = sbx + Math.cos(d.a) * rx * 0.98 + swayAt(t - tau) * 1.4;
            const y0 = sby + Math.sin(d.a) * ry * 0.98 + fullLen;
            const y = y0 + 0.5 * FALL_G * tau * tau;
            const dr = th * 0.85;
            if (y < ground.y) {
              bulbPaint(x0, y, dr, 1.2 + Math.min(FALL_G * tau / 380, 1));
            } else if (y0 < ground.y) {
              // it lands in the pool: a ring spreads out
              const land = Math.sqrt((2 * (ground.y - y0)) / FALL_G);
              const rk = clamp((tau - land) / 0.6);
              if (rk > 0 && rk < 1 && Math.abs(x0 - ground.x) < ground.halfWidth * 0.95) {
                c.strokeStyle = `rgba(190,130,245,${0.6 * (1 - rk)})`;
                c.lineWidth = 1.2;
                c.beginPath();
                c.ellipse(x0, ground.y + 2, dr * 1.5 + 14 * rk, (dr * 1.5 + 14 * rk) * 0.2, 0, 0, 7);
                c.stroke();
              }
            }
          }
        }
        c.restore();
      }

      // The burst of the bubble.
      const pop = t - POP;
      if (pop > 0) {
        const [popX, popY] = bubblePos(POP, ground.height * 0.42 * 1.28);
        const popR = ground.height * 0.42 * 1.28;
        // the stage shakes hard, then twice more
        [0, 0.3, 0.6].forEach((d, i) => {
          if (shocked[i] || pop < d) return;
          shocked[i] = true;
          const amp = [24, 13, 7][i];
          stage?.animate(
            [0, -amp, amp, -amp * 0.8, amp * 0.6, -amp * 0.4, amp * 0.25, -amp * 0.1, 0].map((x, k) => ({
              transform: `translate(${x}px, ${k % 2 ? x * 0.3 : -x * 0.3}px)`,
            })),
            i === 0 ? 900 : 550,
          );
          navigator.vibrate?.(i === 0 ? [80, 30, 120] : 40);
        });
        softFlash(c, w, h, "205,120,255", 0.55 * Math.exp(-pop * 11) * power);
        // the skin tears: a ragged dark ring of slime that flies apart as the bubble goes 'plop'
        const tear = clamp(pop / 0.5);
        if (tear < 1) {
          c.save();
          c.strokeStyle = `rgba(55,16,95,${0.9 * (1 - tear) * power})`;
          c.lineWidth = 9 * (1 - tear) + 1;
          c.lineCap = "round";
          c.setLineDash([popR * 0.34, popR * 0.12, popR * 0.2, popR * 0.1, popR * 0.46, popR * 0.14]);
          c.lineDashOffset = -tear * popR * 1.5;
          c.beginPath();
          c.arc(popX, popY, popR * (1.25 + 0.9 * (1 - (1 - tear) ** 2)), 0, 7);
          c.stroke();
          c.restore();
        }
        c.save();
        c.globalCompositeOperation = "lighter";
        // rings of shock: round in the air, flat over the ground
        for (let i = 0; i < 2; i++) {
          const k = clamp((pop - i * 0.12) / 0.8);
          if (k <= 0 || k >= 1) continue;
          c.strokeStyle = `rgba(220,150,255,${0.8 * (1 - k) * power})`;
          c.lineWidth = 5 * (1 - k) + 1;
          c.beginPath();
          c.arc(popX, popY, ground.height * (0.5 + 1.8 * (1 - (1 - k) ** 2)), 0, 7);
          c.stroke();
          c.beginPath();
          c.ellipse(popX, ground.y, ground.halfWidth * (0.2 + 1.0 * k), ground.halfWidth * (0.2 + 1.0 * k) * 0.14, 0, 0, 7);
          c.stroke();
        }
        // scraps of the skin that fly outwards
        c.lineCap = "round";
        for (const s of skin) {
          const k = clamp(pop / 0.8);
          if (k >= 1) break;
          const rad = popR * (1 + 1.4 * s.v * (1 - (1 - k) ** 2));
          const a0 = s.ang + s.spin * k;
          c.strokeStyle = `rgba(235,180,255,${0.9 * (1 - k) * power})`;
          c.lineWidth = 3.5 * (1 - k) + 0.8;
          c.beginPath();
          c.arc(popX, popY, rad, a0, a0 + s.span * (1 - k * 0.5));
          c.stroke();
        }
        c.restore();
        // the sludge rains down: drops fly out, fall back into the pool and make rings there
        for (const d of burstDrops) {
          const disc = d.vy * d.vy - 2 * G * (popY + d.y0 - ground.y);
          const landT = disc > 0 ? (-d.vy + Math.sqrt(disc)) / G : 0;
          if (pop < landT) {
            const x = popX + d.x0 + d.vx * pop;
            const y = popY + d.y0 + d.vy * pop + 0.5 * G * pop * pop;
            c.globalAlpha = power;
            c.fillStyle = "rgb(190,100,245)";
            c.beginPath();
            c.ellipse(x, y, d.size * 0.8, d.size * 1.3, 0, 0, 7);
            c.fill();
          } else {
            const lk = clamp((pop - landT) / 0.7);
            if (lk >= 1) continue;
            const lx = popX + d.x0 + d.vx * landT;
            if (Math.abs(lx - ground.x) > ground.halfWidth * 0.95) continue;
            c.globalAlpha = (1 - lk) * 0.8 * power;
            c.strokeStyle = "rgb(225,150,255)";
            c.lineWidth = 1.2;
            c.beginPath();
            c.ellipse(lx, ground.y + d.size, d.size * 1.5 + 14 * lk, (d.size * 1.5 + 14 * lk) * 0.18, 0, 0, 7);
            c.stroke();
          }
        }
        c.globalAlpha = 1;
        // a dense cloud of poison gas that blasts out of the bubble...
        const blast = clamp(pop / 0.9);
        const br = popR * (0.7 + 1.9 * (1 - (1 - blast) ** 3));
        const bg = c.createRadialGradient(popX, popY, 0, popX, popY, br);
        bg.addColorStop(0, `rgba(150,70,215,${0.6 * Math.exp(-pop * 1.4) * power})`);
        bg.addColorStop(0.6, `rgba(95,35,160,${0.4 * Math.exp(-pop * 1.4) * power})`);
        bg.addColorStop(1, "rgba(70,20,130,0)");
        c.fillStyle = bg;
        c.beginPath();
        c.arc(popX, popY, br, 0, 7);
        c.fill();
        // ...and billows out, drifts, and slowly sinks down over the pool
        for (const g of puffs) {
          const k = clamp(pop / g.life);
          if (k >= 1) continue;
          const out = 1 - (1 - Math.min(k * 2.2, 1)) ** 2;
          const gx = popX + Math.cos(g.a) * g.v * out * 1.4;
          const gy = popY + Math.sin(g.a) * g.v * out * 0.8 - g.rise * k + (ground.y - popY) * 0.3 * k * k;
          const gr = g.size * (0.6 + 1.1 * k);
          const gg = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
          const al = 0.5 * Math.min(k * 6, 1) * (1 - k) * power;
          gg.addColorStop(0, g.dark ? `rgba(70,22,120,${al})` : `rgba(165,80,235,${al})`);
          gg.addColorStop(1, "rgba(100,30,170,0)");
          c.fillStyle = gg;
          c.beginPath();
          c.arc(gx, gy, gr, 0, 7);
          c.fill();
        }
      }

      // Wisps of purple smoke that curl up round the Pokémon.
      {
        const sg = clamp((t - 0.5) / 0.8) * (1 - clamp((t - 10.6) / 1.8)) * power;
        if (sg > 0.01) {
          for (const m of smoke) {
            const k = (t * m.speed + m.ph) % 1;
            const x = ground.x + Math.cos(m.a) * m.r * ground.halfWidth * 0.9 + Math.sin(t * 0.9 + m.ph * 9) * 8;
            const y = ground.y - ground.height * 0.1 - k * ground.height * 0.85;
            const r = m.size * (0.7 + 0.8 * k);
            const sm = c.createRadialGradient(x, y, 0, x, y, r);
            sm.addColorStop(0, `rgba(135,65,200,${0.17 * Math.sin(k * Math.PI) * sg})`);
            sm.addColorStop(1, "rgba(100,40,170,0)");
            c.fillStyle = sm;
            c.beginPath();
            c.arc(x, y, r, 0, 7);
            c.fill();
          }
        }
      }

      // A poisonous smog hangs over the scene, darkest at the edges.
      softFlash(c, w, h, "55,10,85", 0.3 * smog, 0.3);

      // Clouds of gas rise out of the pool, swell and thin out.
      for (const gc of gas) {
        const age = (t - gc.born) / gc.life;
        if (age < 0 || age > 1) continue;
        const x = ground.x + gc.x * ground.halfWidth * Math.min(reach + 0.1, 1) + Math.sin(age * 4 + gc.sway) * 10;
        const y = ground.y - 6 - age * gc.rise;
        const r = gc.size * (0.5 + 0.9 * age);
        const al = Math.sin(age * Math.PI) * 0.2 * smog * clamp(reach * 2);
        const gg = c.createRadialGradient(x, y, 0, x, y, r);
        gg.addColorStop(0, `rgba(165,70,225,${al})`);
        gg.addColorStop(0.6, `rgba(110,40,175,${al * 0.5})`);
        gg.addColorStop(1, "rgba(90,30,150,0)");
        c.fillStyle = gg;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }

      // A sickly glow on the ground.
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(ground.x, ground.y);
      c.scale(1, 0.14);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, ground.halfWidth * 1.15);
      g.addColorStop(0, `rgba(190,80,255,${0.3 * power})`);
      g.addColorStop(1, "rgba(140,40,220,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, ground.halfWidth * 1.15, 0, 7);
      c.fill();
      c.restore();

      if (t > 0.1) {
        const img = getOoze()?.render(Math.round(w * quality), Math.round(h * quality), {
          t,
          reach,
          power,
          drain,
          ground: [ground.x * quality, ground.y * quality, ground.halfWidth * quality],
          height: waveHeight * quality,
        });
        if (img) c.drawImage(img, 0, 0, w, h);
      }

      // Globs of sludge fly up in an arc and splash into the pool, with a ring and drops.
      for (const gl of globs) {
        const age = t - gl.born;
        if (age < 0 || age > gl.flight + 0.9) continue;
        const p = age / gl.flight;
        const lx = ground.x + gl.x1 * ground.halfWidth * reachAt(gl.born + gl.flight);
        if (p < 1) {
          const sx = ground.x + gl.x0 * ground.halfWidth * reachAt(gl.born);
          const x = sx + (lx - sx) * p;
          const y = ground.y - Math.sin(p * Math.PI) * gl.peak;
          // stretched along its flight, so it looks fast
          const vy = Math.cos(p * Math.PI);
          const stretch = 1 + Math.abs(vy) * 0.7;
          c.globalAlpha = power;
          c.fillStyle = "rgb(120,40,185)";
          c.strokeStyle = "rgb(215,140,255)";
          c.lineWidth = 1.2;
          c.beginPath();
          c.ellipse(x, y, gl.size * (2 - stretch * 0.5), gl.size * stretch, 0, 0, 7);
          c.fill();
          c.stroke();
          c.fillStyle = "rgb(250,225,255)";
          c.beginPath();
          c.arc(x - gl.size * 0.3, y - gl.size * 0.35, gl.size * 0.22, 0, 7);
          c.fill();
          continue;
        }
        const a = age - gl.flight; // seconds since the splash
        const ly = ground.y;
        for (let i = 0; i < 2; i++) {
          const k = clamp((a - i * 0.12) / 0.7);
          if (k <= 0 || k >= 1) continue;
          c.globalAlpha = (1 - k) * 0.85 * power;
          c.strokeStyle = "rgb(225,150,255)";
          c.lineWidth = 1.4;
          c.beginPath();
          c.ellipse(lx, ly, (4 + 20 * k) * (1 + i * 0.4), (4 + 20 * k) * FLAT * 1.6 * (1 + i * 0.4), 0, 0, 7);
          c.stroke();
        }
        c.fillStyle = "rgb(205,110,245)";
        for (const d of gl.drops) {
          if (a > 0.6) break;
          c.globalAlpha = (1 - a / 0.6) * power;
          c.beginPath();
          c.arc(lx + Math.cos(d.a) * d.v * a * 0.6, ly - Math.sin(d.a) * d.v * a + 260 * a * a * 0.5, d.size, 0, 7);
          c.fill();
        }
      }
      c.globalAlpha = 1;

      // Specks of sludge and foam spin into the drain.
      if (drain > 0.02 && reach > 0.02) {
        c.fillStyle = "rgb(235,190,255)";
        for (const s of swirl) {
          const spin = s.a + drain * 9 * s.speed * (1.4 - s.r);
          const rad = s.r * reach * (1 - drain ** 2 * 0.6);
          c.globalAlpha = Math.min(drain * 3, 1) * clamp(reach * 4) * 0.8 * power;
          c.beginPath();
          c.ellipse(
            ground.x + Math.cos(spin) * rad * ground.halfWidth,
            ground.y + Math.sin(spin) * rad * ground.halfWidth * FLAT,
            s.size,
            s.size * 0.6,
            0,
            0,
            7,
          );
          c.fill();
        }
        c.globalAlpha = 1;
      }

      // Drops thrown up at the front of the wave.
      c.fillStyle = "rgb(205,110,245)";
      for (const d of drops) {
        const age = t - d.born;
        if (age < 0 || age > 1) continue;
        const front = Math.min(reachAt(d.born), 0.95);
        const x = ground.x + d.side * (ground.halfWidth * front + d.vx * age);
        const y = ground.y - waveHeight * 0.5 - d.vy * age + 300 * age * age * 0.5;
        c.globalAlpha = (1 - age) * power * clamp(reach * 3);
        c.beginPath();
        c.ellipse(x, y, d.size * 0.8, d.size * 1.2, 0, 0, 7);
        c.fill();
      }

      // Bubbles: round, with a shine, and they pop at the top.
      for (const b of bubbles) {
        const age = (t - b.born) / b.life;
        if (age < 0 || age > 1) continue;
        const grow = Math.min(age * 4, 1);
        const x = ground.x + b.x * ground.halfWidth * Math.min(reach, 1) + Math.sin(age * 8 + b.wobble) * 5;
        const y = ground.y - age * b.rise;
        const r = b.size * grow;
        if (age > 0.9) {
          // the pop: a thin ring that spreads
          c.globalAlpha = (1 - age) * 10 * power * clamp(reach * 3);
          c.strokeStyle = "rgb(230,170,255)";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x, y, r * (1 + (age - 0.9) * 14), 0, 7);
          c.stroke();
          continue;
        }
        c.globalAlpha = 0.85 * power * clamp(reach * 3);
        c.fillStyle = "rgba(120,40,190,0.55)";
        c.strokeStyle = "rgb(225,150,255)";
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
        c.stroke();
        c.fillStyle = "rgb(250,225,255)";
        c.beginPath();
        c.arc(x - r * 0.35, y - r * 0.35, Math.max(r * 0.25, 0.8), 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;

      // the gas of the burst reaches beyond the canvas: it fades out at the edges so no square shows
      if (t > POP) featherEdges(c, w, h, w * 0.18, h * 0.14);

      if (t > 0.2 && t < 0.25) navigator.vibrate?.(20);
    };
  },
};

export default poison;
