"use client";

import { useEffect, useState } from "react";
import type { BattleItemInfo } from "@/lib/pokeapi/items";

type Items = Record<string, BattleItemInfo>;

// Shared by every build; a failed load is tried again the next time.
const requests = new Map<string, Promise<Items>>();

function load(key: string, url: string): Promise<Items> {
  let request = requests.get(key);
  if (!request) {
    request = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<Items>;
      })
      .catch((error) => {
        requests.delete(key);
        throw error;
      });
    requests.set(key, request);
  }
  return request;
}

/**
 * The names and descriptions of the battle item list per slug, plus those of
 * `extra` (items outside the list, like a Mega stone); empty until loaded.
 */
export function useBattleItems(extra: readonly string[] = []): Items {
  const [items, setItems] = useState<Items>({});
  const extraKey = extra.join(",");
  useEffect(() => {
    let cancelled = false;
    const loads = [
      load("", "/api/items"),
      ...(extraKey
        ? extraKey
            .split(",")
            .map((slug) => load(slug, `/api/items?names=${slug}`))
        : []),
    ];
    // An item that is in the list loads twice at most; the answers merge.
    Promise.allSettled(loads).then((results) => {
      if (cancelled) return;
      setItems(
        Object.assign(
          {},
          ...results.flatMap((result) =>
            result.status === "fulfilled" ? [result.value] : [],
          ),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [extraKey]);
  return items;
}
