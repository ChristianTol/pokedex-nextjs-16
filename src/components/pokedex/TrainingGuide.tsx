import {
  useCallback,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type PointerEvent,
} from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import { pickText, type Language } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/format";
import { abilityDescriptionForGame } from "@/lib/pokedex/game-detail";
import { gameHasAbilities } from "@/lib/pokedex/games";
import { formNumberOf } from "@/lib/pkhex/forms";
import { pkhexGameOf } from "@/lib/pkhex/games";
import {
  natureStatEffect,
  RADAR_CHART_STAT_CEILING,
  trainingStatsForAdviceAtLevel,
  trainingEvsWithStatValue,
  maxTrainingEvForStat,
  totalTrainingEvs,
  MAX_TOTAL_EVS,
  TRAINING_STAT_ORDER,
  TRAINING_NATURES,
  type TrainingAdvice,
  type TrainingNature,
} from "@/lib/pokedex/training-advice";
import { learnableMoves } from "@/lib/pokedex/learnable-moves";
import {
  adviceWithBuild,
  buildInventory,
  DEFAULT_BUILD_LEVEL,
  makeBuildKey,
  parseBuildKey,
  MAX_BUILD_MOVES,
  newBuildSlot,
  type BuildEntry,
  resolveBuild,
  suggestedBuildValues,
  type BuildValues,
  type SavedBuild,
} from "@/lib/pokedex/saved-builds";
import {
  defaultBuildKind,
  suggestedMovesForBuild,
  trainingAdviceForKind,
  TRAINING_BUILD_KINDS,
  type TrainingBuildKind,
} from "@/lib/pokedex/training-builds";
import {
  battleItemsForForms,
  battleItemsForGame,
  formForPickedItem,
  suggestedBattleItem,
} from "@/lib/pokedex/battle-items";
import { AiBuildAdvisor } from "./AiBuildAdvisor";
import { usePkhexRules } from "@/hooks/usePkhexRules";
import { LegalBuildIndicator } from "./LegalBuildIndicator";
import { abilityAllowed, movesAllowedByRules } from "@/lib/pkhex/rules-client";
import { ResetBuildButton } from "./ResetBuildButton";
import { BattleItemSelect } from "./BattleItem";
import {
  BuildActions,
  BuildInventory,
  BuildNameEditor,
  KIND_ICON,
  kindLabel,
} from "./BuildInventory";
import { ClampedText } from "./ClampedText";
import { MoveChip } from "./MoveChip";
import { MovePicker } from "./MovePicker";
import { STAT_ACCENT_COLORS, STAT_COLORS, STAT_LABELS } from "./stat-style";
import { EvRadarChart } from "./EvRadarChart";
import {
  TrainingRangeInput,
  TrainingStatEditor,
  trainingRangeValueAtPointer,
} from "./TrainingStatEditor";

const natureLabelKey = (nature: TrainingNature) =>
  `nature.${nature}` satisfies MessageKey;

export function trainingNatureGroups(
  kind: TrainingBuildKind,
  language: Language,
  t: (key: MessageKey) => string,
) {
  const statOrder =
    kind === "speed-offensive" || kind === "speed-defensive"
      ? ["speed", "attack", "special-attack"]
      : kind === "offensive"
        ? ["attack", "special-attack", "speed"]
        : ["defense", "special-defense", "speed"];
  const collator = new Intl.Collator(language, { sensitivity: "base" });
  const sortByName = (natures: TrainingNature[]) =>
    natures.sort((first, second) =>
      collator.compare(t(natureLabelKey(first)), t(natureLabelKey(second))),
    );

  return [
    ...statOrder.map((stat) => ({
      stat,
      natures: sortByName(
        TRAINING_NATURES.filter(
          (nature) => natureStatEffect(nature).increasedStat === stat,
        ),
      ),
    })),
    {
      stat: "",
      natures: sortByName(
        TRAINING_NATURES.filter(
          (nature) => !natureStatEffect(nature).increasedStat,
        ),
      ),
    },
  ];
}

export type TrainingValueMode = "evs" | "stats" | "ivs";

export function toggleTrainingValueMode(
  mode: TrainingValueMode,
): TrainingValueMode {
  if (mode === "stats") return "evs";
  return mode === "evs" ? "ivs" : "stats";
}

const SELECT_CLASS =
  "h-9 w-full min-w-0 rounded-lg border border-border/50 bg-surface px-2 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** A field's label with a small reset icon that shows once it differs from the suggestion. */
function FieldHeader({
  label,
  htmlFor,
  resetLabel,
  onReset,
}: {
  label: string;
  htmlFor?: string;
  resetLabel: string;
  onReset?: () => void;
}) {
  const className =
    "text-[11px] font-medium uppercase tracking-wide text-muted";
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={className}>
          {label}
        </label>
      ) : (
        <p className={className}>{label}</p>
      )}
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          aria-label={resetLabel}
          title={resetLabel}
          className="inline-flex size-6 items-center justify-center rounded-md text-sm text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">↺</span>
        </button>
      )}
    </div>
  );
}

/**
 * The build's moves: the suggestion until the user changes one, after which
 * their own list (up to four learnable moves) is shown and saved.
 */
/**
 * The moves a build shows: the saved ones this game can still teach, else the
 * suggested ones. Null while the moves of this game are not (yet) known.
 */
function buildMovesOf(
  advice: TrainingAdvice,
  detail: PokemonDetail,
  moves: PokemonMovesState,
  game: string | null,
  kind: TrainingBuildKind,
  savedMoves: string[] | undefined,
) {
  if (!moves.data || moves.data.game !== game) return null;
  const learnable = learnableMoves(moves.data);
  const learnableByName = new Map(learnable.map((move) => [move.name, move]));
  const suggestions = suggestedMovesForBuild(
    advice,
    detail.stats,
    detail.types,
    moves.data,
    game,
    kind,
  );
  // Saved moves that this game cannot teach (anymore) are left out.
  const shown = savedMoves
    ? savedMoves.flatMap((name) => learnableByName.get(name) ?? [])
    : suggestions;
  return { learnable, shown };
}

function BuildMoves({
  advice,
  detail,
  moves,
  game,
  kind,
  savedMoves,
  onChangeMoves,
}: {
  advice: TrainingAdvice;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  kind: TrainingBuildKind;
  savedMoves: string[] | undefined;
  onChangeMoves: (moves: string[] | undefined) => void;
}) {
  const { t } = useLanguage();
  // The list of moves to add opens to the right of the moves.
  const anchorRef = useRef<HTMLDivElement>(null);

  if (moves.loading) {
    return (
      <p className="text-sm text-muted">{t("detail.suggestedMovesLoading")}</p>
    );
  }
  if (moves.failed) {
    return (
      <p className="text-sm text-muted">{t("detail.suggestedMovesError")}</p>
    );
  }

  const selection = buildMovesOf(advice, detail, moves, game, kind, savedMoves);
  if (!selection) {
    return <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>;
  }
  const { learnable, shown } = selection;
  const options = learnable.filter(
    (move) => !shown.some(({ name }) => name === move.name),
  );
  const change = (moveNames: string[]) => onChangeMoves(moveNames);

  if (shown.length === 0 && options.length === 0) {
    return <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>;
  }

  return (
    <div
      ref={anchorRef}
      data-pokemon-swipe-exempt
      className="flex flex-col items-start gap-2"
    >
      {shown.length === 0 && !savedMoves && (
        <p className="text-sm text-muted">{t("detail.noSuggestedMoves")}</p>
      )}
      <ul className="flex flex-wrap gap-2 text-sm">
        {shown.map((move) => (
          <MoveChip
            key={move.name}
            move={move}
            onRemove={() =>
              change(
                shown
                  .filter(({ name }) => name !== move.name)
                  .map(({ name }) => name),
              )
            }
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {shown.length < MAX_BUILD_MOVES && options.length > 0 && (
          <MovePicker
            anchorRef={anchorRef}
            moves={options}
            onPick={(picked) =>
              change([...shown.map(({ name }) => name), picked])
            }
          />
        )}
      </div>
    </div>
  );
}

function BuildCard({
  title,
  actions,
  icon,
  advice: recommended,
  detail,
  moves: allMoves,
  game,
  shiny,
  kind,
  buildKey,
  onSwitchForm,
  returnKey,
  showCalculatedStats,
  valueMode,
  onToggleValues,
}: {
  /** The build's name; an input while it is being renamed. */
  title: ReactNode;
  actions?: ReactNode;
  icon: string;
  advice: TrainingAdvice | null;
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  /** The Pokémon is shown shiny; the check for PKHeX is then of a shiny one. */
  shiny: boolean;
  kind: TrainingBuildKind;
  /** Where this build is stored; null while no game is chosen. */
  buildKey: string | null;
  /** Switches to the build of another form of the Pokémon (the item picked changed it); `remember` is the build to return to, null to forget it, undefined to keep it. */
  onSwitchForm?: (key: string, formId: number, remember: string | null | undefined) => void;
  /** The build of the normal form that was left for another form. */
  returnKey?: string | null;
  showCalculatedStats: boolean;
  valueMode: TrainingValueMode;
  onToggleValues: () => void;
}) {
  const { language, t } = useLanguage();
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };
  const natureGroups = trainingNatureGroups(kind, language, t);
  const { builds, save } = useSavedBuilds();
  const fieldId = useId();
  const suggested: BuildValues | null = recommended
    ? suggestedBuildValues(recommended)
    : null;
  // Saved fields win; every other field follows the suggestion.
  const current =
    suggested && buildKey ? resolveBuild(builds[buildKey], suggested) : null;
  // The level is part of the build; without a game nothing is stored, so it stays local.
  const [localLevel, setLocalLevel] = useState(DEFAULT_BUILD_LEVEL);
  const level = current ? current.level : localLevel;
  // Only moves and abilities a file for PKHeX can hold in this game are suggested and sent to the AI.
  const pkhexRules = usePkhexRules(game, detail.id, formNumberOf(detail.name, detail.id) ?? 0);
  const moves = allMoves.data
    ? { ...allMoves, data: movesAllowedByRules(allMoves.data, pkhexRules, level) }
    : allMoves;
  const adviceAbilities = detail.abilities
    .filter(({ name }) => abilityAllowed(pkhexRules, name))
    .map(({ name }) => name);
  const evValues = current?.evs ?? {};
  const ivValues = current?.ivs ?? {};
  const updateBuild = (change: SavedBuild) => {
    if (suggested && buildKey) save(buildKey, change, suggested);
  };
  // The item shown while the form it belongs to is loading.
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  // Picking an item can switch the Pokémon to another form (a Mega Stone, an
  // orb, a plate). Nothing is copied: the form's own build is selected, and
  // going back to the normal form selects the build that was left, with the
  // newly picked item. A form can share the Pokémon of another (Arceus's
  // plates), so the key of its builds is only known once it has loaded.
  const switchForm = (from: string, formId: number, picked: string) => {
    const parts = parseBuildKey(from);
    if (!parts || !onSwitchForm) return;
    const toNormal = detail.forms.find((form) => form.id === formId)?.isDefault;
    const fromNormal = detail.forms.find(
      (form) => form.name === detail.name,
    )?.isDefault;
    setPendingItem(picked);
    fetch(`/api/pokemon/${parts.speciesId}?form=${formId}`)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<PokemonDetail>;
      })
      .then((target) => {
        const back = returnKey ? parseBuildKey(returnKey) : null;
        const key =
          target.pokemonId === parts.formId
            ? from
            : back && back.formId === target.pokemonId
              ? (returnKey as string)
              : makeBuildKey(
                  parts.speciesId,
                  target.pokemonId,
                  parts.game,
                  defaultBuildKind(target.stats),
                );
        if (toNormal) save(key, { item: picked }, null);
        onSwitchForm(key, formId, toNormal ? null : fromNormal ? from : undefined);
      })
      .catch(() => {
        setPendingItem(null);
        updateBuild({ item: picked === suggestedItem ? undefined : picked });
      });
  };
  const changeLevel = (value: number) =>
    buildKey ? updateBuild({ level: value }) : setLocalLevel(value);
  const [editingStat, setEditingStat] = useState<string | null>(null);
  const [editingChart, setEditingChart] = useState<HTMLElement | null>(null);
  const [chartScale, setChartScale] = useState(1);
  const openStatEditor = useCallback(
    (stat: string, opener: HTMLButtonElement) => {
      setEditingChart(opener.closest<HTMLElement>("[data-ev-radar-chart]"));
      setChartScale(1);
      setEditingStat(stat);
    },
    [],
  );
  const closeStatEditor = useCallback(() => {
    setEditingChart(null);
    setChartScale(1);
    setEditingStat(null);
  }, []);
  const advice: TrainingAdvice | null =
    recommended && current
      ? adviceWithBuild(recommended, { nature: current.nature, evs: evValues })
      : null;
  const calculatedStats = advice
    ? trainingStatsForAdviceAtLevel(detail.stats, advice, level, ivValues)
    : null;
  // While an AI build awaits keep or decline, the chart shows what it changed.
  const [pending, setPending] = useState<{
    previous: SavedBuild | undefined;
  } | null>(null);
  const previousBuild =
    pending && suggested ? resolveBuild(pending.previous, suggested) : null;
  const previousAdvice =
    previousBuild && recommended
      ? adviceWithBuild(recommended, {
          nature: previousBuild.nature,
          evs: previousBuild.evs,
        })
      : null;
  const previousStats = previousAdvice
    ? trainingStatsForAdviceAtLevel(
        detail.stats,
        previousAdvice,
        level,
        previousBuild?.ivs ?? {},
      )
    : null;
  const statDelta = (stat: string): number | undefined => {
    if (!previousAdvice || valueMode === "ivs") return undefined;
    if (valueMode === "evs") {
      return (
        (advice?.evs.find((ev) => ev.stat === stat)?.value ?? 0) -
        (previousAdvice.evs.find((ev) => ev.stat === stat)?.value ?? 0)
      );
    }
    const now = calculatedStats?.[stat];
    const before = previousStats?.[stat];
    return typeof now === "number" && typeof before === "number"
      ? now - before
      : undefined;
  };
  // The AI only gets the items this form can hold; the list also has the items that switch form.
  const adviceItemOptions = battleItemsForGame(game, detail.name);
  const itemOptions = battleItemsForForms(game, detail.name, detail.forms);
  const suggestedItem = advice
    ? suggestedBattleItem(advice, detail, kind, game)
    : null;
  const item = pendingItem ?? current?.item ?? suggestedItem;
  const suggestedAbility =
    (detail.abilities.find((entry) => !entry.hidden) ?? detail.abilities[0])
      ?.name ?? null;
  const ability =
    detail.abilities.find((entry) => entry.name === current?.ability)?.name ??
    suggestedAbility;
  const abilityEntry = detail.abilities.find((entry) => entry.name === ability);
  const abilityDescription = abilityEntry
    ? abilityDescriptionForGame(abilityEntry, game, language)
    : null;
  // The moves the file gets are the ones on screen.
  const exportMoves = advice
    ? (buildMovesOf(advice, detail, moves, game, kind, current?.moves)?.shown ?? null)
    : null;
  // Resets nature, EVs and IVs; the moves have their own reset.
  const resetBuild = () =>
    updateBuild({ nature: undefined, evs: undefined, ivs: undefined });

  // Everything goes back to the suggestion, also for a form without advice (a
  // Mega), which has no suggested values to compare with. An extra build keeps
  // its name; a default build gets its own back, so nothing stays saved.
  const selectedIsDefault = !!buildKey && !parseBuildKey(buildKey)?.slot;
  const resetEverything = () =>
    buildKey &&
    save(
      buildKey,
      {
        nature: undefined,
        evs: undefined,
        ivs: undefined,
        moves: undefined,
        item: undefined,
        ability: undefined,
        level: undefined,
        ...(selectedIsDefault ? { name: undefined } : {}),
      },
      suggested,
    );

  return (
    <div className="flex min-w-0 flex-col gap-4 p-4">
      <AiBuildAdvisor
        title={title}
        actions={actions}
        trailing={
          buildKey && builds[buildKey] ? (
            <ResetBuildButton onReset={resetEverything} />
          ) : null
        }
        icon={icon}
        detail={detail}
        moves={moves}
        game={game}
        kind={kind}
        itemOptions={adviceItemOptions}
        suggestedItem={suggestedItem}
        suggestedAbility={suggestedAbility}
        abilityOptions={adviceAbilities}
        saved={buildKey ? builds[buildKey] : undefined}
        onApply={updateBuild}
        onPendingChange={setPending}
      />
      {advice ? (
        // Fields on the left and the chart on the right once there is room.
        <div className="grid min-w-0 gap-5 @2xl:grid-cols-2 @2xl:items-start">
          <div className="flex min-w-0 flex-col gap-3">
            {detail.abilities.length > 0 && gameHasAbilities(game) && (
              <div className="grid min-w-0 gap-1">
                <FieldHeader
                  label={t("detail.buildAbility")}
                  htmlFor={`${fieldId}-ability`}
                  resetLabel={t("detail.resetAbility")}
                  onReset={
                    ability !== suggestedAbility
                      ? () => updateBuild({ ability: undefined })
                      : undefined
                  }
                />
                <select
                  id={`${fieldId}-ability`}
                  value={ability ?? ""}
                  onChange={(event) =>
                    updateBuild({
                      ability:
                        event.target.value === suggestedAbility
                          ? undefined
                          : event.target.value,
                    })
                  }
                  className={SELECT_CLASS}
                >
                  {detail.abilities.map((entry) => (
                    <option key={entry.name} value={entry.name}>
                      {pickText(entry.names, language) ??
                        formatName(entry.name)}
                      {entry.hidden ? ` (${t("detail.hidden")})` : ""}
                    </option>
                  ))}
                </select>
                <ClampedText text={abilityDescription} />
              </div>
            )}
            {item && itemOptions.length > 0 && (
              <div className="grid min-w-0 gap-1">
                <FieldHeader
                  label={t("build.item")}
                  resetLabel={t("detail.resetItem")}
                  onReset={
                    item !== suggestedItem
                      ? () => updateBuild({ item: undefined })
                      : undefined
                  }
                />
                <BattleItemSelect
                  items={itemOptions}
                  suggested={suggestedItem}
                  value={item}
                  // The suggestion is not stored, so it keeps following the rules.
                  onChange={(picked) => {
                    const target = formForPickedItem(
                      detail.forms,
                      detail.name,
                      game,
                      picked,
                    );
                    if (target && buildKey && onSwitchForm) {
                      switchForm(buildKey, target.id, picked);
                      return;
                    }
                    updateBuild({
                      item: picked === suggestedItem ? undefined : picked,
                    });
                  }}
                />
              </div>
            )}
            <div className="grid gap-1">
              <FieldHeader
                label={t("build.nature")}
                htmlFor={`${fieldId}-nature`}
                resetLabel={t("detail.resetNature")}
                onReset={
                  advice.nature !== recommended?.nature
                    ? () => updateBuild({ nature: undefined })
                    : undefined
                }
              />
              <select
                aria-label={t("detail.chooseNature")}
                id={`${fieldId}-nature`}
                value={advice.nature}
                onChange={(event) =>
                  updateBuild({ nature: event.target.value as TrainingNature })
                }
                className={SELECT_CLASS}
              >
                {natureGroups.map(({ stat, natures }) => (
                  <optgroup
                    key={stat || "neutral"}
                    label={stat ? statLabel(stat) : t("detail.natureNeutral")}
                  >
                    {natures.map((option) => {
                      const effect = natureStatEffect(option);
                      return (
                        <option key={option} value={option}>
                          {t(natureLabelKey(option))}
                          {effect.increasedStat
                            ? ` (↑ ${statLabel(effect.increasedStat)}, ↓ ${statLabel(effect.decreasedStat)})`
                            : ""}
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <FieldHeader
                label={t("detail.suggestedMoves")}
                resetLabel={t("detail.resetMoves")}
                onReset={
                  current?.moves
                    ? () => updateBuild({ moves: undefined })
                    : undefined
                }
              />
              <BuildMoves
                advice={advice}
                detail={detail}
                moves={moves}
                game={game}
                kind={kind}
                savedMoves={current?.moves}
                onChangeMoves={(savedMoves) =>
                  updateBuild({ moves: savedMoves })
                }
              />
            </div>
          </div>
          <div className="min-w-0">
            <label className="mb-2 grid w-full gap-1 text-sm font-medium">
              <span className="flex items-center justify-between">
                <span>{t("detail.calculatedLevel")}</span>
                <span className="flex items-center gap-1">
                  <output aria-live="polite" className="tabular-nums">
                    {level}
                  </output>
                  {level !== DEFAULT_BUILD_LEVEL && (
                    <button
                      type="button"
                      onClick={() => changeLevel(DEFAULT_BUILD_LEVEL)}
                      aria-label={t("detail.resetLevel")}
                      title={t("detail.resetLevel")}
                      className="inline-flex size-6 items-center justify-center rounded-md text-sm text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span aria-hidden="true">↺</span>
                    </button>
                  )}
                </span>
              </span>
              <span
                data-pokemon-swipe-exempt
                className="relative block h-10 w-full touch-none"
              >
                <TrainingRangeInput
                  min={1}
                  max={100}
                  value={level}
                  ariaLabel={t("detail.calculatedLevel")}
                  onChange={changeLevel}
                  className="absolute inset-0 z-0 m-0 h-full w-full accent-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] dark:accent-[#6ee7b7] dark:focus-visible:outline-[#6ee7b7]"
                />
                <TrainingLevelStops
                  level={level}
                  onSelectLevel={changeLevel}
                  levelLabel={t("detail.calculatedLevel")}
                />
              </span>
            </label>
            <p className="mb-1 text-center text-xs font-medium text-muted">
              {valueMode === "ivs"
                ? t("detail.ivSpread")
                : showCalculatedStats
                  ? t("detail.level100Stats").replace("{level}", String(level))
                  : t("detail.evs")}
            </p>
            <EvRadarChart
              increasedStat={advice.increasedStat}
              decreasedStat={advice.decreasedStat}
              onSelectStat={openStatEditor}
              onToggle={onToggleValues}
              toggled={showCalculatedStats}
              toggleLabel={t(
                valueMode === "stats"
                  ? "detail.showEvValues"
                  : valueMode === "evs"
                    ? "detail.showIvValues"
                    : "detail.showLevel100Stats",
              )}
              editStatLabel={t("detail.editStat")}
              chartScale={editingStat ? chartScale : 1}
              stats={TRAINING_STAT_ORDER.map((stat) => ({
                stat,
                label: statLabel(stat),
                value:
                  valueMode === "ivs"
                    ? (ivValues[stat] ?? 31)
                    : showCalculatedStats
                      ? (calculatedStats?.[stat] ?? 0)
                      : (advice.evs.find((ev) => ev.stat === stat)?.value ?? 0),
                maxValue:
                  valueMode === "ivs"
                    ? 31
                    : showCalculatedStats
                      ? RADAR_CHART_STAT_CEILING
                      : undefined,
                displayValue:
                  valueMode === "ivs"
                    ? (ivValues[stat] ?? 31)
                    : showCalculatedStats
                      ? (calculatedStats?.[stat] ?? t("detail.unavailableStat"))
                      : undefined,
                delta: statDelta(stat),
                color: STAT_COLORS[stat] ?? "bg-accent",
              }))}
            />
            <p className="mx-auto mt-2 flex w-fit max-w-full items-start gap-1.5 text-left text-xs text-muted">
              <span
                aria-hidden="true"
                className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-semibold leading-none"
              >
                i
              </span>
              <span>{t("detail.chartHint")}</span>
            </p>
            {editingStat && (
              <TrainingStatEditor
                stat={editingStat}
                chartElement={editingChart}
                chartScale={chartScale}
                onChartScaleChange={setChartScale}
                statLabel={statLabel(editingStat)}
                statColor={STAT_COLORS[editingStat] ?? "bg-accent"}
                accentColor={STAT_ACCENT_COLORS[editingStat] ?? "#047857"}
                iv={ivValues[editingStat] ?? 31}
                ev={evValues[editingStat] ?? 0}
                maxEv={maxTrainingEvForStat(evValues, editingStat)}
                remainingEvs={Math.max(
                  0,
                  MAX_TOTAL_EVS - totalTrainingEvs(evValues),
                )}
                onChangeIv={(value) =>
                  updateBuild({ ivs: { ...ivValues, [editingStat]: value } })
                }
                onChangeEv={(value) =>
                  updateBuild({
                    evs: trainingEvsWithStatValue(evValues, editingStat, value),
                  })
                }
                onReset={resetBuild}
                onClose={closeStatEditor}
              />
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">{t("detail.noTrainingAdvice")}</p>
      )}
      {advice && game && pkhexGameOf(game) && (
        <div className="border-t border-border/50 pt-3">
          <LegalBuildIndicator
            moves={exportMoves?.map((move) => move.name) ?? null}
            build={{
              speciesId: detail.id,
              formId: detail.pokemonId,
              game,
              level,
              shiny,
              nature: advice.nature,
              evs: evValues,
              ivs: ivValues,
              ability,
            }}
          />
        </div>
      )}
    </div>
  );
}

const TRAINING_LEVEL_STOPS = [20, 40, 60, 80] as const;

export function TrainingLevelStops({
  level,
  onSelectLevel,
  levelLabel,
}: {
  level: number;
  onSelectLevel: (level: number) => void;
  levelLabel: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {TRAINING_LEVEL_STOPS.map((stop) => (
        <button
          key={stop}
          type="button"
          aria-label={`${levelLabel} ${stop}`}
          aria-pressed={level === stop}
          title={`${levelLabel} ${stop}`}
          onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onSelectLevel(stop);
          }}
          onPointerMove={(event: PointerEvent<HTMLButtonElement>) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;

            const bounds =
              event.currentTarget.parentElement?.getBoundingClientRect();
            if (!bounds) return;

            onSelectLevel(
              trainingRangeValueAtPointer(event.clientX, bounds, 1, 100),
            );
          }}
          onClick={(event: MouseEvent<HTMLButtonElement>) => {
            if (event.detail === 0) onSelectLevel(stop);
          }}
          style={{
            left: `calc(${((stop - 1) / 99) * 100}% + ${8 - ((stop - 1) / 99) * 16}px)`,
          }}
          className="group pointer-events-auto absolute top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] dark:focus-visible:outline-[#6ee7b7]"
        >
          <span
            aria-hidden="true"
            className={`rounded-full transition-transform group-hover:scale-125 group-focus-visible:scale-125 ${
              level === stop
                ? "size-3 border-2 border-[#047857] bg-[#047857] dark:border-[#6ee7b7] dark:bg-[#6ee7b7]"
                : "size-2 bg-border"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

/** Example nature, EV spread and moves for an offensive, a defensive and a speed build. */
export function TrainingGuide({
  detail,
  moves,
  game,
  initialBuildKey = null,
  shiny = false,
  onSelectForm,
}: {
  detail: PokemonDetail;
  moves: PokemonMovesState;
  game: string | null;
  /** The build to open on, as when a build card is opened. */
  initialBuildKey?: string | null;
  /** The Pokémon is shown shiny. */
  shiny?: boolean;
  /** Shows another form of the Pokémon, as when a Mega Stone is picked. */
  onSelectForm?: (formId: number) => void;
}) {
  const { t } = useLanguage();
  const [valueMode, setValueMode] = useState<TrainingValueMode>("stats");
  const showCalculatedStats = valueMode === "stats";
  const toggleValues = () =>
    setValueMode((current) => toggleTrainingValueMode(current));
  const adviceByKind = Object.fromEntries(
    TRAINING_BUILD_KINDS.map((kind) => [
      kind,
      trainingAdviceForKind(kind, detail.stats, game),
    ]),
  ) as Record<TrainingBuildKind, TrainingAdvice | null>;
  const { builds, save, remove } = useSavedBuilds();
  const defaultKind = defaultBuildKind(detail.stats);
  const [chosenKey, setChosenKey] = useState<string | null>(initialBuildKey);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  // The build of the normal form that an item (a Mega Stone, say) switched away from.
  const [returnKey, setReturnKey] = useState<string | null>(null);
  // Without a game nothing can be stored, so only the default suggestion shows.
  const entries: BuildEntry[] = game
    ? buildInventory(builds, detail.id, detail.pokemonId, game, defaultKind)
    : [{ key: defaultKind, kind: defaultKind, slot: "" }];
  const selected =
    entries.find((entry) => entry.key === chosenKey) ?? entries[0];
  const nameOf = (entry: BuildEntry) =>
    entry.build?.name ?? kindLabel(entry.kind, t);
  const create = (name: string, kind: TrainingBuildKind) => {
    if (!game) return;
    const key = makeBuildKey(
      detail.id,
      detail.pokemonId,
      game,
      kind,
      newBuildSlot(),
    );
    const count = entries.filter((entry) => entry.kind === kind).length + 1;
    save(
      key,
      { name: name || `${nameOf({ key: "", kind, slot: "" })} ${count}` },
      null,
    );
    setChosenKey(key);
    setRenamingKey(null);
  };
  const rename = (key: string, name: string) => {
    save(key, { name: name || undefined }, null);
    setRenamingKey(null);
  };
  const deleteBuild = (key: string) => {
    remove(key);
    setChosenKey(null);
    setRenamingKey(null);
  };

  if (TRAINING_BUILD_KINDS.every((kind) => !adviceByKind[kind])) {
    return <p className="text-sm text-muted">{t("detail.noTrainingAdvice")}</p>;
  }

  return (
    <div className="@container flex flex-col gap-4">
      <div className="overflow-hidden rounded-xl border border-border/50">
        <div className="border-b border-border/50 bg-surface-muted/40 p-3">
          <BuildInventory
            entries={entries}
            selectedKey={selected.key}
            nameOf={nameOf}
            editable={!!game}
            onSelect={(key) => {
              setChosenKey(key);
              setRenamingKey(null);
            }}
            onCreate={create}
          />
        </div>
        <BuildCard
          key={`${detail.pokemonId}:${detail.name}:${game ?? "no-game"}:${selected.key}`}
          title={
            renamingKey === selected.key ? (
              <BuildNameEditor
                initial={selected.build?.name ?? ""}
                required={!!selected.slot}
                onSave={(name) => rename(selected.key, name)}
                onCancel={() => setRenamingKey(null)}
              />
            ) : (
              nameOf(selected)
            )
          }
          actions={
            game && renamingKey !== selected.key ? (
              <BuildActions
                canDelete={!!selected.slot}
                name={nameOf(selected)}
                onRename={() => setRenamingKey(selected.key)}
                onDelete={() => deleteBuild(selected.key)}
              />
            ) : undefined
          }
          icon={KIND_ICON[selected.kind]}
          advice={adviceByKind[selected.kind]}
          detail={detail}
          moves={moves}
          game={game}
          shiny={shiny}
          kind={selected.kind}
          buildKey={game ? selected.key : null}
          returnKey={returnKey}
          onSwitchForm={
            onSelectForm
              ? (key, formId, remember) => {
                  setChosenKey(key);
                  if (remember !== undefined) setReturnKey(remember);
                  onSelectForm(formId);
                }
              : undefined
          }
          showCalculatedStats={showCalculatedStats}
          valueMode={valueMode}
          onToggleValues={toggleValues}
        />
      </div>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer font-medium">
          {t("detail.trainingAdviceMoreInfo")}
        </summary>
        <p className="mt-2">{t("detail.level100StatAssumptions")}</p>
        <p className="mt-2">{t("detail.trainingAdviceCaveat")}</p>
      </details>
    </div>
  );
}
