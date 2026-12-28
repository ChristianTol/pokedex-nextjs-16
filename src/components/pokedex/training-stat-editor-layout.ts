export const TRAINING_STAT_EDITOR_BACKDROP_CLASS =
  "fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-4";

export const TRAINING_STAT_EDITOR_DIMMER_CLASS =
  "pointer-events-none absolute inset-0 bg-black/20";

export const TRAINING_STAT_EDITOR_MOBILE_QUERY = "(max-width: 767px)";

/** Natural desktop panel width (Tailwind `max-w-md`); never re-measured. */
export const TRAINING_STAT_EDITOR_DESKTOP_WIDTH = 448;

export function trainingStatSheetTop(backdropBottom: number, panelHeight: number) {
  return backdropBottom - panelHeight;
}

export type DesktopEditorPosition = {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  placement: "left" | "right";
};

export type DesktopEditorPlacement = DesktopEditorPosition["placement"];

export type TrainingChartLayoutInput = {
  modalTop: number;
  modalBottom: number;
  headerBottom: number;
  sheetTop: number;
  chartTop: number;
  chartHeight: number;
  chartScale: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

export type TrainingChartScrollInput = Omit<TrainingChartLayoutInput, "chartScale">;

export function trainingChartScrollTop({
  modalTop,
  modalBottom,
  headerBottom,
  sheetTop,
  chartTop,
  chartHeight,
  scrollTop,
  scrollHeight,
  clientHeight,
}: TrainingChartScrollInput) {
  const visibleTop = Math.max(modalTop, headerBottom);
  const visibleBottom = Math.min(modalBottom, sheetTop);
  const visibleCenter = (visibleTop + visibleBottom) / 2;
  const chartCenter = chartTop + chartHeight / 2;
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);

  return Math.min(
    maxScrollTop,
    Math.max(0, scrollTop + chartCenter - visibleCenter),
  );
}

export function trainingChartLayout({
  chartHeight,
  chartScale,
  ...input
}: TrainingChartLayoutInput) {
  const visibleTop = Math.max(input.modalTop, input.headerBottom);
  const visibleBottom = Math.min(input.modalBottom, input.sheetTop);
  const availableHeight = Math.max(0, visibleBottom - visibleTop - 24);
  const unscaledChartHeight = chartHeight / Math.max(chartScale, 0.01);
  const scale =
    availableHeight > 0 && unscaledChartHeight > 0
      ? Math.min(1, Math.max(0.4, availableHeight / unscaledChartHeight))
      : 1;

  return {
    scale,
    scrollTop: trainingChartScrollTop({
      ...input,
      chartHeight: unscaledChartHeight * scale,
    }),
  };
}

export function trainingDesktopEditorPosition({
  modalLeft,
  modalRight,
  visibleTop,
  visibleBottom,
  chartLeft,
  chartRight,
  chartTop,
  chartHeight,
  panelWidth,
  panelHeight,
  viewportWidth,
  placement,
}: {
  modalLeft: number;
  modalRight: number;
  visibleTop: number;
  visibleBottom: number;
  chartLeft: number;
  chartRight: number;
  chartTop: number;
  chartHeight: number;
  panelWidth: number;
  panelHeight: number;
  viewportWidth: number;
  placement?: DesktopEditorPlacement;
}): DesktopEditorPosition {
  const gap = 16;
  const edge = 16;
  const leftBound = Math.max(modalLeft, edge);
  const rightBound = Math.min(modalRight, viewportWidth - edge);
  const leftSpace = Math.max(0, chartLeft - leftBound - gap);
  const rightSpace = Math.max(0, rightBound - chartRight - gap);
  const placeRight = placement ? placement === "right" : rightSpace >= leftSpace;
  const availableSpace = placeRight ? rightSpace : leftSpace;
  const width = Math.min(panelWidth, Math.max(1, availableSpace));
  const minLeft = leftBound;
  const maxLeft = Math.max(minLeft, rightBound - width);
  const left = Math.min(
    maxLeft,
    Math.max(minLeft, placeRight ? chartRight + gap : chartLeft - gap - width),
  );
  const maxHeight = Math.max(160, visibleBottom - visibleTop - 24);
  const height = Math.min(panelHeight, maxHeight);
  const top = Math.min(
    visibleBottom - height - 12,
    Math.max(visibleTop + 12, chartTop + chartHeight / 2 - height / 2),
  );

  return {
    left,
    top,
    width,
    maxHeight,
    placement: placeRight ? "right" : "left",
  };
}
