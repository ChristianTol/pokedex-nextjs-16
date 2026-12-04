"use client";

import { useEffect, useState } from "react";

// One request for the whole page; a failed one is tried again next time.
let pending: Promise<boolean> | null = null;

function loadAvailability() {
  pending ??= fetch("/api/ai/status")
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<{ available: boolean }>;
    })
    .then(({ available }) => available)
    .catch(() => {
      pending = null;
      return false;
    });
  return pending;
}

/** Whether the server can answer AI requests; false until it is known. */
export function useAiAvailable(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadAvailability().then((value) => {
      if (!cancelled) setAvailable(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return available;
}
