"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MatchupAdvice,
  MatchupAdviceRequest,
} from "@/lib/ai/matchup-advice";

type Saved = {
  /** The analysis kept elsewhere (with the team); null when there is none. */
  advice: MatchupAdvice | null;
  onChange: (advice: MatchupAdvice | null) => void;
};

/**
 * Asks the server who of the team to send in against the opponents; one
 * request at a time. Without `saved` the answer is kept in memory only; with
 * it the answer is handed to `saved.onChange` and read back from
 * `saved.advice`.
 */
export function useMatchupAdvice(saved?: Saved) {
  const [local, setLocal] = useState<MatchupAdvice | null>(null);
  const advice = saved ? saved.advice : local;
  const onChange = useRef(saved?.onChange);
  useEffect(() => {
    onChange.current = saved?.onChange;
  });
  const setAdvice = useCallback((next: MatchupAdvice | null) => {
    if (onChange.current) onChange.current(next);
    else setLocal(next);
  }, []);

  const [status, setStatus] = useState({ loading: false, failed: false });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const request = useCallback(
    (body: MatchupAdviceRequest) => {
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
    },
    [setAdvice],
  );

  const dismiss = useCallback(() => {
    controller.current?.abort();
    setAdvice(null);
    setStatus({ loading: false, failed: false });
  }, [setAdvice]);

  return { advice, ...status, request, dismiss };
}
