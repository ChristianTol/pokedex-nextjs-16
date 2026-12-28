import { useId } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { pickText } from "@/lib/i18n/languages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import { formatName } from "@/lib/pokedex/shared/format";
import { abilityDescriptionForGame } from "@/lib/pokedex/detail/game-detail";
import { FieldHeader, SELECT_CLASS } from "./BuildField";
import { ClampedText } from "@/components/shared/ClampedText";

/** The ability of a build, with its description and a reset once it differs from the suggestion. */
export function BuildAbilityField({
  abilities,
  game,
  ability,
  suggestedAbility,
  onChange,
}: {
  abilities: PokemonDetail["abilities"];
  game: string | null;
  /** The ability shown. */
  ability: string | null;
  suggestedAbility: string | null;
  /** Called with the ability picked, or undefined when it is the suggestion. */
  onChange: (ability: string | undefined) => void;
}) {
  const { language, t } = useLanguage();
  const id = useId();
  const entry = abilities.find((candidate) => candidate.name === ability);
  const description = entry
    ? abilityDescriptionForGame(entry, game, language)
    : null;
  return (
    <div className="grid min-w-0 gap-1">
      <FieldHeader
        label={t("detail.buildAbility")}
        htmlFor={id}
        resetLabel={t("detail.resetAbility")}
        onReset={
          ability !== suggestedAbility ? () => onChange(undefined) : undefined
        }
      />
      <select
        id={id}
        value={ability ?? ""}
        onChange={(event) =>
          onChange(
            event.target.value === suggestedAbility
              ? undefined
              : event.target.value,
          )
        }
        className={SELECT_CLASS}
      >
        {abilities.map((option) => (
          <option key={option.name} value={option.name}>
            {pickText(option.names, language) ?? formatName(option.name)}
            {option.hidden ? ` (${t("detail.hidden")})` : ""}
          </option>
        ))}
      </select>
      <ClampedText text={description} />
    </div>
  );
}
