"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useFavorites } from "@/hooks/useFavorites";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetail } from "@/hooks/usePokemonDetail";
import { usePokemonFormSprites } from "@/hooks/usePokemonFormSprites";
import { usePokemonMoves } from "@/hooks/usePokemonMoves";
import { pickText, type LocalizedText } from "@/lib/i18n/languages";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import { makeFavoriteKey } from "@/lib/pokedex/list/favorites";
import { artworkUrl, formatName } from "@/lib/pokedex/shared/format";
import {
  descriptionForGame,
  detailForGame,
  hasSpriteToggle,
  spriteForGameOrLatest,
} from "@/lib/pokedex/detail/game-detail";
import { formatGame } from "@/lib/pokedex/shared/games";
import { hudStyle, typeBackground } from "@/lib/pokedex/types/type-colors";
import { CryButton } from "./CryButton";
import { FormPicker } from "./FormPicker";
import { DetailTabs, type DetailTab } from "./DetailTabs";
import { CARD, PokemonDetails } from "./PokemonDetails";
import {
  CrySkeleton,
  DetailsSkeleton,
  FormPickerSkeleton,
  IntroSkeleton,
  TitleSkeleton,
} from "./PokemonSkeleton";
import type { Neighbor } from "./NeighborButton";
import { PokemonArtwork } from "./PokemonArtwork";
import { PokemonModalToolbar } from "./PokemonModalToolbar";
import { useAttackFx } from "./useAttackFx";
import { useFxMode } from "@/hooks/useFxMode";
import { attackTypesOf, type AttackType } from "@/lib/fx/types";
import { usePokemonModalKeyboard } from "./usePokemonModalKeyboard";
import { usePokemonModalMotion } from "./usePokemonModalMotion";
import { usePokemonModalSwipe } from "./usePokemonModalSwipe";
import { SegmentedToggle } from "@/components/shared/SegmentedToggle";
import { SparkleIcon } from "@/components/shared/SparkleIcon";
import { TypeBadge } from "@/components/types/TypeBadge";

/** The Pokémon before or after this one in the list. */
export type { Neighbor };

type Props = {
  entry: PokemonIndexEntry;
  /** Where the clicked card was; the window grows out of (and back into) it. */
  originRect: DOMRect | null;
  /** Called after the closing animation. */
  onClose: () => void;
  /** Switch the window to another Pokémon, e.g. from the evolution chain. */
  onSelectPokemon: (id: number) => void;
  previous: Neighbor | null;
  next: Neighbor | null;
  /** The types from the list, so the window is tinted before its data is in. */
  initialTypes?: string[];
  /** The names from the list, so the title is in your language at once. */
  initialNames?: LocalizedText;
  /** Species that are shown in their shiny colours. */
  shinyIds: ReadonlySet<number>;
  onToggleShiny: () => void;
  /** Turns shiny on or off for several species at once. */
  onSetShiny: (ids: readonly number[], on: boolean) => void;
  /**
   * Opens on this form and game and scrolls to the training advice, as when a
   * build card is opened. Only read when the window opens.
   */
  initialTarget?: { formId: number; game: string; buildKey?: string } | null;
};

export function PokemonModal({
  entry,
  originRect,
  onClose,
  onSelectPokemon,
  previous,
  next,
  initialTypes,
  initialNames,
  shinyIds,
  onToggleShiny,
  onSetShiny,
  initialTarget = null,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  // The hologram, for the attack animation of the Pokémon's type.
  const scannerRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const beamRef = useRef<HTMLDivElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxBackCanvasRef = useRef<HTMLCanvasElement>(null);
  const { language, t } = useLanguage();
  // The tab stays while you browse to other Pokémon; a build opens on training.
  const [tab, setTab] = useState<DetailTab>(
    initialTarget ? "training" : "info",
  );
  // The chosen form belongs to one species; moving to another one resets it.
  const [formChoice, setFormChoice] = useState<{
    speciesId: number;
    formId: number;
  } | null>(
    initialTarget
      ? { speciesId: entry.id, formId: initialTarget.formId }
      : null,
  );
  if (formChoice && formChoice.speciesId !== entry.id) setFormChoice(null);
  const formId = formChoice?.formId ?? null;
  const { detail, loading, failed, retry } = usePokemonDetail(entry.id, formId);
  const {
    sprites: formSprites,
    loading: formDataLoading,
  } = usePokemonFormSprites(
    entry.id,
    detail?.forms ?? [],
  );
  // A regional form in the evolution chain opens that form, also on another species.
  const selectInChain = (id: number, regionalFormId?: number) => {
    if (regionalFormId !== undefined)
      setFormChoice({ speciesId: id, formId: regionalFormId });
    if (id !== entry.id) onSelectPokemon(id);
  };
  const currentFormId =
    formId ?? detail?.forms.find((form) => form.isDefault)?.id ?? null;

  // A form without shiny artwork is shown normally.
  const shiny = shinyIds.has(entry.id);
  const shinyOn = shiny && (!detail || detail.shinyArtwork !== null);

  // The game you picked stays while you browse, as long as the Pokémon on
  // screen has moves in it; otherwise its newest game is shown. Without moves
  // (e.g. Gigantamax) there are no games, so no history either.
  const [preferredGame, setPreferredGame] = useState<string | null>(
    initialTarget?.game ?? null,
  );
  const game =
    detail && preferredGame && detail.games.includes(preferredGame)
      ? preferredGame
      : (detail?.defaultGame ?? null);
  const moves = usePokemonMoves(entry.id, detail?.pokemonId ?? null, game);
  const shown = detail && game ? detailForGame(detail, game) : detail;
  const placeholders = !detail && !failed;

  // The heart belongs to the form on screen.
  const { keys: favoriteKeys, toggle: toggleFavorite } = useFavorites();
  const favoriteKey = makeFavoriteKey(
    entry.id,
    currentFormId,
    detail?.forms.find((form) => form.isDefault)?.id ?? null,
  );
  const isFavorite = favoriteKeys.includes(favoriteKey);

  const { requestClose, closingRef } = usePokemonModalMotion({
    panelRef,
    backdropRef,
    entryId: entry.id,
    originRect,
    onClose,
  });
  usePokemonModalKeyboard({
    panelRef,
    requestClose,
    previous,
    next,
    onSelectPokemon,
  });
  usePokemonModalSwipe({
    panelRef,
    closingRef,
    requestClose,
    previous,
    next,
    onSelectPokemon,
  });

  // A newly selected Pokémon starts at the top of the window.
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
    // A button that has just become disabled (the last neighbour) drops focus.
    const active = document.activeElement;
    if (
      !panelRef.current?.contains(active) ||
      (active instanceof HTMLButtonElement && active.disabled)
    ) {
      closeButtonRef.current?.focus();
    }
  }, [entry.id]);

  // Lock page scroll and hand focus back to the opener afterwards.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Lets the CSS pause the animations of the list behind the window.
    document.body.dataset.modalOpen = "true";
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      delete document.body.dataset.modalOpen;
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const gameSprite = detail
    ? spriteForGameOrLatest(detail.gameSprites, game, shinyOn)
    : null;
  const [showSprite, setShowSprite] = useState(true);
  const spriteView = showSprite && gameSprite !== null;
  const artwork =
    (shinyOn ? detail?.shinyArtwork : detail?.artwork) ??
    artworkUrl(entry.id, shinyOn);
  const showImageToggle = hasSpriteToggle(gameSprite, artwork);

  // The attack animations of the types that have one (tap a type to play it).
  const attackTypes = attackTypesOf(shown?.types ?? initialTypes);
  const fxMode = useFxMode();
  const attackFx = useAttackFx({
    canvasRef: fxCanvasRef,
    backCanvasRef: fxBackCanvasRef,
    stageRef: scannerRef,
    spriteRef: floatRef,
    beamRef,
    types: attackTypes,
    resetKey: entry.id,
    playKey: detail && !loading ? `${entry.id}:${currentFormId}` : null,
    mode: fxMode.mode,
  });

  const name =
    pickText(detail?.names ?? initialNames, language) ?? formatName(entry.name);
  const description =
    detail && game
      ? descriptionForGame(detail, game, language)
      : {
          text: pickText(detail?.descriptions, language),
          fromGame: null as string | null,
        };

  // Which picture to show: both options are visible at once. It sits in the
  // forms card, because it also decides how the forms and the chain look.
  const pictureToggle =
    showImageToggle && gameSprite ? (
      <SegmentedToggle
        compact
        options={[t("detail.labelArtwork"), t("detail.labelSprite")]}
        active={spriteView ? 1 : 0}
        onChange={(index) => setShowSprite(index === 1)}
      />
    ) : null;

  return createPortal(
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-0 sm:p-4 sm:backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={panelRef}
        data-training-modal-scroll
        role="dialog"
        aria-modal="true"
        aria-labelledby="pokemon-dialog-title"
        // The screen of the device is always dark, whatever the page theme is.
        className="dex-device relative h-full w-full max-w-3xl sm:h-[90vh] overflow-y-auto text-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:max-w-5xl"
        style={{
          background: typeBackground(shown?.types ?? initialTypes ?? []),
          // The glows, the hologram and the buttons take the colours of the types.
          ...hudStyle(shown?.types ?? initialTypes ?? []),
        }}
      >
        <div aria-hidden="true" className="dex-glass">
          <div className="dex-glass-pane">
            <div className="dex-ruler dex-ruler-top" />
          </div>
        </div>
        <PokemonModalToolbar
          entry={entry}
          previous={previous}
          next={next}
          onSelectPokemon={onSelectPokemon}
          placeholders={placeholders}
          game={game}
          games={detail?.games ?? []}
          onSelectGame={setPreferredGame}
          isFavorite={isFavorite}
          onToggleFavorite={() => toggleFavorite(favoriteKey)}
          closeButtonRef={closeButtonRef}
          onClose={requestClose}
          fxMode={!placeholders && attackFx.supported ? fxMode : null}
        />

        <div className="relative px-4 pb-6 pt-2 sm:px-8 sm:pb-8 sm:pt-6">
          <header className="mb-3 grid grid-cols-1 items-center justify-items-center gap-6 text-center sm:grid-cols-[auto_1fr_auto] sm:justify-items-start sm:gap-x-8 sm:text-left">
            <div className="flex flex-col items-center gap-2 sm:min-w-64">
              {/* A hologram: the picture hovers above the disc, in a faint beam. */}
              <div ref={scannerRef} className="dex-scanner">
                <div ref={beamRef} aria-hidden="true" className="dex-beam" />
                {/* What an attack draws behind the Pokémon (a second canvas, as big as the one in front). */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-14 z-0"
                >
                  <canvas ref={fxBackCanvasRef} className="size-full" />
                </div>
                <div ref={floatRef} className="dex-float">
                  <PokemonArtwork
                    placeholders={placeholders}
                    showSprite={showSprite}
                    spriteView={spriteView}
                    gameSprite={gameSprite}
                    artwork={artwork}
                    shiny={shinyOn}
                  />
                </div>
                {/* Tapping the Pokémon makes it attack (its type's animation). */}
                {!placeholders && attackFx.available && (
                  <button
                    type="button"
                    onClick={() => void attackFx.attack()}
                    disabled={attackFx.playing}
                    aria-label={t("detail.attack")}
                    className="absolute inset-0 z-[5] cursor-pointer rounded-xl disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-selected"
                  />
                )}
                {/* The attack animation is drawn here, a bit wider than the hologram. */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-14 z-10"
                >
                  <canvas ref={fxCanvasRef} className="size-full" />
                </div>
              </div>
            <div className="flex flex-wrap items-center justify-center gap-2 [&>button]:whitespace-nowrap">
              {placeholders && <CrySkeleton />}
              {detail?.cry && <CryButton key={detail.cry} url={detail.cry} />}
              {detail && detail.shinyArtwork !== null && (
                <button
                  type="button"
                  onClick={onToggleShiny}
                  aria-pressed={shinyOn}
                  className="dex-btn inline-flex items-center gap-1.5 px-3 py-1.5"
                >
                  <SparkleIcon />
                  {t("detail.shiny")}
                </button>
              )}
            </div>
            </div>
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <h2
                id="pokemon-dialog-title"
                className="font-[family-name:var(--font-display)] text-2xl font-bold uppercase tracking-wider [text-shadow:0_0_18px_color-mix(in_srgb,var(--hud)_45%,transparent)] sm:text-3xl"
              >
                {name}
              </h2>
              {/* Always there, so the types do not drop a line when it loads. */}
              {placeholders ? (
                <TitleSkeleton />
              ) : (
                <>
                  <p className="min-h-5 text-sm text-muted">
                    {pickText(detail?.genus, language)}
                  </p>
                  <div className="flex min-h-6 flex-wrap items-start justify-center gap-1.5 sm:justify-start">
                    {shown?.types.map((type) =>
                      attackFx.available &&
                      attackTypes.includes(type as AttackType) ? (
                        // A type with an animation: tapping it plays that attack.
                        <button
                          key={type}
                          type="button"
                          onClick={() => void attackFx.attack(type as AttackType)}
                          aria-pressed={attackFx.playingType === type}
                          className={`flex cursor-pointer rounded-md transition duration-200 hover:brightness-125 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-selected ${attackFx.playingType === type ? "ring-2 ring-white/70 brightness-125" : ""}`}
                        >
                          <TypeBadge type={type} />
                        </button>
                      ) : (
                        <TypeBadge key={type} type={type} />
                      ),
                    )}
                  </div>
                  {description.text && (
                    <div className="mt-1 max-w-prose text-sm text-muted">
                      <p className="leading-relaxed">{description.text}</p>
                      {description.fromGame && (
                        <p className="mt-1 text-xs">
                          {t("detail.descriptionFrom")}{" "}
                          {formatGame(description.fromGame, language)}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-60 sm:self-center lg:w-[22rem]">
              {detail && (
                <div className={`hidden min-w-0 sm:block ${CARD}`}>
                  <FormPicker
                    showShinyToggle={false}
                    viewToggle={pictureToggle}
                    speciesName={detail.speciesName}
                    forms={detail.forms}
                    sprites={formSprites}
                    formDataLoading={formDataLoading}
                    game={game}
                    showSprite={showSprite}
                    currentFormId={currentFormId ?? detail.pokemonId}
                    onSelect={(selected) =>
                      setFormChoice({ speciesId: entry.id, formId: selected })
                    }
                    shiny={detail.shinyArtwork !== null ? shinyOn : null}
                    onToggleShiny={onToggleShiny}
                  />
                </div>
              )}
              {placeholders && (
                <div className={`hidden min-w-0 sm:block ${CARD}`}>
                  <FormPickerSkeleton />
                </div>
              )}
            </div>
          </header>

          <div className="mb-3 grid grid-cols-[minmax(0,1fr)] gap-6">
            {detail && (
              <div className={`min-w-0 sm:hidden ${CARD}`}>
                <FormPicker
                  showShinyToggle={false}
                    viewToggle={pictureToggle}
                  speciesName={detail.speciesName}
                  forms={detail.forms}
                  sprites={formSprites}
                  formDataLoading={formDataLoading}
                  game={game}
                  showSprite={showSprite}
                  currentFormId={currentFormId ?? detail.pokemonId}
                  onSelect={(selected) =>
                    setFormChoice({ speciesId: entry.id, formId: selected })
                  }
                  shiny={detail.shinyArtwork !== null ? shinyOn : null}
                  onToggleShiny={onToggleShiny}
                />
              </div>
            )}
            {placeholders && <IntroSkeleton />}
          </div>

          <div
            data-training-modal-header
            className="sticky top-15 z-10 -mx-4 px-4 py-2 sm:-mx-8 sm:px-8"
          >
            <DetailTabs active={tab} onChange={setTab} />
          </div>

          {detail ? (
            <div
              aria-busy={loading}
              className={`pt-5 transition-opacity ${loading ? "opacity-70" : ""}`}
            >
              {failed && (
                <div
                  role="alert"
                  className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-sm"
                >
                  <span>{t("detail.error")}</span>
                  <button
                    type="button"
                    onClick={retry}
                    className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
                  >
                    {t("common.retry")}
                  </button>
                </div>
              )}
              <PokemonDetails
                detail={shown ?? detail}
                moves={moves}
                onSelectPokemon={selectInChain}
                shinyIds={shinyIds}
                onSetShiny={onSetShiny}
                game={game}
                showSprite={showSprite}
                tab={tab}
                initialBuildKey={initialTarget?.buildKey ?? null}
              />
            </div>
          ) : failed ? (
            <div role="alert" className="flex flex-col items-center gap-3 py-8">
              <p className="text-muted">{t("detail.error")}</p>
              <button
                type="button"
                onClick={retry}
                className="rounded-md bg-accent-solid px-4 py-2 font-medium text-white"
              >
                {t("common.retry")}
              </button>
            </div>
          ) : (
            <DetailsSkeleton tab={tab} />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
