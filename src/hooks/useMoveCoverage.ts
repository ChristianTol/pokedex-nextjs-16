"use client";

import { useEffect, useRef, useState } from "react";
import type { MoveCoverage } from "@/lib/pokeapi/move-coverage";

/** Loads what the learnable moves of each Pokémon hit, once per Pokémon. */
export function useMoveCoverage(ids: readonly number[]) {
  const [coverage, setCoverage] = useState<Record<number, MoveCoverage>>({});
  const requested = useRef(new Set<number>());

  useEffect(() => {
    for (const id of ids) {
      if (requested.current.has(id)) continue;
      requested.current.add(id);
      fetch(`/api/pokemon/${id}/move-coverage`)
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.json() as Promise<MoveCoverage>;
        })
        .then((result) =>
          setCoverage((previous) => ({ ...previous, [id]: result })),
        )
        // Without move data the Pokémon counts with its own types only.
        .catch(() => undefined);
    }
  }, [ids]);

  return coverage;
}
