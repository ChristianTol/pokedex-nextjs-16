import { useLanguage } from "@/hooks/useLanguage";
import { pickText } from "@/lib/i18n/languages";
import type { MoveInfo } from "@/lib/pokeapi/moves";
import { formatName } from "@/lib/pokedex/shared/format";
import { typeColor } from "@/lib/pokedex/types/type-colors";
import { TypeIcon } from "@/components/types/TypeIcon";

/** A move as a rounded chip; with `onRemove` it gets a remove button. */
export function MoveChip({
  move,
  onRemove,
}: {
  move: MoveInfo;
  onRemove?: () => void;
}) {
  const { language, t, tOptional } = useLanguage();
  const name = pickText(move.names, language) ?? formatName(move.name);

  return (
    <li
      className="flex min-w-0 max-w-full items-center gap-1.5 rounded-full border bg-ink/30 px-2.5 py-1 text-xs font-medium"
      style={{
        borderColor: `color-mix(in srgb, ${typeColor(move.type)} 55%, transparent)`,
      }}
    >
      <TypeIcon type={move.type} size={16} />
      <span className="sr-only">
        {tOptional(`type.${move.type}`) ?? formatName(move.type)}
      </span>
      <span className="min-w-0 break-words">{name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("detail.removeMove").replace("{move}", name)}
          className="-mr-1 flex size-5 items-center justify-center rounded-full text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </li>
  );
}
