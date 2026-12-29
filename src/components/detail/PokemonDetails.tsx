import { useEffect, useReducer, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { LOCALES } from "@/lib/i18n/languages";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import { useTypeEffectiveness } from "@/hooks/useTypeEffectiveness";
import { pickText, type Language } from "@/lib/i18n/languages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { abilityDescriptionForGame } from "@/lib/pokedex/detail/game-detail";
import { moveOffense } from "@/lib/pokedex/types/move-matchups";
import {
  formatHeight,
  formatName,
  formatPercentage,
  formatWeight,
} from "@/lib/pokedex/shared/format";
import { EvolutionChain, FamilyShinyButton } from "./EvolutionChain";
import { PokemonMoves } from "./PokemonMoves";
import { SegmentedToggle } from "@/components/shared/SegmentedToggle";
import { tabId, tabPanelId, type DetailTab } from "./DetailTabs";
import { MAX_BASE_STAT, STAT_COLORS, STAT_LABELS } from "@/components/shared/stat-style";
import { TrainingGuide } from "@/components/training/TrainingGuide";
import { TypeMatchups } from "@/components/types/TypeMatchups";

export function abilityDescriptionForMode(
  ability: PokemonDetail["abilities"][number],
  game: string | null,
  language: Language,
  showGeneralEffect: boolean,
): string | null {
  const gameDescription = abilityDescriptionForGame(ability, game, language);
  const effectDescription = pickText(ability.effectDescriptions, language);

  return showGeneralEffect
    ? effectDescription ?? gameDescription
    : gameDescription ?? effectDescription;
}

export function toggleAbilityDescriptionMode(showGeneralEffect: boolean) {
  return !showGeneralEffect;
}

type AbilityDescriptionModeState = {
  game: string | null;
  showGeneralEffect: boolean;
};

type AbilityDescriptionModeAction =
  | { type: "reset"; game: string | null }
  | { type: "toggle"; game: string | null };

export function abilityDescriptionModeReducer(
  state: AbilityDescriptionModeState,
  action: AbilityDescriptionModeAction,
): AbilityDescriptionModeState {
  if (action.type === "reset" || state.game !== action.game) {
    return { game: action.game, showGeneralEffect: false };
  }

  return {
    ...state,
    showGeneralEffect: toggleAbilityDescriptionMode(state.showGeneralEffect),
  };
}

/** The surface every block of the window sits on. */
export const CARD =
  "dex-panel rounded-xl border border-hud-light/20 bg-ink/30 p-4 sm:p-5";

function Section({
  title,
  action,
  className,
  children,
}: {
  title: string;
  /** Sits at the right of the title, under it, right-aligned, on mobile; the header keeps its height without it. */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-3 ${CARD}${className ? ` ${className}` : ""}`}
    >
      {action === undefined ? (
        <h3 className="dex-heading">{title}</h3>
      ) : (
        <div className="flex flex-col items-start gap-2 sm:min-h-7.5 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="dex-heading">{title}</h3>
          <div className="self-end sm:self-auto">{action}</div>
        </div>
      )}
      {children}
    </section>
  );
}

const STAT_SEGMENTS = 20;

/** A stat as a row of small blocks; the value is rounded to whole blocks. */
function StatSegments({ value, color }: { value: number; color: string }) {
  const filled = Math.min(
    STAT_SEGMENTS,
    value > 0 ? Math.max(1, Math.round((value / MAX_BASE_STAT) * STAT_SEGMENTS)) : 0,
  );
  return (
    <div aria-hidden="true" className="flex h-2.5 gap-0.5">
      {Array.from({ length: STAT_SEGMENTS }, (_, index) => (
        <span
          key={index}
          className={
            index < filled
              ? `dex-cell flex-1 rounded-[1px] ${color}`
              : "flex-1 rounded-[1px] bg-border/40"
          }
          style={index < filled ? { animationDelay: `${index * 30}ms` } : undefined}
        />
      ))}
    </div>
  );
}

function GenderBar({ gender }: { gender: PokemonDetail["gender"] }) {
  const { language, t } = useLanguage();
  if (!gender) {
    return (
      <div className="flex flex-col gap-1.5">
        <div
          // Between the male (sky-500) and female (pink-500) colours, but more saturated than an even mix.
          className="h-2.5 rounded-full bg-[#9a6fd8] shadow-[0_0_8px_0_rgb(154_111_216/0.4)]"
          role="img"
          aria-label={t("detail.genderless")}
        />
        <p className="text-sm">{t("detail.genderless")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="flex h-2.5 rounded-full bg-surface-muted"
        role="img"
        aria-label={`${t("detail.male")} ${formatPercentage(gender.male, language)}, ${t("detail.female")} ${formatPercentage(gender.female, language)}`}
      >
        <div
          className="rounded-l-full bg-sky-500 shadow-[0_0_8px_0_rgb(14_165_233/0.4)]"
          style={{ width: `${gender.male}%` }}
        />
        <div
          className="rounded-r-full bg-pink-500 shadow-[0_0_8px_0_rgb(236_72_153/0.4)]"
          style={{ width: `${gender.female}%` }}
        />
      </div>
      <p className="flex justify-between text-sm">
        <span>
          ♂ {t("detail.male")} {formatPercentage(gender.male, language)}
        </span>
        <span>
          ♀ {t("detail.female")} {formatPercentage(gender.female, language)}
        </span>
      </p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h3 className="dex-heading">{label}</h3>
      <p className="text-sm font-semibold">{children}</p>
    </div>
  );
}

/** Two blocks: gender with catch rate and egg steps, size with friendship and EV yield. */
export function PokemonFacts({ detail }: { detail: PokemonDetail }) {
  const { language, t, tOptional } = useLanguage();
  const none = "—";
  const evYield = detail.evYield
    .map((stat) => `+${stat.value} ${tOptional(`stat.${stat.name}`) ?? stat.name}`)
    .join(" · ");
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className={`flex min-w-0 flex-col gap-4 ${CARD}`}>
        <div className="flex flex-col gap-3">
          <h3 className="dex-heading">
            {t("detail.gender")}
          </h3>
          <GenderBar gender={detail.gender} />
        </div>
        <div className="mt-auto grid grid-cols-2 gap-4 border-t border-border/40 pt-4">
          <Fact label={t("detail.captureRate")}>
            {detail.captureRate ?? none}
          </Fact>
          <Fact label={t("detail.hatchSteps")}>
            {detail.hatchSteps?.toLocaleString(LOCALES[language]) ?? none}
          </Fact>
        </div>
      </div>
      <div className={`flex min-w-0 flex-col gap-4 ${CARD}`}>
        <div className="flex flex-col gap-3">
          <h3 className="dex-heading">
            {`${t("detail.height")} / ${t("detail.weight")}`}
          </h3>
          <p className="text-lg font-semibold">
            {formatHeight(detail.heightMeters, language)} ·{" "}
            {formatWeight(detail.weightKg, language)}
          </p>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-4 border-t border-border/40 pt-4">
          <Fact label={t("detail.baseHappiness")}>
            {detail.baseHappiness ?? none}
          </Fact>
          <Fact label={t("detail.evYield")}>{evYield || none}</Fact>
        </div>
      </div>
    </div>
  );
}

export function PokemonDetails({
  detail,
  onSelectPokemon,
  moves,
  shinyIds,
  onSetShiny,
  game,
  showSprite,
  tab,
  initialBuildKey,
}: {
  detail: PokemonDetail;
  onSelectPokemon: (id: number, formId?: number) => void;
  moves: PokemonMovesState;
  /** Species that are shown shiny (the evolution chain shows each of its own). */
  shinyIds: ReadonlySet<number>;
  onSetShiny: (ids: readonly number[], on: boolean) => void;
  /** The game chosen in the window. */
  game: string | null;
  /** Whether game sprites or artwork are selected in the window. */
  showSprite: boolean;
  /** The tab that is open; only its sections are shown. */
  tab: DetailTab;
  /** The build the training tab opens on. */
  initialBuildKey?: string | null;
}) {
  const { language, t } = useLanguage();
  const [abilityDescriptionMode, dispatchAbilityDescriptionMode] = useReducer(
    abilityDescriptionModeReducer,
    game,
    (currentGame): AbilityDescriptionModeState => ({
      game: currentGame,
      showGeneralEffect: false,
    }),
  );
  const showGeneralEffect =
    abilityDescriptionMode.game === game &&
    abilityDescriptionMode.showGeneralEffect;

  useEffect(() => {
    if (abilityDescriptionMode.game !== game) {
      dispatchAbilityDescriptionMode({ type: "reset", game });
    }
  }, [abilityDescriptionMode.game, game]);

  const [matchupsByMoves, setMatchupsByMoves] = useState(false);
  const typeEffectiveness = useTypeEffectiveness(matchupsByMoves);
  const offenseByMoves = (() => {
    if (!matchupsByMoves) return {};
    if (moves.failed || typeEffectiveness.failed) {
      return { notice: t("matchup.movesError") };
    }
    if (
      moves.loading ||
      typeEffectiveness.loading ||
      !moves.data ||
      moves.data.game !== game ||
      !typeEffectiveness.data
    ) {
      return { notice: t("matchup.movesLoading") };
    }
    const offense = moveOffense(moves.data, typeEffectiveness.data);
    return offense
      ? { offense }
      : { notice: t("matchup.noDamagingMoves") };
  })();

  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };

  return (
    <div
      role="tabpanel"
      id={tabPanelId}
      aria-labelledby={tabId(tab)}
      className="flex flex-col gap-6 lg:gap-8"
    >
      {tab === "info" && (
        <>
          <PokemonFacts detail={detail} />
          {/* The evolution chain needs more room than the stats. */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8">
            <Section title={t("detail.stats")}>
              <ul className="flex flex-col gap-2">
                {detail.stats.map((stat) => (
                  <li
                    key={stat.name}
                    className="grid grid-cols-[8.5rem_2.5rem_1fr] items-center gap-2 text-sm"
                  >
                    <span className="text-muted">{statLabel(stat.name)}</span>
                    <span className="font-semibold tabular-nums">{stat.value}</span>
                    <StatSegments
                      value={stat.value}
                      color={STAT_COLORS[stat.name] ?? "bg-accent"}
                    />
                  </li>
                ))}
                <li className="mt-1 grid grid-cols-[8.5rem_2.5rem_1fr] items-center gap-2 border-t border-border/40 pt-2 text-sm">
                  <span className="text-muted">{t("detail.statTotal")}</span>
                  <span className="font-semibold tabular-nums">
                    {detail.stats.reduce((sum, stat) => sum + stat.value, 0)}
                  </span>
                </li>
              </ul>
            </Section>
            <Section
              title={t("detail.evolution")}
              action={
                <FamilyShinyButton
                  root={detail.evolution}
                  formName={detail.name}
                  currentId={detail.id}
                  shinyIds={shinyIds}
                  onSetShiny={onSetShiny}
                  game={game}
                  className="hidden sm:inline-flex"
                />
              }
            >
              <EvolutionChain
                root={detail.evolution}
                formName={detail.name}
                currentId={detail.id}
                onSelect={onSelectPokemon}
                shinyIds={shinyIds}
                onSetShiny={onSetShiny}
                game={game}
                showSprite={showSprite}
              />
            </Section>
          </div>

          <Section
            title={t("detail.abilities")}
            action={
              detail.abilities.some((ability) =>
                pickText(ability.effectDescriptions, language),
              ) ? (
                <SegmentedToggle
                  compact
                  options={[t("detail.gameDescription"), t("detail.abilityEffect")]}
                  active={showGeneralEffect ? 1 : 0}
                  onChange={(index) => {
                    if ((index === 1) !== showGeneralEffect) {
                      dispatchAbilityDescriptionMode({ type: "toggle", game });
                    }
                  }}
                />
              ) : undefined
            }
          >
            {detail.abilities.length === 0 ? (
              <p className="text-sm text-muted">{t("detail.noAbilities")}</p>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3">
                {detail.abilities.map((ability) => {
                  const description = abilityDescriptionForMode(
                    ability,
                    game,
                    language,
                    showGeneralEffect,
                  );

                  return (
                    <li
                      key={ability.name}
                      className={`rounded-xl bg-surface-muted/60 px-3 py-2 ${
                        ability.hidden ? "border-l-2 border-foreground/60" : ""
                      }`}
                    >
                      <p className="flex items-center justify-between gap-2 font-medium">
                        {pickText(ability.names, language) ??
                          formatName(ability.name)}
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${
                            ability.hidden
                              ? "border-foreground/40 font-medium text-foreground"
                              : "border-border/50 font-normal text-muted"
                          }`}
                        >
                          {t(
                            ability.hidden
                              ? "detail.hidden"
                              : "detail.abilityStandard",
                          )}
                        </span>
                      </p>
                      <p className="whitespace-pre-line text-sm text-foreground/80">
                        {description ?? t("detail.noDescription")}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </>
      )}

      {tab === "matchups" && (
      <Section
        title={t("detail.matchups")}
        action={
          <SegmentedToggle
            options={[t("matchup.modeTypes"), t("matchup.modeMoves")]}
            active={matchupsByMoves ? 1 : 0}
            onChange={(index) => setMatchupsByMoves(index === 1)}
            compact
          />
        }
      >
        <TypeMatchups
          matchups={detail.matchups}
          offense={offenseByMoves.offense}
          offenseNotice={offenseByMoves.notice}
          offenseDescription={
            matchupsByMoves ? t("matchup.offenseMovesDescription") : undefined
          }
        />
      </Section>
      )}

      {tab === "training" && (
      <Section title={t("detail.trainingAdvice")}>
        <TrainingGuide
          detail={detail}
          moves={moves}
          game={game}
          initialBuildKey={initialBuildKey}
          shiny={shinyIds.has(detail.id) && detail.shinyArtwork !== null}
          onSelectForm={(formId) => onSelectPokemon(detail.id, formId)}
        />
      </Section>
      )}

      {tab === "moves" && (
      <Section title={t("detail.moves")}>
        {/* Keyed, so the tab and opened rows start fresh for every Pokémon and form. */}
        <PokemonMoves
          key={detail.pokemonId}
          moves={moves}
          types={detail.types}
        />
      </Section>
      )}
    </div>
  );
}
