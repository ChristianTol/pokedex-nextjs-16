"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/persisted-store";
import {
  parseTrainers,
  serializeTrainers,
  mergeTrainers,
  withTrainerChange,
  type Trainer,
  type Trainers,
} from "@/lib/pokedex/builds/trainer";

// Module-level store, so every component sees the same trainers.
const store = createPersistedStore<Trainers>({
  key: "pokedex:trainers",
  empty: {},
  parse: parseTrainers,
  serialize: serializeTrainers,
});

/** The optional trainer (OT, TID, SID) per game, persisted in localStorage. */
export function useTrainers() {
  const trainers = useSyncExternalStore(
    store.subscribe,
    store.read,
    () => store.empty,
  );
  const change = useCallback(
    (game: string, update: Trainer) =>
      store.write(withTrainerChange(store.read(), game, update)),
    [],
  );
  /** Adds the trainers of an exported file; returns how many were valid. */
  const importFile = useCallback((raw: string) => {
    const imported = parseTrainers(raw);
    const count = Object.keys(imported).length;
    if (count > 0) store.write(mergeTrainers(store.read(), imported));
    return count;
  }, []);
  return { trainers, change, importFile };
}
