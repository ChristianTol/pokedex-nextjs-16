"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/persisted-store";

const store = createPersistedStore<boolean>({
  key: "pokedex:pkhex-warning-accepted",
  empty: false,
  parse: (raw) => raw === "1",
  serialize: (value) => (value ? "1" : "0"),
});

/** Whether the warning about downloading generated Pokémon was accepted; remembered in localStorage. */
export function useDownloadWarning() {
  const accepted = useSyncExternalStore(
    store.subscribe,
    store.read,
    () => store.empty,
  );
  const accept = useCallback(() => store.write(true), []);
  return { accepted, accept };
}
