"use client";

import { useEffect, useState } from "react";
import type { PkhexRules } from "@/lib/pkhex/rules-client";

/**
 * Changes when the data the rules come from changes: the answers are cached for
 * a day by the browser, and an old answer would keep the old moves.
 */
const DATA_VERSION = "3";

/** Rules fetched so far by game and species; null is "there is no file for this". */
const cache = new Map<string, PkhexRules | null>();

/**
 * What a PKHeX file can hold for this species in this game, or null while it
 * loads and when no file can be made there (then nothing is limited).
 */
export function usePkhexRules(game: string | null, species: number, form = 0): PkhexRules | null {
  const key = `${game}:${species}:${form}`;
  const [, refresh] = useState(0);

  useEffect(() => {
    if (!game || cache.has(key)) return;
    let cancelled = false;
    fetch(`/api/pkhex/moves?${new URLSearchParams({ game, species: String(species), form: String(form), v: DATA_VERSION })}`)
      .then((response) => (response.ok ? (response.json() as Promise<PkhexRules>) : null))
      .catch(() => null)
      .then((rules) => {
        cache.set(key, rules);
        if (!cancelled) refresh((count) => count + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [game, species, form, key]);

  return cache.get(key) ?? null;
}
