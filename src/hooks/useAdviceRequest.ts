"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAdvice } from "@/lib/ai/advice-client";
import type { AdviceStep } from "@/lib/ai/progress";

export type AdviceStatus = {
  loading: boolean;
  failed: boolean;
  /** What the server reports it is doing; null before the first report. */
  step: AdviceStep | null;
};

const IDLE: AdviceStatus = { loading: false, failed: false, step: null };

/** Where an answer is kept; the hook only tells it what happened. */
export type AdviceSink<T> = {
  /** A request starts or is dismissed: the old answer is gone. */
  clear: () => void;
  /** The answer has arrived. */
  set: (advice: T) => void;
};

/**
 * Posts to an advice route; one request at a time (a new request or a
 * dismiss aborts the one in flight). Keeping the answer is up to `sink`.
 * `onResult` of `request` is called once the answer has arrived.
 */
export function useAdviceRequest<Req, Res>(
  url: string,
  sink: AdviceSink<Res>,
) {
  const [status, setStatus] = useState<AdviceStatus>(IDLE);
  const controller = useRef<AbortController | null>(null);
  // Always the latest sink, so `request` and `dismiss` can stay stable.
  const latest = useRef(sink);
  useEffect(() => {
    latest.current = sink;
  });

  useEffect(() => () => controller.current?.abort(), []);

  const request = useCallback(
    (body: Req, onResult?: (advice: Res) => void) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      latest.current.clear();
      setStatus({ loading: true, failed: false, step: null });
      fetchAdvice<Res>(url, body, current.signal, (step) => {
        if (!current.signal.aborted) setStatus((state) => ({ ...state, step }));
      })
        .then((advice) => {
          if (current.signal.aborted) return;
          latest.current.set(advice);
          setStatus(IDLE);
          onResult?.(advice);
        })
        .catch(() => {
          if (!current.signal.aborted) {
            setStatus({ loading: false, failed: true, step: null });
          }
        });
    },
    [url],
  );

  const dismiss = useCallback(() => {
    controller.current?.abort();
    latest.current.clear();
    setStatus(IDLE);
  }, []);

  return { ...status, request, dismiss };
}
