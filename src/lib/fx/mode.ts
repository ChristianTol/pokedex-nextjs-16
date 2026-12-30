/**
 * When the attack animations play:
 * - auto: by themselves (when the window opens, and now and then on a desktop) and on a tap;
 * - tap: only when you tap the Pokémon or a type;
 * - off: never.
 */
export type FxMode = "auto" | "tap" | "off";

export const FX_MODES: readonly FxMode[] = ["auto", "tap", "off"];

export const FX_MODE_KEY = "pokedex:fx-mode";

/** The stored mode; when nothing is stored yet, the given default (a phone starts on "tap"). */
export function parseFxMode(raw: string | null, fallback: FxMode = "auto"): FxMode {
  return FX_MODES.find((mode) => mode === raw) ?? fallback;
}

/** The next mode when the button is pressed. */
export function nextFxMode(mode: FxMode): FxMode {
  return FX_MODES[(FX_MODES.indexOf(mode) + 1) % FX_MODES.length];
}

/** How many times in a row the animation may play by itself without you doing anything. */
export const MAX_IDLE_PLAYS = 3;

/** Does the animation play by itself? A saved-data setting counts as "tap". */
export function playsByItself(mode: FxMode, saveData: boolean): boolean {
  return mode === "auto" && !saveData;
}
