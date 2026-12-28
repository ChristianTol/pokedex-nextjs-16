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

/** What is measured of the modal, the sheet and the chart for the chart's placement. */
export type TrainingChartMeasure = {
  isMobile: boolean;
  modalTop: number;
  modalBottom: number;
  headerBottom: number;
  /** Bottom of the backdrop the sheet sits in; undefined when it cannot be measured. */
  backdropBottom: number | undefined;
  panelHeight: number;
  chartTop: number;
  chartHeight: number;
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

/**
 * Where the chart must stay clear of: the top of the sheet on a phone, the
 * bottom of the modal (less a margin) on desktop, where the editor floats.
 */
export function trainingChartSheetTop({
  isMobile,
  backdropBottom,
  modalBottom,
  panelHeight,
}: Pick<
  TrainingChartMeasure,
  "isMobile" | "backdropBottom" | "modalBottom" | "panelHeight"
>) {
  return isMobile
    ? trainingStatSheetTop(backdropBottom ?? modalBottom, panelHeight)
    : modalBottom - 16;
}

/**
 * The scale the chart needs to fit above the sheet and, on a phone, the room
 * to add under the content so the chart can be scrolled clear of the sheet
 * (the tab usually ends soon after the chart). `addedPadding` is the room
 * that is added now and is part of `scrollHeight`; on desktop none is needed.
 */
export function trainingChartFit({
  chartScale,
  addedPadding,
  ...measure
}: TrainingChartMeasure & { chartScale: number; addedPadding: number }) {
  const sheetTop = trainingChartSheetTop(measure);
  const layout = trainingChartLayout({ ...measure, sheetTop, chartScale });
  if (!measure.isMobile) return { scale: layout.scale, addedPadding: 0 };

  // Where the chart has to be scrolled to, without the limit of the content,
  // against how far the content scrolls by itself.
  const wanted = trainingChartScrollTop({
    ...measure,
    sheetTop,
    chartHeight:
      (measure.chartHeight / Math.max(chartScale, 0.01)) * layout.scale,
    scrollHeight: Number.POSITIVE_INFINITY,
  });
  const naturalMax = measure.scrollHeight - addedPadding - measure.clientHeight;
  return {
    scale: layout.scale,
    addedPadding: Math.max(0, Math.ceil(wanted - naturalMax)),
  };
}

/** The scroll position that centres the chart in the room the sheet leaves. */
export function trainingChartTargetScrollTop(measure: TrainingChartMeasure) {
  return trainingChartScrollTop({
    ...measure,
    sheetTop: trainingChartSheetTop(measure),
  });
}
