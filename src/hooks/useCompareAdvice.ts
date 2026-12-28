"use client";

import { useMemo, useState } from "react";
import type {
  CompareAdvice,
  CompareAdviceRequest,
} from "@/lib/ai/compare-advice";
import { useAdviceRequest } from "./useAdviceRequest";

/** Asks the server who wins a one-on-one; one request at a time. */
export function useCompareAdvice() {
  const [advice, setAdvice] = useState<CompareAdvice | null>(null);
  const sink = useMemo(
    () => ({ clear: () => setAdvice(null), set: setAdvice }),
    [],
  );
  const state = useAdviceRequest<CompareAdviceRequest, CompareAdvice>(
    "/api/ai/compare-advice",
    sink,
  );
  return { advice, ...state };
}
