"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAdvice } from "@/lib/ai/advice-client";
import type {
  CompareAdvice,
  CompareAdviceRequest,
} from "@/lib/ai/compare-advice";
import type { AdviceStep } from "@/lib/ai/progress";

/** Asks the server who wins a one-on-one; one request at a time. */
export function useCompareAdvice() {
  const [advice, setAdvice] = useState<CompareAdvice | null>(null);
  const [status, setStatus] = useState<{
    loading: boolean;
    failed: boolean;
    step: AdviceStep | null;
  }>({ loading: false, failed: false, step: null });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const request = useCallback((body: CompareAdviceRequest) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setAdvice(null);
    setStatus({ loading: true, failed: false, step: null });
    fetchAdvice<CompareAdvice>(
      "/api/ai/compare-advice",
      body,
      current.signal,
      (step) => {
        if (!current.signal.aborted) setStatus((state) => ({ ...state, step }));
      },
    )
      .then((result) => {
        if (current.signal.aborted) return;
        setAdvice(result);
        setStatus({ loading: false, failed: false, step: null });
      })
      .catch(() => {
        if (!current.signal.aborted) {
          setStatus({ loading: false, failed: true, step: null });
        }
      });
  }, []);

  const dismiss = useCallback(() => {
    controller.current?.abort();
    setAdvice(null);
    setStatus({ loading: false, failed: false, step: null });
  }, []);

  return { advice, ...status, request, dismiss };
}
