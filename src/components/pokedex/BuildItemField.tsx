import { useLanguage } from "@/hooks/useLanguage";
import { FieldHeader } from "./BuildField";
import { BattleItemSelect } from "./BattleItem";

/** The held item of a build, with a reset once it differs from the suggestion. */
export function BuildItemField({
  items,
  suggestedItem,
  item,
  onPick,
  onReset,
}: {
  items: readonly string[];
  suggestedItem: string | null;
  item: string;
  onPick: (picked: string) => void;
  onReset: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="grid min-w-0 gap-1">
      <FieldHeader
        label={t("build.item")}
        resetLabel={t("detail.resetItem")}
        onReset={item !== suggestedItem ? onReset : undefined}
      />
      <BattleItemSelect
        items={items}
        suggested={suggestedItem}
        value={item}
        onChange={onPick}
      />
    </div>
  );
}
