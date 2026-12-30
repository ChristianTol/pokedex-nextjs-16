"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/persisted-store";
import { FX_MODE_KEY, nextFxMode, parseFxMode, type FxMode } from "@/lib/fx/mode";

const store = createPersistedStore<FxMode>({
  key: FX_MODE_KEY,
  empty: "auto",
  // Nothing chosen yet: a phone (touch) starts on "tap", since it only plays on a tap anyway.
  parse: (raw) =>
    parseFxMode(raw, window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "auto" : "tap"),
  serialize: (mode) => mode,
});

/** When the attack animations play, persisted in localStorage. */
export function useFxMode() {
  const mode = useSyncExternalStore(store.subscribe, store.read, () => store.empty);
  const cycle = useCallback(() => store.write(nextFxMode(store.read())), []);
  return useMemo(() => ({ mode, cycle }), [mode, cycle]);
}
