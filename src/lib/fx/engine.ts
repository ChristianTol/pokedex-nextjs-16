import type { AttackType, FxEffect, FxParts } from "./types";

/** Every effect is its own chunk; it is only fetched when it is played. */
const EFFECTS: Record<AttackType, () => Promise<{ default: FxEffect }>> = {
  ghost: () => import("./ghost"),
  fire: () => import("./fire"),
  grass: () => import("./grass"),
  water: () => import("./water"),
  electric: () => import("./electric"),
  ice: () => import("./ice"),
  poison: () => import("./poison"),
  psychic: () => import("./psychic"),
  dark: () => import("./dark"),
  flying: () => import("./flying"),
  dragon: () => import("./dragon"),
  ground: () => import("./earth"),
  rock: () => import("./stone"),
  steel: () => import("./steel"),
  normal: () => import("./normal"),
  fighting: () => import("./fighting"),
  bug: () => import("./bug"),
  fairy: () => import("./fairy"),
};

export type Fx = {
  /** Plays the attack; resolves when it is over (or has been cancelled). */
  play(type: AttackType): Promise<void>;
  /** Stops the attack at the next frame and clears the canvas. */
  cancel(): void;
};

/** Draws the attack animations on `canvas`, one at a time. */
export function createFX(canvas: HTMLCanvasElement, parts: FxParts = {}, behindCanvas: HTMLCanvasElement | null = null): Fx {
  const ctx = canvas.getContext("2d");
  let cancel: (() => void) | null = null;

  return {
    async play(type) {
      if (!ctx || cancel) return;
      let cancelled = false;
      cancel = () => {
        cancelled = true;
      };

      let effect: FxEffect;
      try {
        effect = (await EFFECTS[type]()).default;
      } catch {
        cancel = null;
        return;
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (cancelled || w === 0 || h === 0) {
        cancel = null;
        return;
      }

      // Phones get a smaller canvas: less memory, less heat.
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      // The layer behind the Pokémon, for the effects that use it: the same size.
      const back = effect.behind && behindCanvas ? behindCanvas : null;
      const backCtx = back?.getContext("2d") ?? null;
      if (back) {
        back.width = canvas.width;
        back.height = canvas.height;
      }
      const draw = effect.create(w, h, { ...parts, behind: backCtx });

      return new Promise<void>((resolve) => {
        let start: number | undefined;
        const finish = () => {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          // Hand the canvas back: it takes no memory while nothing plays.
          canvas.width = canvas.height = 0;
          if (back) back.width = back.height = 0;
          if (parts.sprite) {
            parts.sprite.style.scale = "";
            parts.sprite.style.filter = "";
            parts.sprite.style.translate = "";
            parts.sprite.style.rotate = "";
          }
          effect.dispose?.();
          cancel = null;
          resolve();
        };
        const frame = (now: number) => {
          start ??= now;
          const t = (now - start) / 1000 / (effect.pace ?? 1);
          if (cancelled || t >= effect.duration) {
            finish();
            return;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);
          if (backCtx) {
            backCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            backCtx.clearRect(0, 0, w, h);
          }
          draw(ctx, t);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    },
    cancel() {
      cancel?.();
    },
  };
}
