"use client";

import { useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/hooks/useLanguage";
import {
  TRAINING_STAT_EDITOR_BACKDROP_CLASS,
  TRAINING_STAT_EDITOR_DIMMER_CLASS,
  TRAINING_STAT_EDITOR_MOBILE_QUERY,
  type DesktopEditorPosition,
} from "./training-stat-editor-layout";
import { useStatEditorClose } from "./useStatEditorClose";
import { useStatEditorDialog } from "./useStatEditorDialog";
import { useStatEditorOpenAnimation } from "./useStatEditorOpenAnimation";
import { useStatEditorPlacement } from "./useStatEditorPlacement";
import { TrainingRangeInput } from "./TrainingRangeInput";

// The helpers moved to their own files; they are still importable from here.
export * from "./training-stat-editor-animation";
export * from "./training-stat-editor-layout";
export * from "./TrainingRangeInput";

type Props = {
  stat: string;
  chartElement: HTMLElement | null;
  chartScale: number;
  onChartScaleChange: (scale: number) => void;
  statLabel: string;
  statColor: string;
  accentColor: string;
  iv: number;
  ev: number;
  maxEv: number;
  remainingEvs: number;
  onChangeIv: (value: number) => void;
  onChangeEv: (value: number) => void;
  onReset: () => void;
  onClose: () => void;
};

/** The accents of the dialog are the colour of the stat, not of the Pokémon. */
function statColors(color: string): Record<string, string> {
  const dark = `color-mix(in srgb, ${color} 65%, black)`;
  const light = `color-mix(in srgb, ${color} 70%, white)`;
  return {
    "--hud": color,
    "--hud-light": light,
    "--hud-lighter": `color-mix(in srgb, ${color} 40%, white)`,
    "--hud-2": color,
    "--hud-2-light": light,
    "--accent": light,
    "--selected": light,
    "--selected-text": "#020a12",
    "--glow": `color-mix(in srgb, ${color} 30%, transparent)`,
    // For the light theme (picked by the stylesheet).
    "--hud-lt": dark,
    "--hud-light-lt": dark,
    "--hud-lighter-lt": dark,
    "--hud-2-lt": dark,
    "--hud-2-light-lt": dark,
    "--selected-lt": dark,
    "--glow-lt": `color-mix(in srgb, ${color} 25%, transparent)`,
  };
}

function StatSlider({
  id,
  label,
  value,
  max,
  accentColor,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  accentColor: string;
  onChange: (value: number) => void;
}) {
  return (
    <label htmlFor={id} className="flex flex-col gap-2">
      <span className="flex items-center justify-between gap-3 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-accent">
        {label}
        <output htmlFor={id} className="text-base tabular-nums text-foreground">
          {value}
        </output>
      </span>
      <TrainingRangeInput
        id={id}
        min={0}
        max={max}
        value={value}
        ariaLabel={label}
        onChange={onChange}
        style={
          {
            accentColor,
            "--stat": accentColor,
            "--fill": `${max > 0 ? (value / max) * 100 : 0}%`,
          } as CSSProperties
        }
        className="w-full dex-slider focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hud-light"
      />
    </label>
  );
}

export function TrainingStatEditor({
  stat,
  chartElement,
  chartScale,
  onChartScaleChange,
  statLabel,
  statColor,
  accentColor,
  iv,
  ev,
  maxEv,
  remainingEvs,
  onChangeIv,
  onChangeEv,
  onReset,
  onClose,
}: Props) {
  const { t } = useLanguage();
  const hud = statColors(accentColor);
  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [desktopPosition, setDesktopPosition] =
    useState<DesktopEditorPosition | null>(null);
  const hasDesktopEditorPlacement = desktopPosition !== null;
  const isMobileViewport =
    typeof window !== "undefined" &&
    window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches;

  const { requestClose, isClosingRef } = useStatEditorClose({
    overlayRef,
    panelRef,
    backdropRef,
    onClose,
  });
  useStatEditorDialog({ panelRef, closeRef, requestClose });
  useStatEditorOpenAnimation({
    panelRef,
    backdropRef,
    isClosingRef,
    hasDesktopPlacement: hasDesktopEditorPlacement,
  });
  useStatEditorPlacement({
    panelRef,
    isClosingRef,
    chartElement,
    chartScale,
    onChartScaleChange,
    setDesktopPosition,
  });

  return createPortal(
    <div
      ref={overlayRef}
      className={TRAINING_STAT_EDITOR_BACKDROP_CLASS}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={backdropRef}
        aria-hidden="true"
        className={TRAINING_STAT_EDITOR_DIMMER_CLASS}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="training-stat-editor-title"
        className="hud relative flex max-h-[85dvh] w-full flex-col overflow-y-auto rounded-t-2xl border-t border-hud-light/40 bg-surface text-foreground shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)] md:max-w-md md:rounded-2xl md:border"
        style={
          (!isMobileViewport && desktopPosition
            ? {
                ...hud,
                "--stat": accentColor,
                position: "fixed",
                left: desktopPosition.left,
                top: desktopPosition.top,
                width: desktopPosition.width,
                maxWidth: "none",
                maxHeight: desktopPosition.maxHeight,
              }
            : !isMobileViewport
              ? {
                  ...hud,
                  "--stat": accentColor,
                  opacity: 0,
                  pointerEvents: "none",
                }
              : { ...hud, "--stat": accentColor }) as unknown as CSSProperties
        }
      >
        <div className="flex items-center justify-between gap-3 border-b border-hud-light/25 bg-hud-light/5 px-4 py-3">
          <h2
            id="training-stat-editor-title"
            className="flex min-w-0 items-center gap-2 font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-wider"
          >
            <span
              aria-hidden="true"
              className={`size-3 shrink-0 rounded-full shadow-[0_0_10px_var(--stat)] ${statColor}`}
            />
            <span className="truncate">
              {t("detail.adjustStat").replace("{stat}", statLabel)}
            </span>
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={requestClose}
            aria-label={t("detail.close")}
            className="dex-btn flex size-9 shrink-0 !shadow-none items-center justify-center !rounded-full !text-lg !tracking-normal leading-none focus-visible:outline-2 focus-visible:outline-selected"
          >
            ×
          </button>
        </div>
        <div className="flex flex-col gap-5 p-4">
          <StatSlider
            id={`training-iv-${stat}`}
            label={t("detail.ivs")}
            value={iv}
            max={31}
            accentColor={accentColor}
            onChange={onChangeIv}
          />
          <StatSlider
            id={`training-ev-${stat}`}
            label={t("detail.evs")}
            value={ev}
            max={maxEv}
            accentColor={accentColor}
            onChange={onChangeEv}
          />
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-wider text-muted">
            <span>{t("detail.evLimits")}</span>
            <span aria-live="polite">
              {t("detail.remainingEvs").replace(
                "{count}",
                String(remainingEvs),
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="dex-btn self-start !shadow-none px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hud-light"
          >
            {t("detail.resetTraining")}
          </button>
        </div>
        <div className="border-t border-hud-light/20 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden" />
      </div>
    </div>,
    document.body,
  );
}
