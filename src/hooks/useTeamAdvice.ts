"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TeamAdvice, TeamAdviceRequest } from "@/lib/ai/team-advice";

export type TeamAdviceState<T = TeamAdvice> = {
  advice: T | null;
  loading: boolean;
  failed: boolean;
};

/** Asks the server for advice on the team; one request at a time. */
export function useTeamAdvice<T = TeamAdvice>() {
  const [state, setState] = useState<TeamAdviceState<T>>({
    advice: null,
    loading: false,
    failed: false,
  });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const request = useCallback((body: TeamAdviceRequest) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ advice: null, loading: true, failed: false });
    fetch("/api/ai/team-advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: current.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<T>;
      })
      .then((advice) => {
        if (!current.signal.aborted) {
          setState({ advice, loading: false, failed: false });
        }
      })
      .catch(() => {
        if (!current.signal.aborted) {
          setState({ advice: null, loading: false, failed: true });
        }
      });
  }, []);

  const dismiss = useCallback(() => {
    controller.current?.abort();
    setState({ advice: null, loading: false, failed: false });
  }, []);

  return { ...state, request, dismiss };
}
