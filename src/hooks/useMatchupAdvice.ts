"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MatchupAdvice,
  MatchupAdviceRequest,
} from "@/lib/ai/matchup-advice";

/**
 * Asks the server who of the team to send in against the opponents; one
 * request at a time. The answer depends on the opponents just picked, so it
 * is kept in memory only.
 */
export function useMatchupAdvice() {
  const [advice, setAdvice] = useState<MatchupAdvice | null>(null);
  const [status, setStatus] = useState({ loading: false, failed: false });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const request = useCallback((body: MatchupAdviceRequest) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setAdvice(null);
    setStatus({ loading: true, failed: false });
    fetch("/api/ai/matchup-advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: current.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<MatchupAdvice>;
      })
      .then((result) => {
        if (current.signal.aborted) return;
        setAdvice(result);
        setStatus({ loading: false, failed: false });
      })
      .catch(() => {
        if (!current.signal.aborted) {
          setStatus({ loading: false, failed: true });
        }
      });
  }, []);

  const dismiss = useCallback(() => {
    controller.current?.abort();
    setAdvice(null);
    setStatus({ loading: false, failed: false });
  }, []);

  return { advice, ...status, request, dismiss };
}
