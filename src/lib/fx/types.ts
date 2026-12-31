/** Types that have an attack animation. Light on purpose: the effects themselves are loaded on demand. */
export const ATTACK_TYPES = ["ghost", "fire", "grass", "water", "electric", "ice", "poison", "psychic", "dark", "flying", "dragon", "ground", "rock", "steel", "normal", "fighting", "bug", "fairy"] as const;

export type AttackType = (typeof ATTACK_TYPES)[number];

/** The attacks of a Pokémon: those of its types that have an animation, in order. */
export function attackTypesOf(types: readonly string[] | undefined): AttackType[] {
  return (types ?? []).flatMap((type) => ATTACK_TYPES.find((a) => a === type) ?? []);
}

/** The parts of the page an effect may move for a moment. */
export type FxParts = {
  /** Shakes on impact. */
  stage?: HTMLElement | null;
  /** Flickers on impact. */
  beam?: HTMLElement | null;
  /** Recoils when the attack is fired. */
  sprite?: HTMLElement | null;
  /**
   * The disc of the hologram the Pokémon stands on, in pixels of the canvas:
   * its middle, half its width, and how high the Pokémon stands above it.
   * Without it an effect uses a guess.
   */
  ground?: { x: number; y: number; halfWidth: number; height: number } | null;
  /**
   * A second layer that lies behind the Pokémon, the same size as the one in
   * front of it. Only there when the effect asks for it (`behind: true`).
   */
  behind?: CanvasRenderingContext2D | null;
};

export type FxEffect = {
  /** Seconds. */
  duration: number;
  /** Slow-motion factor: 1.3 plays the effect 30% slower. Default 1. */
  pace?: number;
  /** The effect also draws on a layer behind the Pokémon (`parts.behind`). */
  behind?: boolean;
  create(
    width: number,
    height: number,
    parts: FxParts,
  ): (ctx: CanvasRenderingContext2D, t: number) => void;
  /** Frees what the effect holds on to (e.g. a WebGL context). */
  dispose?(): void;
};
