"use client";

import { useLanguage } from "@/hooks/useLanguage";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { typeBackground } from "@/lib/pokedex/types/type-colors";
import { GameSprite } from "@/components/shared/GameSprite";
import { TypeBadge } from "@/components/types/TypeBadge";

type Details = Readonly<Record<number, PokemonDetail | undefined>>;

type Props = {
  teamName: string;
  members: readonly number[];
  opponentName: string;
  opponents: readonly number[];
  details: Details;
  nameOf: (id: number) => string;
  /** Your Pokémon that does best against the opponents, once analysed. */
  leadId?: number;
  /** Opponents none of your Pokémon hits for extra damage. */
  unanswered?: readonly number[];
};

/** The two sides of a matchup next to each other, with a "VS" in between. */
export function VersusView({
  teamName,
  members,
  opponentName,
  opponents,
  details,
  nameOf,
  leadId,
  unanswered = [],
}: Props) {
  const { t } = useLanguage();
  return (
    <div
      role="group"
      aria-label={`${teamName} ${t("teams.vs")} ${opponentName}`}
      className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]"
    >
      <Side
        title={teamName}
        ids={members}
        details={details}
        nameOf={nameOf}
        highlight={leadId}
        highlightLabel={t("matchup.lead")}
      />
      <span
        aria-hidden="true"
        className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent-solid text-lg font-black italic tracking-tight text-white shadow-md"
      >
        VS
      </span>
      <Side
        title={opponentName}
        ids={opponents}
        details={details}
        nameOf={nameOf}
        warn={unanswered}
        warnLabel={t("matchup.noAnswer")}
      />
    </div>
  );
}

function Side({
  title,
  ids,
  details,
  nameOf,
  highlight,
  highlightLabel,
  warn = [],
  warnLabel,
}: {
  title: string;
  ids: readonly number[];
  details: Details;
  nameOf: (id: number) => string;
  highlight?: number;
  highlightLabel?: string;
  warn?: readonly number[];
  warnLabel?: string;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h4 className="truncate text-center text-sm font-semibold">{title}</h4>
      <ul className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
        {ids.map((id) => {
          const detail = details[id];
          const isLead = id === highlight;
          const isWarned = warn.includes(id);
          return (
            <li
              key={id}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-xl border bg-surface p-2 ${
                isLead
                  ? "border-sky-300"
                  : isWarned
                    ? "border-red-300"
                    : "border-border"
              }`}
              style={{
                background: detail ? typeBackground(detail.types) : undefined,
              }}
            >
              <GameSprite
                id={id}
                sprites={detail?.gameSprites}
                className="size-16"
              />
              <span className="w-full truncate text-center text-xs font-semibold">
                {nameOf(id)}
              </span>
              <span className="flex min-h-4 flex-wrap justify-center gap-1">
                {detail?.types.map((type) => (
                  <TypeBadge key={type} type={type} compact />
                ))}
              </span>
              {isLead && highlightLabel && (
                <span className="text-[10px] font-medium text-sky-300">
                  ★ {highlightLabel}
                </span>
              )}
              {isWarned && warnLabel && (
                <span className="text-center text-[10px] font-medium text-red-300">
                  {warnLabel}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A small version of the matchup for in a list. */
export function VersusStrip({
  members,
  opponents,
  details,
}: {
  members: readonly number[];
  opponents: readonly number[];
  details: Details;
}) {
  const { t } = useLanguage();
  const sprites = (ids: readonly number[]) =>
    ids.map((id) => (
      <GameSprite
        key={id}
        id={id}
        sprites={details[id]?.gameSprites}
        className="size-10"
      />
    ));
  // Spans only: the strip sits inside a button.
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="flex flex-wrap">{sprites(members)}</span>
      <span className="text-xs font-black italic text-muted">VS</span>
      <span className="flex flex-wrap" aria-label={t("matchup.opponent")}>
        {sprites(opponents)}
      </span>
    </span>
  );
}
