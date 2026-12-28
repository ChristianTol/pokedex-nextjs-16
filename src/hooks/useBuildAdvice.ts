"use client";

import { useMemo, useState } from "react";
import type { BuildAdvice, BuildAdviceRequest } from "@/lib/ai/build-advice";
import { useAdviceRequest } from "./useAdviceRequest";

/** Asks the server for a build proposal; one request at a time. */
export function useBuildAdvice() {
  const [advice, setAdvice] = useState<BuildAdvice | null>(null);
  const sink = useMemo(
    () => ({ clear: () => setAdvice(null), set: setAdvice }),
    [],
  );
  const state = useAdviceRequest<BuildAdviceRequest, BuildAdvice>(
    "/api/ai/build-advice",
    sink,
  );
  return { advice, ...state };
}
