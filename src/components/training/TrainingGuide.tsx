import {
  useState,
  type ReactNode,
} from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { gameHasAbilities } from "@/lib/pokedex/shared/games";
import { pkhexGameOf } from "@/lib/pkhex/games";
import {
  type TrainingAdvice,
} from "@/lib/pokedex/builds/training-advice";
import {
  buildFormIdOf,
  buildInventory,
  makeBuildKey,
  newBuildSlot,
  type BuildEntry,
  type SavedBuild,
} from "@/lib/pokedex/builds/saved-builds";
import {
  defaultBuildKind,
  trainingAdviceForKind,
  TRAINING_BUILD_KINDS,
  type TrainingBuildKind,
} from "@/lib/pokedex/builds/training-builds";
import {
  battleItemsForForms,
  battleItemsForGame,
  formForPickedItem,
  suggestedBattleItem,
} from "@/lib/pokedex/builds/battle-items";
import { useItemFormSwitch } from "@/hooks/useItemFormSwitch";
import { statDelta } from "@/lib/pokedex/builds/stat-delta";
import { useBuildValues } from "@/hooks/useBuildValues";
import {
  previousBuildComparison,
  suggestedAbilityName,
} from "@/lib/pokedex/builds/build-card";
import { AiBuildAdvisor } from "./AiBuildAdvisor";
import { BuildAbilityField } from "./BuildAbilityField";
import { BuildItemField } from "./BuildItemField";
import { BuildStatsPanel } from "./BuildStatsPanel";
import { FieldHeader } from "./BuildField";
import { BuildMoves, buildMovesOf } from "./BuildMoves";
import { TrainingNatureField } from "./TrainingNatureField";
import {
  toggleTrainingValueMode,
  type TrainingValueMode,
} from "./training-value-mode";
import { LegalBuildIndicator } from "./LegalBuildIndicator";
import { ResetBuildButton } from "./ResetBuildButton";
import {
  BuildActions,
  BuildInventory,
  BuildNameEditor,
  KIND_ICON,
  kindLabel,
} from "./BuildInventory";
import {
} from "@/components/training/stat-editor/TrainingStatEditor";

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
  const { t } = useLanguage();
  const {
    builds,
    save,
    suggested,
    current,
    level,
    changeLevel,
    moves,
    allowedAbilities,
    evValues,
    ivValues,
    updateBuild,
    resetStats,
    resetEverything,
    advice,
    calculatedStats,
  } = useBuildValues({
    recommended,
    detail,
    moves: allMoves,
    game,
    buildKey,
  });
  // While an AI build awaits keep or decline, the chart shows what it changed.
  const [pending, setPending] = useState<{
    previous: SavedBuild | undefined;
  } | null>(null);
  const previous =
    pending && suggested
      ? previousBuildComparison({
          previous: pending.previous,
          suggested,
          recommended,
          baseStats: detail.stats,
          level,
        })
      : null;
  // The AI only gets the items this form can hold; the list also has the items that switch form.
  const adviceItemOptions = battleItemsForGame(game, detail.name);
  const itemOptions = battleItemsForForms(game, detail.name, detail.forms);
  const suggestedItem = advice
    ? suggestedBattleItem(advice, detail, kind, game)
    : null;
  const { pendingItem, switchForm } = useItemFormSwitch({
    detail,
    returnKey,
    onSwitchForm,
    save,
    onFailed: (picked) =>
      updateBuild({ item: picked === suggestedItem ? undefined : picked }),
  });
  const item = pendingItem ?? current?.item ?? suggestedItem;
  const suggestedAbility = suggestedAbilityName(detail.abilities);
  const ability =
    detail.abilities.find((entry) => entry.name === current?.ability)?.name ??
    suggestedAbility;
  // The moves the file gets are the ones on screen.
  const exportMoves = advice
    ? (buildMovesOf(advice, detail, moves, game, kind, current?.moves)?.shown ?? null)
    : null;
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
        abilityOptions={allowedAbilities}
        saved={buildKey ? builds[buildKey] : undefined}
        onApply={updateBuild}
        onPendingChange={setPending}
      />
      {advice ? (
        // Fields on the left and the chart on the right once there is room.
        <div className="grid min-w-0 gap-5 @2xl:grid-cols-2 @2xl:items-start">
          <div className="flex min-w-0 flex-col gap-3">
            {detail.abilities.length > 0 && gameHasAbilities(game) && (
              <BuildAbilityField
                abilities={detail.abilities}
                game={game}
                ability={ability}
                suggestedAbility={suggestedAbility}
                onChange={(picked) => updateBuild({ ability: picked })}
              />
            )}
            {item && itemOptions.length > 0 && (
              <BuildItemField
                items={itemOptions}
                suggestedItem={suggestedItem}
                item={item}
                onReset={() => updateBuild({ item: undefined })}
                // The suggestion is not stored, so it keeps following the rules.
                onPick={(picked) => {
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
            statDelta={(stat) =>
              statDelta({
                stat,
                valueMode,
                advice,
                previousAdvice: previous?.advice ?? null,
                calculatedStats,
                previousStats: previous?.stats ?? null,
              })
            }
            onChangeBuild={updateBuild}
            onResetStats={resetStats}
          />
        </div>
      ) : (
        <p className="text-sm text-muted">{t("detail.noTrainingAdvice")}</p>
      )}
      {advice && game && pkhexGameOf(game) && (
        <div className="border-t border-hud-light/20 pt-3">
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
  // Forms that share a Pokémon (Arceus, Silvally) each have their own builds.
  const buildFormId = buildFormIdOf(detail);
  const [chosenKey, setChosenKey] = useState<string | null>(initialBuildKey);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  // The build of the normal form that an item (a Mega Stone, say) switched away from.
  const [returnKey, setReturnKey] = useState<string | null>(null);
  // Without a game nothing can be stored, so only the default suggestion shows.
  const entries: BuildEntry[] = game
    ? buildInventory(builds, detail.id, buildFormId, game, defaultKind)
    : [{ key: defaultKind, kind: defaultKind, slot: "" }];
  const selected =
    entries.find((entry) => entry.key === chosenKey) ?? entries[0];
  const nameOf = (entry: BuildEntry) =>
    entry.build?.name ?? kindLabel(entry.kind, t);
  const create = (name: string, kind: TrainingBuildKind) => {
    if (!game) return;
    const key = makeBuildKey(
      detail.id,
      buildFormId,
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
      <div className="dex-panel overflow-hidden rounded-xl border border-hud-light/25 bg-ink/20">
        <div className="border-b border-hud-light/20 bg-hud-light/5 p-3">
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
        <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.16em] text-accent">
          {t("detail.trainingAdviceMoreInfo")}
        </summary>
        <p className="mt-2">{t("detail.level100StatAssumptions")}</p>
        <p className="mt-2">{t("detail.trainingAdviceCaveat")}</p>
      </details>
    </div>
  );
}
