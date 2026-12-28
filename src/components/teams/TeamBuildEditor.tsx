"use client";

import { useEffect, useRef, useState } from "react";
import { useAiAvailable } from "@/hooks/useAiAvailable";
import { useBattleItems } from "@/hooks/useBattleItems";
import { AdviceProgress } from "@/components/shared/AdviceProgress";
import { useBuildAdvice } from "@/hooks/useBuildAdvice";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetail } from "@/hooks/usePokemonDetail";
import { usePokemonMoves } from "@/hooks/usePokemonMoves";
import {
  AI_LANGUAGE_NAMES,
  adviceMovesOf,
  type BuildAdvice,
} from "@/lib/ai/build-advice";
import { pickText } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatName } from "@/lib/pokedex/shared/format";
import {
  battleItemsForForms,
  battleItemsForGame,
  formForPickedItem,
  formItem,
} from "@/lib/pokedex/builds/battle-items";
import { formatGame, gameHasAbilities } from "@/lib/pokedex/shared/games";
import { learnableMoves } from "@/lib/pokedex/builds/learnable-moves";
import {
  BUILD_STAT_ORDER,
  DEFAULT_NATURE,
  MAX_IV,
  MAX_TEAM_BUILD_MOVES,
  buildChangeFromAdvice,
  restoreChange,
  evOf,
  ivOf,
  teamBuildStats,
  type BuildStat,
  type TeamBuild,
} from "@/lib/pokedex/teams/team-build";
import {
  MAX_EV_PER_STAT,
  MAX_TOTAL_EVS,
  TRAINING_NATURES,
  maxTrainingEvForStat,
  natureStatEffect,
  totalTrainingEvs,
  trainingEvsWithStatValue,
  type TrainingNature,
} from "@/lib/pokedex/builds/training-advice";
import type { BuildAdviceKind } from "@/lib/pokedex/builds/training-builds";
import { MoveChip } from "@/components/shared/MoveChip";
import { MovePicker } from "@/components/shared/MovePicker";
import { SegmentedToggle } from "@/components/shared/SegmentedToggle";
import {
  NATURE_ARROW_CLASS,
  STAT_ACCENT_COLORS,
  STAT_COLORS,
  STAT_DELTA_CLASS,
  STAT_LABELS,
} from "@/components/shared/stat-style";

type Props = {
  /** Species id. */
  id: number;
  name: string;
  build: TeamBuild | undefined;
  onChange: (change: TeamBuild) => void;
  onClose: () => void;
};

const ADVICE_KIND_OPTIONS: {
  kind: BuildAdviceKind;
  icon: string;
  label: MessageKey[];
}[] = [
  { kind: "offensive", icon: "⚔️", label: ["build.offense"] },
  { kind: "defensive", icon: "🛡️", label: ["build.defense"] },
  { kind: "speed-offensive", icon: "⚡", label: ["build.speed", "build.offense"] },
  { kind: "speed-defensive", icon: "⚡", label: ["build.speed", "build.defense"] },
];

const LABEL =
  "grid min-w-0 gap-1 text-[11px] font-medium uppercase tracking-wide text-muted";
const SELECT =
  "h-9 w-full min-w-0 rounded-lg border border-border/50 bg-surface px-2 text-sm font-medium normal-case tracking-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const NUMBER =
  "h-8 w-full min-w-0 rounded-md border border-border/50 bg-surface px-1 text-right text-sm tabular-nums [appearance:textfield] focus-visible:outline-2 focus-visible:outline-selected [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
// Stat, EV slider, EV, IV, result; on a phone the slider gets a row of its own.
const ROW =
  "grid items-center gap-x-2 gap-y-1 grid-cols-[1fr_3rem_3rem_4.5rem] sm:grid-cols-[6.5rem_1fr_3rem_3rem_4.5rem]";

/**
 * The build of one Pokémon in a team: game, ability, item, nature, moves and,
 * per stat, the EVs and IVs with the stat that follows. Everything is the
 * user's own choice; nothing follows a suggestion, and nothing is shared with
 * the builds in the Pokédex.
 */
export function TeamBuildEditor({ id, name, build, onChange, onClose }: Props) {
  const { language, t } = useLanguage();
  // The form the Pokémon is in; an item can change it (a Mega Stone, an orb, a plate).
  const normal = usePokemonDetail(id, null);
  const formId =
    normal.detail?.forms.find((form) => form.name === build?.form)?.id ?? null;
  const shown = usePokemonDetail(id, formId);
  const detail = formId === null ? normal.detail : shown.detail;
  const failed = formId === null ? normal.failed : shown.failed;
  const retry = formId === null ? normal.retry : shown.retry;
  const moves = usePokemonMoves(
    id,
    detail?.pokemonId ?? null,
    build?.game ?? null,
  );
  const game = moves.data?.game ?? null;
  // The AI only gets the items this form can hold; the list also has the items that switch form.
  const adviceItems = battleItemsForGame(game, detail?.name);
  const items = detail
    ? battleItemsForForms(game, detail.name, detail.forms)
    : adviceItems;
  const itemInfo = useBattleItems(
    build?.item && !items.includes(build.item) ? [...items, build.item] : items,
  );
  const itemName = (item: string) =>
    pickText(itemInfo[item]?.names, language) ?? formatName(item);

  const statLabel = (stat: string) => {
    const key = STAT_LABELS[stat];
    return key ? t(key) : formatName(stat);
  };

  // The AI build is applied at once; the old build is kept to go back to.
  const available = useAiAvailable();
  const ai = useBuildAdvice();
  const [kind, setKind] = useState<BuildAdviceKind>("offensive");
  const [proposal, setProposal] = useState<{
    advice: BuildAdvice;
    previous: TeamBuild | undefined;
  } | null>(null);
  const latestBuild = useRef(build);
  useEffect(() => {
    latestBuild.current = build;
  });
  const aiReady =
    !!detail && !!game && !!moves.data && moves.data.game === game;
  const aiDisabledReason = !available
    ? t("ai.unavailable")
    : !aiReady
      ? t("ai.needsMoves")
      : null;

  const askAi = () => {
    if (!detail || !game || !moves.data || aiDisabledReason) return;
    ai.request(
      {
        pokemon: detail.name,
        types: [...detail.types],
        stats: detail.stats.map(({ name: stat, value }) => ({
          name: stat,
          value,
        })),
        abilities: detail.abilities.map(({ name: ability }) => ability),
        items: adviceItems,
        moves: adviceMovesOf(learnableMoves(moves.data)),
        game,
        kind,
        language: AI_LANGUAGE_NAMES[language],
      },
      (advice) => {
        setProposal({ advice, previous: latestBuild.current });
        // A Mega can only be a Mega while holding its stone.
        const stone = /-mega(-|$)/.test(detail.name)
          ? formItem(detail.name, game)
          : null;
        onChange(
          buildChangeFromAdvice({ ...advice, item: stone ?? advice.item }),
        );
      },
    );
  };
  const declineAi = () => {
    if (proposal) onChange(restoreChange(proposal.previous));
    setProposal(null);
    ai.dismiss();
  };
  const keepAi = () => {
    setProposal(null);
    ai.dismiss();
  };

  const stats = teamBuildStats(detail?.stats ?? [], build);
  const evs = Object.fromEntries(
    BUILD_STAT_ORDER.map((stat) => [stat, evOf(build, stat)]),
  );
  const ivs = Object.fromEntries(
    BUILD_STAT_ORDER.map((stat) => [stat, ivOf(build, stat)]),
  );
  const remainingEvs = MAX_TOTAL_EVS - totalTrainingEvs(evs);
  const total = stats.reduce((sum, { value }) => sum + value, 0);
  const baselineTotal = stats.reduce((sum, { baseline }) => sum + baseline, 0);

  const learnable = moves.data ? learnableMoves(moves.data) : [];
  const learnableByName = new Map(learnable.map((move) => [move.name, move]));
  const chosen = (build?.moves ?? []).flatMap(
    (move) => learnableByName.get(move) ?? [],
  );
  const options = learnable.filter(
    (move) => !chosen.some(({ name: picked }) => picked === move.name),
  );
  const setMoves = (names: string[]) => onChange({ moves: names });

  const nature = build?.nature ?? DEFAULT_NATURE;
  const ability =
    detail?.abilities.find((entry) => entry.name === build?.ability)?.name ??
    (detail?.abilities.find((entry) => !entry.hidden) ?? detail?.abilities[0])
      ?.name;

  return (
    <section
      aria-labelledby={`team-build-${id}`}
      className="flex flex-col gap-4"
      data-pokemon-swipe-exempt
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`team-build-${id}`} className="text-lg font-semibold">
          {t("teamBuild.title").replace("{name}", name)}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedToggle
            options={ADVICE_KIND_OPTIONS.map(
              ({ icon, label }) => `${icon} ${label.map((key) => t(key)).join(" + ")}`,
            )}
            active={ADVICE_KIND_OPTIONS.findIndex((option) => option.kind === kind)}
            onChange={(index) => setKind(ADVICE_KIND_OPTIONS[index].kind)}
            compact
          />
          <button
            type="button"
            onClick={askAi}
            disabled={!!aiDisabledReason || ai.loading || !!proposal}
            title={aiDisabledReason ?? t("teamBuild.aiKind")}
            className="h-9 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            ✨ {t("teamBuild.ai")}
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({
                nature: undefined,
                evs: undefined,
                ivs: undefined,
                ability: undefined,
                item: undefined,
                moves: undefined,
                game: undefined,
              })
            }
            disabled={!build}
            className="h-9 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("teamBuild.reset")}
          </button>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="h-9 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {t("teamBuild.close")}
          </button>
        </div>
      </div>

      {ai.loading && (
        <AdviceProgress step={ai.step} kind="build" start="ai.loading" />
      )}
      {ai.failed && (
        <p role="alert" className="text-sm text-muted">
          {t("ai.error")}
        </p>
      )}
      {proposal && (
        <section
          aria-label={t("ai.proposal")}
          className="grid gap-3 rounded-lg border border-selected bg-surface p-3 text-sm"
        >
          <div className="grid gap-1">
            <p className="font-semibold">
              ✨ {t("teamBuild.aiApplied")}
              {proposal.advice.role && (
                <span className="ml-2 font-normal text-muted">
                  {proposal.advice.role}
                </span>
              )}
            </p>
            {proposal.advice.reason && (
              <p className="leading-relaxed">{proposal.advice.reason}</p>
            )}
            <p className="text-[11px] text-muted">{t("ai.disclaimer")}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={keepAi}
              className="h-9 rounded-lg bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("teamBuild.aiKeep")}
            </button>
            <button
              type="button"
              onClick={declineAi}
              className="h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {t("teamBuild.aiDecline")}
            </button>
          </div>
        </section>
      )}

      {failed ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <span>{t("teamBuild.error")}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-md bg-accent-solid px-3 py-1 font-medium text-white"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : !detail ? (
        <p className="text-muted" aria-live="polite">
          {t("teamBuild.loading")}
        </p>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-2">
          <div className="grid content-start gap-3">
            <label className={LABEL}>
              {t("teamBuild.game")}
              <select
                value={game ?? ""}
                disabled={!moves.data || moves.data.games.length === 0}
                onChange={(event) =>
                  // The moves of another game may not fit; the choice starts over.
                  onChange({
                    game:
                      event.target.value === moves.data?.games[0]
                        ? undefined
                        : event.target.value,
                    moves: undefined,
                    item: undefined,
                  })
                }
                className={SELECT}
              >
                {(moves.data?.games ?? []).map((value, index) => (
                  <option key={value} value={value}>
                    {formatGame(value, language)}
                    {index === 0 ? ` (${t("teamBuild.latestGame")})` : ""}
                  </option>
                ))}
              </select>
            </label>

            {detail.abilities.length > 0 && gameHasAbilities(game) && (
              <label className={LABEL}>
                {t("detail.buildAbility")}
                <select
                  value={ability ?? ""}
                  onChange={(event) =>
                    onChange({ ability: event.target.value })
                  }
                  className={SELECT}
                >
                  {detail.abilities.map((entry) => (
                    <option key={entry.name} value={entry.name}>
                      {pickText(entry.names, language) ??
                        formatName(entry.name)}
                      {entry.hidden ? ` (${t("detail.hidden")})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className={LABEL}>
              {t("build.item")}
              <select
                value={build?.item ?? ""}
                disabled={items.length === 0}
                onChange={(event) => {
                  const item = event.target.value || undefined;
                  const target = detail
                    ? formForPickedItem(detail.forms, detail.name, game, item)
                    : null;
                  // The Pokémon takes the form of the item, or its normal form again.
                  onChange(
                    target
                      ? {
                          item,
                          form: target.isDefault ? undefined : target.name,
                          ability: undefined,
                        }
                      : { item },
                  );
                }}
                className={SELECT}
              >
                <option value="">{t("teamBuild.noItem")}</option>
                {[
                  ...(build?.item && !items.includes(build.item)
                    ? [build.item]
                    : []),
                  ...items,
                ]
                  .map((item) => ({ item, label: itemName(item) }))
                  .sort((a, b) => a.label.localeCompare(b.label, language))
                  .map(({ item, label }) => (
                    <option key={item} value={item}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>

            <label className={LABEL}>
              {t("build.nature")}
              <select
                value={nature}
                onChange={(event) =>
                  onChange({ nature: event.target.value as TrainingNature })
                }
                className={SELECT}
              >
                {TRAINING_NATURES.map((option) => {
                  const effect = natureStatEffect(option);
                  return (
                    <option key={option} value={option}>
                      {t(`nature.${option}` satisfies MessageKey)}
                      {effect.increasedStat
                        ? ` (↑ ${statLabel(effect.increasedStat)}, ↓ ${statLabel(effect.decreasedStat)})`
                        : ""}
                    </option>
                  );
                })}
              </select>
            </label>

            <div className="grid gap-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                {t("teamBuild.moves")} ({chosen.length}/{MAX_TEAM_BUILD_MOVES})
              </p>
              {moves.loading ? (
                <p className="text-sm text-muted">
                  {t("detail.suggestedMovesLoading")}
                </p>
              ) : learnable.length === 0 ? (
                <p className="text-sm text-muted">{t("teamBuild.noMoves")}</p>
              ) : (
                <div className="flex flex-col items-start gap-2">
                  <ul className="flex flex-wrap gap-2 text-sm">
                    {chosen.map((move) => (
                      <MoveChip
                        key={move.name}
                        move={move}
                        onRemove={() =>
                          setMoves(
                            chosen
                              .filter(({ name: other }) => other !== move.name)
                              .map(({ name: other }) => other),
                          )
                        }
                      />
                    ))}
                  </ul>
                  {chosen.length < MAX_TEAM_BUILD_MOVES && (
                    <MovePicker
                      moves={options}
                      onPick={(picked) =>
                        setMoves([...chosen.map(({ name: m }) => m), picked])
                      }
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-2">
            <div
              aria-hidden="true"
              className={`${ROW} text-[11px] font-medium uppercase tracking-wide text-muted`}
            >
              <span />
              <span className="hidden sm:block" />
              <span className="text-right">{t("teamBuild.evShort")}</span>
              <span className="text-right">{t("teamBuild.ivShort")}</span>
              <span className="text-right">{t("teamBuild.statShort")}</span>
            </div>
            <ul className="grid gap-2">
              {stats.map((entry) => (
                <StatRow
                  key={entry.stat}
                  entry={entry}
                  label={statLabel(entry.stat)}
                  ev={evOf(build, entry.stat)}
                  iv={ivOf(build, entry.stat)}
                  maxEv={maxTrainingEvForStat(evs, entry.stat)}
                  onEv={(value) =>
                    onChange({
                      evs: trainingEvsWithStatValue(evs, entry.stat, value),
                    })
                  }
                  onIv={(value) =>
                    onChange({
                      ivs: {
                        ...ivs,
                        [entry.stat]: Math.max(
                          0,
                          Math.min(MAX_IV, Math.round(value)),
                        ),
                      },
                    })
                  }
                />
              ))}
            </ul>
            <div className="grid gap-1 border-t border-border/50 pt-2 text-sm">
              <p className="flex items-baseline justify-between">
                <span className="font-medium">{t("stat.total")}</span>
                <span className="flex items-baseline gap-1 tabular-nums">
                  <span className="font-semibold">{total}</span>
                  <Delta change={total - baselineTotal} />
                </span>
              </p>
              <p className="flex items-baseline justify-between text-xs text-muted">
                <span>{t("detail.evs")}</span>
                <span>
                  {t("detail.remainingEvs").replace(
                    "{count}",
                    String(remainingEvs),
                  )}
                </span>
              </p>
              <p className="text-[11px] text-muted">
                {t("teamBuild.statsLegend")}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function StatRow({
  entry,
  label,
  ev,
  iv,
  maxEv,
  onEv,
  onIv,
}: {
  entry: BuildStat;
  label: string;
  ev: number;
  iv: number;
  /** The most EVs this stat can have right now. */
  maxEv: number;
  onEv: (value: number) => void;
  onIv: (value: number) => void;
}) {
  const { t } = useLanguage();
  const { stat, value, baseline, nature } = entry;
  return (
    <li className={ROW}>
      <span className="flex items-center gap-1.5 truncate text-sm">
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${STAT_COLORS[stat] ?? "bg-accent"}`}
        />
        {label}
        {nature && (
          <span aria-hidden="true" className={NATURE_ARROW_CLASS[nature]}>
            {nature === "up" ? "↑" : "↓"}
          </span>
        )}
      </span>
      <input
        type="range"
        min={0}
        max={MAX_EV_PER_STAT}
        step={4}
        value={ev}
        aria-label={`${label} ${t("teamBuild.evShort")}`}
        onChange={(event) => onEv(Math.min(maxEv, Number(event.target.value)))}
        style={{ accentColor: STAT_ACCENT_COLORS[stat] }}
        className="order-last col-span-4 w-full sm:order-none sm:col-span-1"
      />
      <input
        type="number"
        min={0}
        max={maxEv}
        value={ev}
        aria-label={`${label} ${t("teamBuild.evShort")}`}
        onChange={(event) => onEv(Number(event.target.value))}
        className={NUMBER}
      />
      <input
        type="number"
        min={0}
        max={MAX_IV}
        value={iv}
        aria-label={`${label} ${t("teamBuild.ivShort")}`}
        onChange={(event) => onIv(Number(event.target.value))}
        className={NUMBER}
      />
      <span className="flex items-baseline justify-end gap-1 tabular-nums">
        <span className="font-semibold">{value}</span>
        <Delta change={value - baseline} />
      </span>
    </li>
  );
}

function Delta({ change }: { change: number }) {
  if (change === 0) return null;
  return (
    <span
      className={`text-[11px] ${change > 0 ? STAT_DELTA_CLASS.up : STAT_DELTA_CLASS.down}`}
    >
      {change > 0 ? `+${change}` : change}
    </span>
  );
}
