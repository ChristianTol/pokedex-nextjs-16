"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/persisted-store";
import {
  mergeBuilds,
  parseSavedBuilds,
  serializeSavedBuilds,
  withBuildChange,
  withoutBuild,
  type BuildValues,
  type SavedBuild,
  type SavedBuilds,
} from "@/lib/pokedex/builds/saved-builds";

// Module-level store, so every component sees the same builds.
const store = createPersistedStore<SavedBuilds>({
  key: "pokedex:builds",
  empty: {},
  parse: parseSavedBuilds,
  serialize: serializeSavedBuilds,
});

/** Customised builds persisted in localStorage; empty during server rendering. */
export function useSavedBuilds() {
  const builds = useSyncExternalStore(
    store.subscribe,
    store.read,
    () => store.empty,
  );

  const save = useCallback(
    (key: string, change: SavedBuild, suggested: BuildValues | null) =>
      store.write(withBuildChange(store.read(), key, change, suggested)),
    [],
  );
  const remove = useCallback(
    (key: string) => store.write(withoutBuild(store.read(), key)),
    [],
  );

  /** Adds builds from an exported file; returns how many were valid. */
  const importFile = useCallback((raw: string) => {
    const imported = parseSavedBuilds(raw);
    const count = Object.keys(imported).length;
    if (count > 0) store.write(mergeBuilds(store.read(), imported));
    return count;
  }, []);

  return { builds, save, remove, importFile };
}
