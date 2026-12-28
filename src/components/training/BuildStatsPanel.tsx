import { useCallback, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { formatName } from "@/lib/pokedex/shared/format";
import type { SavedBuild } from "@/lib/pokedex/builds/saved-builds";
import {
  MAX_TOTAL_EVS,
  RADAR_CHART_STAT_CEILING,
  TRAINING_STAT_ORDER,
  maxTrainingEvForStat,
  totalTrainingEvs,
  trainingEvsWithStatValue,
  trainingStatsForAdviceAtLevel,
  type TrainingAdvice,
  type TrainingStatValues,
} from "@/lib/pokedex/builds/training-advice";
import { EvRadarChart } from "./EvRadarChart";
import { STAT_ACCENT_COLORS, STAT_COLORS, STAT_LABELS } from "@/components/shared/stat-style";
import { TrainingLevelField } from "./TrainingLevelField";
import { TrainingStatEditor } from "@/components/training/stat-editor/TrainingStatEditor";
import type { TrainingValueMode } from "./training-value-mode";

/**
 * The right half of a build: the level, the radar chart of EVs, IVs or
 * calculated stats, and the editor that opens when a stat is tapped.
 */
export function BuildStatsPanel({
  advice,
  level,
  onChangeLevel,
  valueMode,
  onToggleValues,
  calculatedStats,
  evValues,
  ivValues,
  statDelta,
  onChangeBuild,
  onResetStats,
}: {
  advice: TrainingAdvice;
  level: number;
  onChangeLevel: (level: number) => void;
  valueMode: TrainingValueMode;
  onToggleValues: () => void;
  /** The stats at `level`; null when they cannot be calculated. */
  calculatedStats: ReturnType<typeof trainingStatsForAdviceAtLevel> | null;
  evValues: TrainingStatValues;
  ivValues: TrainingStatValues;
  /** How much a stat changed against the build before an AI proposal. */
  statDelta: (stat: string) => number | undefined;
  onChangeBuild: (change: SavedBuild) => void;
  /** Resets nature, EVs and IVs. */
  onResetStats: () => void;
}) {
  const { t } = useLanguage();
  const showCalculatedStats = valueMode === "stats";
  const statLabel = (name: string) => {
    const key = STAT_LABELS[name];
    return key ? t(key) : formatName(name);
  };
  const [editingStat, setEditingStat] = useState<string | null>(null);
  const [editingChart, setEditingChart] = useState<HTMLElement | null>(null);
  const [chartScale, setChartScale] = useState(1);
  const openStatEditor = useCallback(
    (stat: string, opener: HTMLButtonElement) => {
      setEditingChart(opener.closest<HTMLElement>("[data-ev-radar-chart]"));
      setChartScale(1);
      setEditingStat(stat);
    },
    [],
  );
  const closeStatEditor = useCallback(() => {
    setEditingChart(null);
    setChartScale(1);
    setEditingStat(null);
  }, []);

  return (
    <div className="min-w-0">
      <TrainingLevelField level={level} onChange={onChangeLevel} />
      <p className="mb-1 text-center text-xs font-medium text-muted">
        {valueMode === "ivs"
          ? t("detail.ivSpread")
          : showCalculatedStats
            ? t("detail.level100Stats").replace("{level}", String(level))
            : t("detail.evs")}
      </p>
      <EvRadarChart
        increasedStat={advice.increasedStat}
        decreasedStat={advice.decreasedStat}
        onSelectStat={openStatEditor}
        onToggle={onToggleValues}
        toggled={showCalculatedStats}
        toggleLabel={t(
          valueMode === "stats"
            ? "detail.showEvValues"
            : valueMode === "evs"
              ? "detail.showIvValues"
              : "detail.showLevel100Stats",
        )}
        editStatLabel={t("detail.editStat")}
        chartScale={editingStat ? chartScale : 1}
        stats={TRAINING_STAT_ORDER.map((stat) => ({
          stat,
          label: statLabel(stat),
          value:
            valueMode === "ivs"
              ? (ivValues[stat] ?? 31)
              : showCalculatedStats
                ? (calculatedStats?.[stat] ?? 0)
                : (advice.evs.find((ev) => ev.stat === stat)?.value ?? 0),
          maxValue:
            valueMode === "ivs"
              ? 31
              : showCalculatedStats
                ? RADAR_CHART_STAT_CEILING
                : undefined,
          displayValue:
            valueMode === "ivs"
              ? (ivValues[stat] ?? 31)
              : showCalculatedStats
                ? (calculatedStats?.[stat] ?? t("detail.unavailableStat"))
                : undefined,
          delta: statDelta(stat),
          color: STAT_COLORS[stat] ?? "bg-accent",
        }))}
      />
      <p className="mx-auto mt-2 flex w-fit max-w-full items-start gap-1.5 text-left text-xs text-muted">
        <span
          aria-hidden="true"
          className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-semibold leading-none"
        >
          i
        </span>
        <span>{t("detail.chartHint")}</span>
      </p>
      {editingStat && (
        <TrainingStatEditor
          stat={editingStat}
          chartElement={editingChart}
          chartScale={chartScale}
          onChartScaleChange={setChartScale}
          statLabel={statLabel(editingStat)}
          statColor={STAT_COLORS[editingStat] ?? "bg-accent"}
          accentColor={STAT_ACCENT_COLORS[editingStat] ?? "#047857"}
          iv={ivValues[editingStat] ?? 31}
          ev={evValues[editingStat] ?? 0}
          maxEv={maxTrainingEvForStat(evValues, editingStat)}
          remainingEvs={Math.max(0, MAX_TOTAL_EVS - totalTrainingEvs(evValues))}
          onChangeIv={(value) =>
            onChangeBuild({ ivs: { ...ivValues, [editingStat]: value } })
          }
          onChangeEv={(value) =>
            onChangeBuild({
              evs: trainingEvsWithStatValue(evValues, editingStat, value),
            })
          }
          onReset={onResetStats}
          onClose={closeStatEditor}
        />
      )}
    </div>
  );
}
