import { useLanguage } from "@/hooks/useLanguage";
import { DEFAULT_BUILD_LEVEL } from "@/lib/pokedex/builds/saved-builds";
import { TrainingLevelStops } from "./TrainingLevelStops";
import { TrainingRangeInput } from "@/components/training/stat-editor/TrainingStatEditor";

/** The level the stats are calculated at: a slider with stops and a reset. */
export function TrainingLevelField({
  level,
  onChange,
}: {
  level: number;
  onChange: (level: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <label className="mb-2 grid w-full gap-1 text-sm font-medium">
      <span className="flex items-center justify-between">
        <span>{t("detail.calculatedLevel")}</span>
        <span className="flex items-center gap-1">
          <output aria-live="polite" className="font-mono tabular-nums text-accent [text-shadow:0_0_10px_var(--glow)]">
            {level}
          </output>
          {level !== DEFAULT_BUILD_LEVEL && (
            <button
              type="button"
              onClick={() => onChange(DEFAULT_BUILD_LEVEL)}
              aria-label={t("detail.resetLevel")}
              title={t("detail.resetLevel")}
              className="inline-flex size-6 items-center justify-center rounded-md text-sm text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span aria-hidden="true">↺</span>
            </button>
          )}
        </span>
      </span>
      <span
        data-pokemon-swipe-exempt
        className="relative block h-10 w-full touch-none"
      >
        <TrainingRangeInput
          min={1}
          max={100}
          value={level}
          ariaLabel={t("detail.calculatedLevel")}
          onChange={onChange}
          className="absolute inset-0 z-0 m-0 h-full w-full accent-hud [filter:drop-shadow(0_0_5px_color-mix(in_srgb,var(--hud)_55%,transparent))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hud dark:accent-hud-light dark:focus-visible:outline-hud-light"
        />
        <TrainingLevelStops
          level={level}
          onSelectLevel={onChange}
          levelLabel={t("detail.calculatedLevel")}
        />
      </span>
    </label>
  );
}
