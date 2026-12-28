import { useId } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import type { Language } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import {
  natureStatEffect,
  TRAINING_NATURES,
  type TrainingNature,
} from "@/lib/pokedex/builds/training-advice";
import type { TrainingBuildKind } from "@/lib/pokedex/builds/training-builds";
import { formatName } from "@/lib/pokedex/shared/format";
import { FieldHeader, SELECT_CLASS } from "./BuildField";
import { STAT_LABELS } from "@/components/shared/stat-style";

export const natureLabelKey = (nature: TrainingNature) =>
  `nature.${nature}` satisfies MessageKey;

/** The natures by the stat they raise (the build's stats first), neutral ones last. */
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

/** The nature of a build, with a reset once it differs from the suggestion. */
export function TrainingNatureField({
  kind,
  nature,
  suggestedNature,
  onChange,
}: {
  kind: TrainingBuildKind;
  nature: TrainingNature;
  /** The nature the suggestion has; undefined without a suggestion. */
  suggestedNature: TrainingNature | undefined;
  /** Called with the nature picked, or undefined for the reset. */
  onChange: (nature: TrainingNature | undefined) => void;
}) {
  const { language, t } = useLanguage();
  const id = useId();
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };
  const groups = trainingNatureGroups(kind, language, t);
  return (
    <div className="grid gap-1">
      <FieldHeader
        label={t("build.nature")}
        htmlFor={id}
        resetLabel={t("detail.resetNature")}
        onReset={
          nature !== suggestedNature ? () => onChange(undefined) : undefined
        }
      />
      <select
        aria-label={t("detail.chooseNature")}
        id={id}
        value={nature}
        onChange={(event) => onChange(event.target.value as TrainingNature)}
        className={SELECT_CLASS}
      >
        {groups.map(({ stat, natures }) => (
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
  );
}
