import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, type Filters } from "@/lib/pokedex/list/filters";
import {
  SCROLL_TOP_AFTER,
  parseSavedScroll,
  restoresScroll,
  serializeSavedScroll,
  listKeyWithout,
  trackPosition,
  type ListPositions,
  scrollTopButtonVisible,
} from "@/lib/pokedex/list/scroll-memory";

const list: Filters = { ...EMPTY_FILTERS, type: "fire" };
const builds: Filters = { ...list, builds: true };

describe("listKeyWithout", () => {
  it("ignores the builds filter and what belongs to it", () => {
    expect(
      listKeyWithout({ ...builds, buildGame: "x", buildPokemon: 25 }, "builds"),
    ).toBe(listKeyWithout(list, "builds"));
  });

  it("differs when another filter differs", () => {
    expect(listKeyWithout({ ...list, search: "pika" }, "shiny")).not.toBe(
      listKeyWithout(list, "shiny"),
    );
  });
});

describe("trackPosition", () => {
  const track = (
    remembered: ListPositions,
    current: Filters,
    change: Partial<Filters>,
    y = 2400,
    pages = 4,
  ) => trackPosition(remembered, current, change, y, pages);

  for (const filter of ["builds", "favorites", "shiny"] as const) {
    it(`keeps the place when ${filter} turns on and goes back when it turns off`, () => {
      const on = track({}, list, { [filter]: true });
      expect(on.restore).toBeNull();
      expect(on.remembered[filter]).toEqual({
        key: listKeyWithout(list, filter),
        scrollY: 2400,
        pages: 4,
      });
      const off = track(on.remembered, { ...list, [filter]: true }, {
        [filter]: false,
      });
      expect(off.restore).toEqual(on.remembered[filter]);
      expect(off.remembered[filter]).toBeUndefined();
    });
  }

  it("also closes builds through the chip (builds off, game cleared)", () => {
    const on = track({}, list, { builds: true });
    const off = track(on.remembered, builds, { builds: false, buildGame: null });
    expect(off.restore).toEqual(on.remembered.builds);
  });

  it("starts at the top when another filter changed in between", () => {
    const on = track({}, list, { favorites: true });
    const off = track(on.remembered, { ...list, favorites: true, search: "pika" }, {
      favorites: false,
    });
    expect(off.restore).toBeNull();
    expect(off.remembered.favorites).toBeUndefined();
  });

  it("remembers a place per filter, so they can be undone one by one", () => {
    const first = track({}, list, { favorites: true }, 1000, 2);
    const withFav = { ...list, favorites: true };
    const second = track(first.remembered, withFav, { shiny: true }, 300, 1);
    const both = { ...withFav, shiny: true };
    const undoShiny = track(second.remembered, both, { shiny: false });
    expect(undoShiny.restore).toMatchObject({ scrollY: 300, pages: 1 });
    const undoFav = track(undoShiny.remembered, withFav, { favorites: false });
    expect(undoFav.restore).toMatchObject({ scrollY: 1000, pages: 2 });
  });

  it("does not go back to the top-level place when the filters are undone in the other order", () => {
    const first = track({}, list, { favorites: true }, 1000, 2);
    const withFav = { ...list, favorites: true };
    const second = track(first.remembered, withFav, { shiny: true }, 300, 1);
    const both = { ...withFav, shiny: true };
    expect(track(second.remembered, both, { favorites: false }).restore).toBeNull();
  });

  it("does nothing for other changes", () => {
    const result = track({}, list, { type: "water" });
    expect(result.restore).toBeNull();
    expect(result.remembered).toEqual({});
  });
});

describe("scrollTopButtonVisible", () => {
  const far = SCROLL_TOP_AFTER + 1000;

  it("shows when scrolling up far from the top", () => {
    expect(scrollTopButtonVisible(far, far - 50, false)).toBe(true);
  });

  it("hides when scrolling down", () => {
    expect(scrollTopButtonVisible(far, far + 50, true)).toBe(false);
  });

  it("hides near the top, also when scrolling up", () => {
    expect(scrollTopButtonVisible(700, SCROLL_TOP_AFTER - 1, true)).toBe(false);
  });

  it("keeps its state for tiny movements", () => {
    expect(scrollTopButtonVisible(far, far - 3, true)).toBe(true);
    expect(scrollTopButtonVisible(far, far + 3, false)).toBe(false);
  });
});

describe("saved scroll", () => {
  const saved = { search: "?type=fire&shiny=1", scrollY: 5230, pages: 6 };

  it("survives writing and reading", () => {
    expect(parseSavedScroll(serializeSavedScroll(saved))).toEqual(saved);
  });

  it("drops anything that does not fit", () => {
    expect(parseSavedScroll(null)).toBeNull();
    expect(parseSavedScroll("")).toBeNull();
    expect(parseSavedScroll("not json")).toBeNull();
    expect(parseSavedScroll("[]")).toBeNull();
    expect(parseSavedScroll(JSON.stringify({ ...saved, pages: 0 }))).toBeNull();
    expect(parseSavedScroll(JSON.stringify({ ...saved, pages: 1.5 }))).toBeNull();
    expect(parseSavedScroll(JSON.stringify({ ...saved, scrollY: -1 }))).toBeNull();
    expect(parseSavedScroll(JSON.stringify({ ...saved, search: 3 }))).toBeNull();
  });
});

describe("restoresScroll", () => {
  it("brings the place back after a refresh and Back/Forward only", () => {
    expect(restoresScroll("reload")).toBe(true);
    expect(restoresScroll("back_forward")).toBe(true);
    expect(restoresScroll("navigate")).toBe(false);
    expect(restoresScroll(undefined)).toBe(false);
  });
});
