"use client";

import { useBattleItems } from "@/hooks/useBattleItems";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonMoves } from "@/hooks/usePokemonMoves";
import { pickText } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/shared/format";
import {
  DEFAULT_NATURE,
  teamBuildStats,
  type TeamBuild,
} from "@/lib/pokedex/teams/team-build";
import { ItemSprite } from "@/components/shared/ItemSprite";
import { MoveChip } from "@/components/shared/MoveChip";
import { NATURE_ARROW_CLASS, STAT_LABELS } from "@/components/shared/stat-style";

type Props = {
  id: number;
  detail: PokemonDetail | undefined;
  /** Absent for a Pokémon that has the default build. */
  build: TeamBuild | undefined;
};

/** Short stat names for the small spots of a card. */
const SHORT: Record<string, string> = {
  hp: "HP",
  attack: "Atk",
  defense: "Def",
  "special-attack": "SpA",
  "special-defense": "SpD",
  speed: "Spe",
};

const ROW_LABEL = "text-[10px] font-medium uppercase tracking-wide text-muted";
// Every row is as high as the item row, so the labels line up.
const ROW = "flex min-h-5 items-center";

/**
 * What a Pokémon in a team is built like: ability, item, nature, moves and
 * its stats. A Pokémon without a build of its own only says so.
 */
export function TeamMemberSummary({ id, detail, build }: Props) {
  const { t } = useLanguage();
  if (!build) {
    return (
      <p className="mt-1 w-full rounded-lg bg-black/20 px-2.5 py-2 text-center text-xs text-muted">
        {t("teamBuild.defaultBuild")}
      </p>
    );
  }
  return <BuildDetails id={id} detail={detail} build={build} />;
}

function BuildDetails({
  id,
  detail,
  build,
}: {
  id: number;
  detail: PokemonDetail | undefined;
  build: TeamBuild;
}) {
  const { language, t } = useLanguage();
  const itemInfo = useBattleItems(build.item ? [build.item] : []);
  const ability = detail?.abilities.find(
    (entry) =>
      entry.name ===
      (detail.abilities.find((candidate) => candidate.name === build.ability)
        ?.name ??
        (detail.abilities.find((candidate) => !candidate.hidden) ??
          detail.abilities[0])?.name),
  );
  const nature = build.nature ?? DEFAULT_NATURE;
  const stats = detail ? teamBuildStats(detail.stats, build) : [];

  return (
    <div
      className="mt-1 grid w-full gap-2 rounded-lg bg-black/20 p-2.5 text-xs"
      data-testid="team-member-summary"
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        {ability && (
          <>
            <dt className={`${ROW} ${ROW_LABEL}`}>{t("detail.buildAbility")}</dt>
            <dd className={`${ROW} font-medium`}>
              {pickText(ability.names, language) ?? formatName(ability.name)}
            </dd>
          </>
        )}
        <dt className={`${ROW} ${ROW_LABEL}`}>{t("build.item")}</dt>
        <dd className={`${ROW} min-w-0 gap-1 font-medium`}>
          {build.item ? (
            <>
              <ItemSprite item={build.item} size={20} />
              <span className="min-w-0 break-words">
                {pickText(itemInfo[build.item]?.names, language) ??
                  formatName(build.item)}
              </span>
            </>
          ) : (
            <span className="text-muted">{t("teamBuild.noItem")}</span>
          )}
        </dd>
        <dt className={`${ROW} ${ROW_LABEL}`}>{t("build.nature")}</dt>
        <dd className={`${ROW} font-medium`}>
          {t(`nature.${nature}` satisfies MessageKey)}
        </dd>
      </dl>

      {build.moves && build.moves.length > 0 && (
        <SummaryMoves id={id} detail={detail} build={build} />
      )}

      {stats.length > 0 && (
        <ul
          className="grid grid-cols-6 gap-1 border-t border-white/10 pt-2 text-center"
          aria-label={t("teamBuild.statsAt").replace("{level}", "100")}
        >
          {stats.map(({ stat, value, nature: effect }) => (
            <li key={stat} className="grid">
              <span className="text-[10px] text-muted">
                <span className="sr-only">
                  {STAT_LABELS[stat] ? t(STAT_LABELS[stat]) : stat}
                </span>
                <span aria-hidden="true">{SHORT[stat]}</span>
                {effect && (
                  <span
                    aria-hidden="true"
                    className={`font-bold ${NATURE_ARROW_CLASS[effect]}`}
                  >
                    {effect === "up" ? "↑" : "↓"}
                  </span>
                )}
              </span>
              <span className="font-semibold tabular-nums">{value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The chosen moves with their names and types, loaded for the build's game. */
function SummaryMoves({
  id,
  detail,
  build,
}: {
  id: number;
  detail: PokemonDetail | undefined;
  build: TeamBuild;
}) {
  const moves = usePokemonMoves(id, detail?.pokemonId ?? null, build.game ?? null);
  const info = Object.values(moves.data?.moves ?? {});
  return (
    <ul className="flex flex-wrap gap-1">
      {build.moves?.flatMap((name) => {
        const move = info.find((entry) => entry.name === name);
        return move ? [<MoveChip key={name} move={move} />] : [];
      })}
    </ul>
  );
}
