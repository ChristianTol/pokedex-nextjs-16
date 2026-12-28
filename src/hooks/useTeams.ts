"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { MatchupAdvice } from "@/lib/ai/matchup-advice";
import { createPersistedStore } from "@/lib/persisted-store";
import type { TeamBuild } from "@/lib/pokedex/teams/team-build";
import {
  createTeam,
  duplicateTeam,
  mergeTeams,
  parseTeams,
  renamed,
  replaceMember,
  serializeTeams,
  setMembers,
  teamFromLegacy,
  updateTeam,
  withMatchupAdvice,
  withMember,
  withMemberBuild,
  withOpponents,
  withTeam,
  withoutMember,
  withoutTeam,
  type SavedTeam,
  type Teams,
} from "@/lib/pokedex/teams/teams";

const LEGACY_KEY = "pokedex:team";

/**
 * The one team from before there were several becomes the first team. The
 * old key is left alone; the new key takes over at the first change.
 */
function parse(raw: string | null): SavedTeam[] {
  if (raw) return parseTeams(raw);
  try {
    return teamFromLegacy(window.localStorage.getItem(LEGACY_KEY), "Team 1");
  } catch {
    return [];
  }
}

const store = createPersistedStore<Teams>({
  key: "pokedex:teams",
  empty: [],
  parse,
  serialize: serializeTeams,
});

const change = (apply: (teams: Teams) => Teams) =>
  store.write(apply(store.read()));

/** All saved teams, in localStorage; empty during server rendering. */
export function useTeams() {
  const teams = useSyncExternalStore(
    store.subscribe,
    store.read,
    () => store.empty,
  );

  /** Adds a team and returns its id; null at the limit. */
  const create = useCallback(
    (name: string, members: readonly number[] = []): string | null => {
      const current = store.read();
      const team = createTeam(current, name, members);
      const next = withTeam(current, team);
      if (next.length === current.length) return null;
      store.write(next);
      return team.id;
    },
    [],
  );
  const duplicate = useCallback((id: string, name: string): string | null => {
    const current = store.read();
    const copy = duplicateTeam(current, id, name);
    if (!copy) return null;
    const next = withTeam(current, copy);
    if (next.length === current.length) return null;
    store.write(next);
    return copy.id;
  }, []);
  const remove = useCallback(
    (id: string) => change((current) => withoutTeam(current, id)),
    [],
  );
  /** Adds teams from an exported file; returns how many were valid. */
  const importFile = useCallback((raw: string) => {
    const imported = parseTeams(raw);
    if (imported.length > 0) {
      change((current) => mergeTeams(current, imported));
    }
    return imported.length;
  }, []);

  return { teams, create, duplicate, remove, importFile };
}

/** Changes of one team; every change is saved straight away. */
export function useTeamActions(id: string) {
  const edit = useCallback(
    (apply: (team: SavedTeam) => SavedTeam) =>
      change((current) => updateTeam(current, id, apply)),
    [id],
  );
  return {
    rename: useCallback(
      (name: string) => edit((team) => renamed(team, name)),
      [edit],
    ),
    add: useCallback(
      (pokemon: number) => edit((team) => withMember(team, pokemon)),
      [edit],
    ),
    remove: useCallback(
      (pokemon: number) => edit((team) => withoutMember(team, pokemon)),
      [edit],
    ),
    replace: useCallback(
      (removeId: number, addId: number) =>
        edit((team) => replaceMember(team, removeId, addId)),
      [edit],
    ),
    setTeam: useCallback(
      (ids: readonly number[]) => edit((team) => setMembers(team, ids)),
      [edit],
    ),
    setBuild: useCallback(
      (pokemon: number, change: TeamBuild) =>
        edit((team) => withMemberBuild(team, pokemon, change)),
      [edit],
    ),
    setOpponents: useCallback(
      (opponents: readonly number[], opponentName?: string) =>
        edit((team) => withOpponents(team, opponents, opponentName)),
      [edit],
    ),
    setAdvice: useCallback(
      (advice: MatchupAdvice | null) =>
        edit((team) => withMatchupAdvice(team, advice)),
      [edit],
    ),
  };
}
