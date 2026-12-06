"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { fetchAdvice } from "@/lib/ai/advice-client";
import type { AdviceStep } from "@/lib/ai/progress";
import type {
  FullTeamAdvice,
  TeamAdvice,
  TeamAdviceRequest,
} from "@/lib/ai/team-advice";
import { createPersistedStore } from "@/lib/persisted-store";

export type AdviceStore<T> = ReturnType<typeof createPersistedStore<T | null>>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPokemonList = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      isRecord(item) &&
      typeof item.id === "number" &&
      typeof item.name === "string" &&
      Array.isArray(item.types),
  );

const isTeamAdvice = (value: unknown): value is TeamAdvice =>
  isRecord(value) &&
  typeof value.verdict === "string" &&
  isPokemonList(value.suggestions) &&
  Array.isArray(value.tips);

const isFullTeamAdvice = (value: unknown): value is FullTeamAdvice =>
  isRecord(value) &&
  typeof value.verdict === "string" &&
  isPokemonList(value.members) &&
  Array.isArray(value.weaknesses) &&
  Array.isArray(value.gaps) &&
  Array.isArray(value.tips);

/** Advice kept in localStorage; stored data that does not fit is dropped. */
function adviceStore<T>(
  key: string,
  valid: (value: unknown) => value is T,
): AdviceStore<T> {
  return createPersistedStore<T | null>({
    key,
    empty: null,
    parse: (raw) => {
      if (!raw) return null;
      try {
        const value: unknown = JSON.parse(raw);
        return valid(value) ? value : null;
      } catch {
        return null;
      }
    },
    serialize: (value) => JSON.stringify(value),
  });
}

/** The last advice on the team, kept across reloads. */
export const teamAdviceStore = adviceStore("pokedex:team-advice", isTeamAdvice);
/** The last suggested full team, kept across reloads. */
export const fullTeamAdviceStore = adviceStore(
  "pokedex:full-team-advice",
  isFullTeamAdvice,
);

/**
 * Asks the server for advice on the team; one request at a time. The answer
 * is kept in `store` until the user dismisses it or asks again.
 */
export function useTeamAdvice<T>(store: AdviceStore<T>) {
  const advice = useSyncExternalStore(
    store.subscribe,
    store.read,
    () => store.empty,
  );
  const [status, setStatus] = useState<{
    loading: boolean;
    failed: boolean;
    step: AdviceStep | null;
  }>({ loading: false, failed: false, step: null });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const request = useCallback(
    (body: TeamAdviceRequest) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      store.write(null);
      setStatus({ loading: true, failed: false, step: null });
      fetchAdvice<T>("/api/ai/team-advice", body, current.signal, (step) => {
        if (!current.signal.aborted) setStatus((state) => ({ ...state, step }));
      })
        .then((result) => {
          if (current.signal.aborted) return;
          store.write(result);
          setStatus({ loading: false, failed: false, step: null });
        })
        .catch(() => {
          if (!current.signal.aborted) {
            setStatus({ loading: false, failed: true, step: null });
          }
        });
    },
    [store],
  );

  const dismiss = useCallback(() => {
    controller.current?.abort();
    store.write(null);
    setStatus({ loading: false, failed: false, step: null });
  }, [store]);

  return { advice, ...status, request, dismiss };
}
