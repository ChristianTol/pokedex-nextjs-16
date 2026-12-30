"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { BuildPokemonSelect } from "@/components/training/BuildPokemonSelect";
import { BuildsTransfer } from "@/components/training/BuildsTransfer";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import { useShiny } from "@/hooks/useShiny";
import { useLanguage } from "@/hooks/useLanguage";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useListScrollMemory } from "@/hooks/useListScrollMemory";
import { usePokemonSummaries } from "@/hooks/usePokemonSummaries";
import { useUrlSearch } from "@/hooks/useUrlSearch";
import {
  hasLocalizedNames,
  pickText,
  type LocalizedText,
} from "@/lib/i18n/languages";
import type {
  PokemonIndexEntry,
  Region,
  TypeFilter,
} from "@/lib/pokeapi/index-list";
import {
  EMPTY_FILTERS,
  parseFilters,
  parsePokemonParam,
  serializeFilters,
  withPokemon,
  type Filters,
} from "@/lib/pokedex/list/filters";
import { formatName } from "@/lib/pokedex/shared/format";
import { formatGame } from "@/lib/pokedex/shared/games";
import { neighbors } from "@/lib/pokedex/list/neighbors";
import { queryPokedex, statSortOf, visibleCount } from "@/lib/pokedex/list/query";
import {
  ALL_BUILD_GAMES,
  buildsOfSpecies,
  gamesWithBuilds,
  resolveBuildGame,
  speciesWithBuilds,
} from "@/lib/pokedex/builds/saved-builds";
import {
  trackPosition,
  type ListPosition,
  type ListPositions,
} from "@/lib/pokedex/list/scroll-memory";
import { STATS_INDEX } from "@/lib/pokedex/list/stats-data";
import { Select } from "@/components/Select";
import { FilterBar } from "./FilterBar";
import { OffscreenGate } from "./OffscreenGate";
import { PokemonCard } from "./PokemonCard";
import { ScrollToTopButton } from "./ScrollToTopButton";
import { PokemonModal } from "@/components/detail/PokemonModal";
import { SavedBuildCard } from "@/components/training/SavedBuildCard";

type Props = {
  entries: PokemonIndexEntry[];
  types: TypeFilter[];
  regions: Region[];
};

const EAGER_CARD_COUNT = 5;

export function PokedexList({ entries, types, regions }: Props) {
  const { search, replace, push, close } = useUrlSearch();
  const { language, t } = useLanguage();
  const [pagesLoaded, setPagesLoaded] = useState(1);
  const { speciesIds: favoriteIds, toggleSpecies } = useFavorites();
  const { shinyIds, set: setShiny, toggle: toggleShiny } = useShiny();
  const { builds: savedBuilds } = useSavedBuilds();
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  // Set when a build card opens the window, so it opens on that form and game.
  const [openTarget, setOpenTarget] = useState<{
    formId: number;
    game: string;
    buildKey?: string;
  } | null>(null);

  const selected = useMemo(() => {
    const id = parsePokemonParam(search);
    return id === null
      ? null
      : (entries.find((entry) => entry.id === id) ?? null);
  }, [search, entries]);

  const filters = useMemo(
    () =>
      parseFilters(
        new URLSearchParams(search),
        types.map((type) => type.name),
        regions.map((region) => region.name),
      ),
    [search, types, regions],
  );

  const typeIds = useMemo(() => {
    const type = types.find((candidate) => candidate.name === filters.type);
    return type ? new Set(type.pokemonIds) : null;
  }, [types, filters.type]);
  const regionIds = useMemo(() => {
    const region = regions.find(
      (candidate) => candidate.name === filters.region,
    );
    return region ? new Set(region.pokemonIds) : null;
  }, [regions, filters.region]);

  // The game of the build list: the chosen one if it has builds, else all games.
  const buildGames = useMemo(() => gamesWithBuilds(savedBuilds), [savedBuilds]);
  const buildGame = resolveBuildGame(filters.buildGame, buildGames);
  const buildSpecies = useMemo(
    () => (filters.builds ? speciesWithBuilds(savedBuilds, buildGame) : null),
    [filters.builds, savedBuilds, buildGame],
  );
  const buildEntries = useMemo(
    () =>
      buildSpecies ? entries.filter((entry) => buildSpecies.has(entry.id)) : [],
    [entries, buildSpecies],
  );
  // The chosen Pokémon only counts while it still has a build in this game.
  const buildPokemon =
    buildSpecies && filters.buildPokemon && buildSpecies.has(filters.buildPokemon)
      ? filters.buildPokemon
      : null;
  const buildIds = useMemo(
    () => (buildPokemon ? new Set([buildPokemon]) : buildSpecies),
    [buildPokemon, buildSpecies],
  );

  // Names that have come in with the summaries, so the search can match them.
  // Kept in state because the results decide which summaries get loaded.
  const [loadedNames, setLoadedNames] = useState<Record<number, LocalizedText>>(
    {},
  );
  const searching = filters.search.trim() !== "";

  const results = useMemo(
    () =>
      queryPokedex(entries, {
        search: filters.search,
        typeIds,
        regionIds,
        favoriteIds: filters.favorites ? favoriteIds : null,
        shinyIds: filters.shiny ? shinyIds : null,
        buildIds,
        sort: filters.sort,
        special: filters.special,
        forms: filters.forms,
        stats: STATS_INDEX,
        names: searching ? loadedNames : undefined,
      }),
    [
      entries,
      filters.search,
      filters.sort,
      filters.favorites,
      filters.shiny,
      filters.special,
      filters.forms,
      typeIds,
      regionIds,
      favoriteIds,
      shinyIds,
      buildIds,
      searching,
      loadedNames,
    ],
  );

  // Sorting on a stat shows that stat on the cards, so the order is readable.
  const byStat = statSortOf(filters.sort);
  const statText = (id: number) => {
    const value = byStat && STATS_INDEX.get(id)?.[byStat.stat];
    return value === undefined || !byStat
      ? undefined
      : `${t(`stat.${byStat.stat}`)} ${value}`;
  };

  const visible = useMemo(
    () => results.slice(0, visibleCount(pagesLoaded)),
    [results, pagesLoaded],
  );
  const visibleIds = useMemo(() => visible.map((entry) => entry.id), [visible]);
  const hasMore = visible.length < results.length;

  // Prev/next walk the list as it was while the open Pokémon was in it, so
  // un-hearting a favorite (or opening a link the filters exclude) keeps them.
  const [browseList, setBrowseList] = useState(results);
  if (
    selected &&
    browseList !== results &&
    results.some((entry) => entry.id === selected.id)
  ) {
    setBrowseList(results);
  }
  const neighborEntries = useMemo(() => {
    const list = browseList.some((entry) => entry.id === selected?.id)
      ? browseList
      : entries;
    return neighbors(list, selected?.id ?? 0);
  }, [browseList, entries, selected]);

  // The Pokémon next to the open one are loaded too, so their names on the
  // prev/next buttons and their tint are ready when you step to them.
  const summaryIds = useMemo(
    () => [
      ...visibleIds,
      ...[neighborEntries.previous, neighborEntries.next].flatMap((entry) =>
        entry && !visibleIds.includes(entry.id) ? [entry.id] : [],
      ),
    ],
    [visibleIds, neighborEntries],
  );

  const { summaries, failed, retry } = usePokemonSummaries(
    summaryIds,
    hasLocalizedNames(language),
  );

  const unseen = Object.values(summaries).filter(
    (summary) => summary.names && loadedNames[summary.id] !== summary.names,
  );
  if (unseen.length > 0) {
    setLoadedNames({
      ...loadedNames,
      ...Object.fromEntries(
        unseen.map((summary) => [summary.id, summary.names as LocalizedText]),
      ),
    });
  }

  const around = useMemo(() => {
    const describe = (entry: PokemonIndexEntry | null) =>
      entry && {
        id: entry.id,
        name:
          pickText(summaries[entry.id]?.names, language) ??
          formatName(entry.name),
      };
    return {
      previous: describe(neighborEntries.previous),
      next: describe(neighborEntries.next),
    };
  }, [neighborEntries, summaries, language]);

  // Turning on the builds, favorites or shiny filter keeps the place in the
  // list, so turning it off again brings you back there instead of to the top.
  const remembered = useRef<ListPositions>({});
  // `search` is set when the place must only be restored for that list (a refresh).
  const pendingRestore = useRef<(ListPosition & { search?: string }) | null>(
    null,
  );
  useListScrollMemory({
    pages: pagesLoaded,
    restoring: () => pendingRestore.current !== null,
    onRestore: (saved) => {
      pendingRestore.current = {
        key: "",
        scrollY: saved.scrollY,
        pages: saved.pages,
        search: saved.search,
      };
      setPagesLoaded(saved.pages);
    },
  });
  const updateFilters = useCallback(
    (next: Partial<Filters>) => {
      const tracked = trackPosition(
        remembered.current,
        filters,
        next,
        window.scrollY,
        pagesLoaded,
      );
      remembered.current = tracked.remembered;
      const restore = tracked.restore;
      if (restore) {
        pendingRestore.current = restore;
        setPagesLoaded(restore.pages);
      } else {
        setPagesLoaded(1);
        // Otherwise the shrunken list leaves the sentinel in view and reloads.
        window.scrollTo({ top: 0 });
      }
      replace(
        withPokemon(
          serializeFilters({ ...filters, ...next }),
          selected?.id ?? null,
        ),
      );
    },
    [filters, pagesLoaded, replace, selected],
  );
  const openPokemon = useCallback(
    (
      entry: PokemonIndexEntry,
      rect: DOMRect,
      target: { formId: number; game: string; buildKey?: string } | null = null,
    ) => {
      setOriginRect(rect);
      setOpenTarget(target);
      push(withPokemon(search, entry.id));
    },
    [push, search],
  );
  // Replaces rather than pushes: the window stays one history entry, so Back
  // and the close button still leave it in a single step.
  const switchPokemon = useCallback(
    (id: number) => replace(withPokemon(search, id)),
    [replace, search],
  );
  const closePokemon = useCallback(
    () => close(withPokemon(search, null)),
    [close, search],
  );
  const toggleCardShiny = useCallback(
    (entry: PokemonIndexEntry) => toggleShiny(entry.id),
    [toggleShiny],
  );
  const toggleFavorite = useCallback(
    (entry: PokemonIndexEntry) => toggleSpecies(entry.id),
    [toggleSpecies],
  );
  const clearFilters = useCallback(
    () => updateFilters(EMPTY_FILTERS),
    [updateFilters],
  );

  // Scrolls back once the cards of the remembered place are on screen.
  useLayoutEffect(() => {
    const restore = pendingRestore.current;
    if (!restore) return;
    // After a refresh the filters of the url are only known a moment after the first render.
    if (restore.search !== undefined && withPokemon(search, null) !== restore.search) {
      return;
    }
    if (visible.length < Math.min(visibleCount(restore.pages), results.length)) {
      return;
    }
    pendingRestore.current = null;
    window.scrollTo({ top: restore.scrollY });
  });

  // New identity per page, so the observer re-fires if the sentinel stays in view.
  const loadMore = useCallback(
    () => setPagesLoaded(pagesLoaded + 1),
    [pagesLoaded],
  );
  const sentinelRef = useInfiniteScroll(loadMore, hasMore);

  return (
    <>
      <FilterBar
        filters={filters}
        types={types}
        regions={regions}
        resultCount={results.length}
        onChange={updateFilters}
        onClear={clearFilters}
      />
      {failed && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-muted px-4 py-3 text-sm"
        >
          <span>{t("list.summaryError")}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
          >
            {t("common.retry")}
          </button>
        </div>
      )}
      {filters.builds && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {buildGames.length > 0 && buildGame && (
            <Select
              aria-label={t("moves.game")}
              value={buildGame}
              onChange={(event) =>
                updateFilters({
                  buildGame:
                    event.target.value === ALL_BUILD_GAMES
                      ? null
                      : event.target.value,
                })
              }
            >
              <option value={ALL_BUILD_GAMES}>{t("build.allGames")}</option>
              {buildGames.map((game) => (
                <option key={game} value={game}>
                  {formatGame(game, language)}
                </option>
              ))}
            </Select>
          )}
          {buildEntries.length > 0 && (
            <BuildPokemonSelect
              entries={buildEntries}
              value={buildPokemon}
              onChange={(id) => updateFilters({ buildPokemon: id })}
            />
          )}
          <BuildsTransfer />
        </div>
      )}
      {results.length === 0 ? (
        <p className="py-16 text-center text-muted">
          {filters.favorites && favoriteIds.size === 0
            ? t("list.noFavorites")
            : filters.shiny && shinyIds.size === 0
              ? t("list.noShiny")
              : filters.builds && buildGames.length === 0
                ? t("list.noBuilds")
                : t("list.empty")}
        </p>
      ) : (
        <>
          <div
            className={
              filters.builds && buildGame
                ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
                : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5"
            }
          >
            {filters.builds && buildGame
              ? visible.flatMap((entry) =>
                  buildsOfSpecies(savedBuilds, entry.id, buildGame).map(
                    (builds) => (
                      <SavedBuildCard
                        key={`${entry.id}:${builds.formId}:${builds.game}`}
                        speciesId={entry.id}
                        builds={builds}
                        showGame={buildGame === ALL_BUILD_GAMES}
                        shiny={shinyIds.has(entry.id)}
                        onToggleShiny={() => toggleShiny(entry.id)}
                        onSelect={(rect, buildKey) =>
                          openPokemon(entry, rect, {
                            formId: builds.formId,
                            game: builds.game,
                            buildKey,
                          })
                        }
                      />
                    ),
                  ),
                )
              : visible.map((entry, index) => (
                  // Cards far off screen are swapped for an empty box of the
                  // same shape (3:4), to keep the memory of a long list low.
                  <OffscreenGate
                    key={entry.id}
                    placeholderClassName="aspect-[3/4]"
                  >
                    <PokemonCard
                      entry={entry}
                      eager={index < EAGER_CARD_COUNT}
                      types={summaries[entry.id]?.types}
                      names={summaries[entry.id]?.names}
                      typesLoading={!summaries[entry.id] && !failed}
                      nameLoading={
                        hasLocalizedNames(language) &&
                        !summaries[entry.id]?.names &&
                        !failed
                      }
                      onSelect={openPokemon}
                      favorite={favoriteIds.has(entry.id)}
                      onToggleFavorite={toggleFavorite}
                      shiny={shinyIds.has(entry.id)}
                      onToggleShiny={toggleCardShiny}
                      statText={statText(entry.id)}
                    />
                  </OffscreenGate>
                ))}
          </div>
          {/* Loading more happens ahead of the scroll position (see
              useInfiniteScroll), so there is nothing to show here until the end. */}
          <div
            ref={sentinelRef}
            role={hasMore ? undefined : "status"}
            className="py-8 text-center text-sm text-muted"
          >
            {hasMore ? null : t("list.end")}
          </div>
        </>
      )}
      <ScrollToTopButton hidden={selected !== null} />
      {selected && (
        <PokemonModal
          entry={selected}
          originRect={originRect}
          onClose={closePokemon}
          onSelectPokemon={switchPokemon}
          previous={around.previous}
          next={around.next}
          initialTypes={summaries[selected.id]?.types}
          initialNames={summaries[selected.id]?.names}
          initialTarget={openTarget}
          shinyIds={shinyIds}
          onToggleShiny={() => toggleShiny(selected.id)}
          onSetShiny={setShiny}
        />
      )}
    </>
  );
}
