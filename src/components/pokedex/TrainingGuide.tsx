import {
  useId,
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import { pickText } from "@/lib/i18n/languages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/format";
import { abilityDescriptionForGame } from "@/lib/pokedex/game-detail";
import { gameHasAbilities } from "@/lib/pokedex/games";
import { formNumberOf } from "@/lib/pkhex/forms";
import { pkhexGameOf } from "@/lib/pkhex/games";
import {
  trainingStatsForAdviceAtLevel,
  type TrainingAdvice,
} from "@/lib/pokedex/training-advice";
import {
  adviceWithBuild,
  buildInventory,
  DEFAULT_BUILD_LEVEL,
  makeBuildKey,
  parseBuildKey,
  newBuildSlot,
  type BuildEntry,
  resolveBuild,
  suggestedBuildValues,
  type BuildValues,
  type SavedBuild,
} from "@/lib/pokedex/saved-builds";
import {
  defaultBuildKind,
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
import { BuildStatsPanel } from "./BuildStatsPanel";
import { FieldHeader, SELECT_CLASS } from "./BuildField";
import { BuildMoves, buildMovesOf } from "./BuildMoves";
import { TrainingNatureField } from "./TrainingNatureField";
import {
  toggleTrainingValueMode,
  type TrainingValueMode,
} from "./training-value-mode";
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
import {
} from "./TrainingStatEditor";

/** Re-exported for the places that used to import them from here. */
export { trainingNatureGroups } from "./TrainingNatureField";
export {
  toggleTrainingValueMode,
  type TrainingValueMode,
} from "./training-value-mode";
export { TrainingLevelStops } from "./TrainingLevelStops";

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
  valueMode: TrainingValueMode;
  onToggleValues: () => void;
}) {
  const { language, t } = useLanguage();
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
            <TrainingNatureField
              kind={kind}
              nature={advice.nature}
              suggestedNature={recommended?.nature}
              onChange={(nature) => updateBuild({ nature })}
            />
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
          <BuildStatsPanel
            advice={advice}
            level={level}
            onChangeLevel={changeLevel}
            valueMode={valueMode}
            onToggleValues={onToggleValues}
            calculatedStats={calculatedStats}
            evValues={evValues}
            ivValues={ivValues}
            statDelta={statDelta}
            onChangeBuild={updateBuild}
            onResetStats={resetBuild}
          />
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
