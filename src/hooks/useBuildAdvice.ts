"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAdvice } from "@/lib/ai/advice-client";
import type { AdviceStep } from "@/lib/ai/progress";
import type { BuildAdvice, BuildAdviceRequest } from "@/lib/ai/build-advice";

export type BuildAdviceState = {
  advice: BuildAdvice | null;
  loading: boolean;
  failed: boolean;
  /** What the server reports it is doing; null before the first report. */
  step: AdviceStep | null;
};

/** Asks the server for a build proposal; one request at a time. */
export function useBuildAdvice() {
  const [state, setState] = useState<BuildAdviceState>({
    advice: null,
    loading: false,
    failed: false,
    step: null,
  });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  /** `onResult` is called with the proposal once it has arrived. */
  const request = useCallback(
    (body: BuildAdviceRequest, onResult?: (advice: BuildAdvice) => void) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setState({ advice: null, loading: true, failed: false, step: null });
      fetchAdvice<BuildAdvice>(
        "/api/ai/build-advice",
        body,
        current.signal,
        (step) => {
          if (!current.signal.aborted)
            setState((state) => ({ ...state, step }));
        },
      )
        .then((advice) => {
          if (!current.signal.aborted) {
            setState({ advice, loading: false, failed: false, step: null });
            onResult?.(advice);
          }
        })
        .catch(() => {
          if (!current.signal.aborted) {
            setState({
              advice: null,
              loading: false,
              failed: true,
              step: null,
            });
          }
        });
    },
    [],
  );

  const dismiss = useCallback(() => {
    controller.current?.abort();
    setState({ advice: null, loading: false, failed: false, step: null });
  }, []);

  return { ...state, request, dismiss };
}
