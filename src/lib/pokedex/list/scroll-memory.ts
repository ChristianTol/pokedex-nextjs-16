import { serializeFilters, type Filters } from "./filters";

/** The filters that show another view of the list: turning one on and off again should bring you back to where you were. */
export const REMEMBERED_FILTERS = ["builds", "favorites", "shiny"] as const;
export type RememberedFilter = (typeof REMEMBERED_FILTERS)[number];

/** Where the list was (and how much of it was loaded) before a filter was turned on. */
export type ListPosition = {
  /** The list without that filter; the place only counts for that same list. */
  key: string;
  scrollY: number;
  /** How many pages of the list were loaded. */
  pages: number;
};

export type ListPositions = Partial<Record<RememberedFilter, ListPosition>>;

/** Identifies the list as it is with `filter` turned off (and what belongs to it). */
export function listKeyWithout(
  filters: Filters,
  filter: RememberedFilter,
): string {
  return serializeFilters({
    ...filters,
    [filter]: false,
    ...(filter === "builds" ? { buildGame: null, buildPokemon: null } : {}),
  });
}

/**
 * Keeps track of where the list was when a filter is turned on, and says
 * where to go back to when it is turned off again. The place only counts if
 * it is the same list as before (no other filter has changed since);
 * otherwise `restore` is null and the list starts at the top.
 */
export function trackPosition(
  remembered: ListPositions,
  current: Filters,
  change: Partial<Filters>,
  scrollY: number,
  pages: number,
): { remembered: ListPositions; restore: ListPosition | null } {
  const next = { ...current, ...change };
  const positions = { ...remembered };
  let restore: ListPosition | null = null;
  for (const filter of REMEMBERED_FILTERS) {
    if (!current[filter] && change[filter] === true) {
      positions[filter] = {
        key: listKeyWithout(current, filter),
        scrollY,
        pages,
      };
    } else if (current[filter] && change[filter] === false) {
      const place = positions[filter];
      delete positions[filter];
      if (place && place.key === listKeyWithout(next, filter)) {
        restore ??= place;
      }
    }
  }
  return { remembered: positions, restore };
}

/** Scrolled this far (px) from the top before the button to go back up may show. */
export const SCROLL_TOP_AFTER = 600;
/** Movement (px) that counts as scrolling in a direction, so small jitters change nothing. */
const SCROLL_DIRECTION_STEP = 8;

/**
 * Whether the button to go back to the top shows. It stays out of the way
 * while reading down the list and appears when scrolling up, which is when
 * someone is heading back; near the top it is not needed.
 */
export function scrollTopButtonVisible(
  previousY: number,
  y: number,
  wasVisible: boolean,
): boolean {
  if (y < SCROLL_TOP_AFTER) return false;
  if (y < previousY - SCROLL_DIRECTION_STEP) return true;
  if (y > previousY + SCROLL_DIRECTION_STEP) return false;
  return wasVisible;
}
