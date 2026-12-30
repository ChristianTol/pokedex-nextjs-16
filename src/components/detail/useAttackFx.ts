"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import type { Fx } from "@/lib/fx/engine";
import type { AttackType } from "@/lib/fx/types";

/** How often the attack plays by itself on a desktop. */
const AUTO_PLAY_MS = 15_000;

/** How long after opening, or after choosing a form, the first attack starts. */
const START_DELAY_MS = 1000;

const REDUCED_MOTION ="(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * The attack animation of the detail window: draws it on a canvas over the
 * hologram. The animation code is only fetched at the first tap, and it
 * stops when another Pokémon is chosen or the window closes.
 */
export function useAttackFx({
  canvasRef,
  stageRef,
  spriteRef,
  beamRef,
  types,
  resetKey,
  playKey,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  spriteRef: RefObject<HTMLElement | null>;
  beamRef: RefObject<HTMLElement | null>;
  /** The attacks this Pokémon has, one per type that has an animation. */
  types: readonly AttackType[];
  /** Another value stops a running attack. */
  resetKey: unknown;
  /**
   * An attack of the first type starts a second after this value changes (the
   * window opens, another form is chosen). Null: not ready yet.
   */
  playKey: string | null;
}) {
  // Which attack is playing now (null: none).
  const [playingType, setPlayingType] = useState<AttackType | null>(null);
  // The attack that played last: a tap on the Pokémon plays it again.
  const lastRef = useRef<AttackType | null>(null);
  // A string, so the hooks below do not start over for every new array.
  const typesKey = types.join(",");
  const fxRef = useRef<Fx | null>(null);
  // Goes up on every stop, so an attack that is still loading does not start.
  const runRef = useRef(0);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  useEffect(() => {
    return () => {
      // A counter, not a DOM node: the latest value is what is wanted.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      runRef.current++;
      fxRef.current?.cancel();
      fxRef.current = null;
      lastRef.current = null;
      setPlayingType(null);
    };
  }, [resetKey, typesKey]);

  /** Plays an attack: the given one, or else the one that played last. */
  const attack = useCallback(async (requested?: AttackType) => {
    const canvas = canvasRef.current;
    const type =
      requested ?? lastRef.current ?? (typesKey.split(",")[0] as AttackType | "");
    if (!canvas || !type) return;
    // Another attack was chosen while one was playing: that one stops.
    fxRef.current?.cancel();
    fxRef.current = null;
    lastRef.current = type;
    const run = ++runRef.current;
    setPlayingType(type);
    try {
      const { createFX } = await import("@/lib/fx/engine");
      if (run !== runRef.current) return;
      // The disc under the Pokémon (the ring of the hologram, see `.dex-scanner`),
      // in pixels of the canvas.
      const stage = stageRef.current;
      let ground = null;
      if (stage) {
        const c = canvas.getBoundingClientRect();
        const s = stage.getBoundingClientRect();
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        ground = {
          x: s.left - c.left + s.width / 2,
          // The ring is 0.9rem high and its foot is 0.7rem above the bottom.
          y: s.bottom - c.top - 1.15 * rem,
          halfWidth: s.width * 0.42,
          // The flames stay low, about halfway up the Pokémon.
          height: (s.height - 1.15 * rem) * 0.5,
        };
      }
      const fx = createFX(canvas, {
        stage,
        sprite: spriteRef.current,
        beam: beamRef.current,
        ground,
      });
      fxRef.current = fx;
      await fx.play(type);
    } catch {
      // The animation is a bonus; a failure leaves the window as it was.
    } finally {
      if (run === runRef.current) {
        fxRef.current = null;
        setPlayingType(null);
      }
    }
  }, [canvasRef, stageRef, spriteRef, beamRef, typesKey]);

  const available = typesKey !== "" && !reducedMotion;

  // Opening the window or choosing another form plays the attack of the first
  // type after a short pause, once per Pokémon and form.
  const startedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!available || playKey === null || startedRef.current === playKey) return;
    const id = window.setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      startedRef.current = playKey;
      void attack(typesKey.split(",")[0] as AttackType);
    }, START_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [available, attack, playKey, typesKey]);

  // On a desktop (mouse, not touch) the attack plays by itself now and then,
  // and with two types it alternates between them. Phones only play it on a
  // tap, to keep them cool and the battery full.
  useEffect(() => {
    if (!available) return;
    const list = typesKey.split(",") as AttackType[];
    const desktop = window.matchMedia("(hover: hover) and (pointer: fine)");
    const id = window.setInterval(() => {
      if (!desktop.matches || document.visibilityState !== "visible") return;
      if (fxRef.current) return; // one is still playing
      const last = lastRef.current;
      const next = last === null ? list[0] : list[(list.indexOf(last) + 1) % list.length];
      void attack(next);
    }, AUTO_PLAY_MS);
    return () => window.clearInterval(id);
    // Starts over for another Pokémon, so it never plays right after a switch.
  }, [available, attack, typesKey, resetKey]);

  return { attack, playing: playingType !== null, playingType, available };

}
