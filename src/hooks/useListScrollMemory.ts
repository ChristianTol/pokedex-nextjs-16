"use client";

import { useEffect, useRef } from "react";
import { withPokemon } from "@/lib/pokedex/list/filters";
import {
  SAVED_SCROLL_KEY,
  parseSavedScroll,
  restoresScroll,
  serializeSavedScroll,
  type SavedScroll,
} from "@/lib/pokedex/list/scroll-memory";

/** The filters in the url; what is read at the moment itself, as the hook may run before the page has caught up with the url. */
const listSearch = () => withPokemon(window.location.search, null);

/**
 * Keeps the place in the list in sessionStorage, so a refresh (or Back from
 * another page) brings you back to where you were. The page is loaded in
 * pages as you scroll, so the browser cannot do this itself: `onRestore`
 * gets the saved place and has to load that many pages and scroll there.
 * The place counts for the filters in the url (without the open Pokémon).
 */
export function useListScrollMemory({
  pages,
  restoring,
  onRestore,
}: {
  /** How many pages of the list are loaded now. */
  pages: number;
  /** A restore is under way; nothing is saved until it is done. */
  restoring: () => boolean;
  onRestore: (saved: SavedScroll) => void;
}) {
  const latest = useRef({ pages, restoring, onRestore });
  useEffect(() => {
    latest.current = { pages, restoring, onRestore };
  });

  useEffect(() => {
    // The browser would scroll to the old position in a list that is too short.
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (restoresScroll(navigation?.type)) {
      let saved: SavedScroll | null = null;
      try {
        saved = parseSavedScroll(
          window.sessionStorage.getItem(SAVED_SCROLL_KEY),
        );
      } catch {
        // storage unavailable: start at the top
      }
      if (saved && saved.search === listSearch()) {
        latest.current.onRestore(saved);
      }
    }

    const save = () => {
      const { pages, restoring } = latest.current;
      if (restoring()) return;
      try {
        window.sessionStorage.setItem(
          SAVED_SCROLL_KEY,
          serializeSavedScroll({
            search: listSearch(),
            scrollY: window.scrollY,
            pages,
          }),
        );
      } catch {
        // storage unavailable: nothing is kept
      }
    };
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 150);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onHide);
      window.history.scrollRestoration = previous;
    };
  }, []);
}
