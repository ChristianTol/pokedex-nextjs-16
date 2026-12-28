"use client";

import { useRef, useState } from "react";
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
      <span className="flex items-center justify-between gap-3 text-sm font-medium">
        {label}
        <output htmlFor={id} className="tabular-nums text-muted">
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
        style={{ accentColor }}
        className="w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
        className="relative flex max-h-[85dvh] w-full flex-col overflow-y-auto rounded-t-2xl border-t border-border bg-surface shadow-2xl md:max-w-md md:rounded-2xl md:border"
        style={
          !isMobileViewport && desktopPosition
            ? {
                position: "fixed",
                left: desktopPosition.left,
                top: desktopPosition.top,
                width: desktopPosition.width,
                maxWidth: "none",
                maxHeight: desktopPosition.maxHeight,
              }
            : !isMobileViewport && !desktopPosition
              ? { opacity: 0, pointerEvents: "none" }
              : undefined
        }
      >
        <div className="flex items-center justify-between gap-3 border-b border-border/50 px-4 py-3">
          <h2
            id="training-stat-editor-title"
            className="flex min-w-0 items-center gap-2 text-lg font-semibold"
          >
            <span
              aria-hidden="true"
              className={`size-3 shrink-0 rounded-full ${statColor}`}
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
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-lg leading-none hover:bg-border focus-visible:outline-2 focus-visible:outline-selected"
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
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted">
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
            className="self-start rounded-lg border border-border/50 bg-surface-muted px-3 py-2 text-sm font-medium hover:bg-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {t("detail.resetTraining")}
          </button>
        </div>
        <div className="border-t border-border/50 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden" />
      </div>
    </div>,
    document.body,
  );
}
