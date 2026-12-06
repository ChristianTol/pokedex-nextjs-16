"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BuildAdvice, BuildAdviceRequest } from "@/lib/ai/build-advice";

export type BuildAdviceState = {
  advice: BuildAdvice | null;
  loading: boolean;
  failed: boolean;
};

/** Asks the server for a build proposal; one request at a time. */
export function useBuildAdvice() {
  const [state, setState] = useState<BuildAdviceState>({
    advice: null,
    loading: false,
    failed: false,
  });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  /** `onResult` is called with the proposal once it has arrived. */
  const request = useCallback(
    (body: BuildAdviceRequest, onResult?: (advice: BuildAdvice) => void) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ advice: null, loading: true, failed: false });
    fetch("/api/ai/build-advice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: current.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<BuildAdvice>;
      })
      .then((advice) => {
        if (!current.signal.aborted) {
          setState({ advice, loading: false, failed: false });
          onResult?.(advice);
        }
      })
      .catch(() => {
        if (!current.signal.aborted) {
          setState({ advice: null, loading: false, failed: true });
        }
      });
    },
    [],
  );

  const dismiss = useCallback(() => {
    controller.current?.abort();
    setState({ advice: null, loading: false, failed: false });
  }, []);

  return { ...state, request, dismiss };
}
