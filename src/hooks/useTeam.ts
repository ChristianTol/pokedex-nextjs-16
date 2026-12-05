"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createPersistedStore } from "@/lib/persisted-store";
import {
  addToTeam,
  parseTeam,
  removeFromTeam,
  replaceInTeam,
  serializeTeam,
  type Team,
} from "@/lib/pokedex/team";

const store = createPersistedStore<Team>({
  key: "pokedex:team",
  empty: [],
  parse: parseTeam,
  serialize: serializeTeam,
});

/** The team (species ids) persisted in localStorage; empty during server rendering. */
export function useTeam() {
  const team = useSyncExternalStore(
    store.subscribe,
    store.read,
    () => store.empty,
  );
  const add = useCallback(
    (id: number) => store.write(addToTeam(store.read(), id)),
    [],
  );
  const remove = useCallback(
    (id: number) => store.write(removeFromTeam(store.read(), id)),
    [],
  );
  const replace = useCallback(
    (removeId: number, addId: number) =>
      store.write(replaceInTeam(store.read(), removeId, addId)),
    [],
  );
  const setTeam = useCallback(
    (ids: readonly number[]) =>
      store.write(parseTeam(serializeTeam(ids))),
    [],
  );
  return { team, add, remove, replace, setTeam };
}
