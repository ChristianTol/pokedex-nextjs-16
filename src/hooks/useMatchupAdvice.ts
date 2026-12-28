"use client";

import { useMemo, useState } from "react";
import type {
  MatchupAdvice,
  MatchupAdviceRequest,
} from "@/lib/ai/matchup-advice";
import { useAdviceRequest } from "./useAdviceRequest";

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
  const onChange = saved?.onChange;
  const sink = useMemo(() => {
    const keep = onChange ?? setLocal;
    return { clear: () => keep(null), set: keep };
  }, [onChange]);
  const state = useAdviceRequest<MatchupAdviceRequest, MatchupAdvice>(
    "/api/ai/matchup-advice",
    sink,
  );
  return { advice, ...state };
}
