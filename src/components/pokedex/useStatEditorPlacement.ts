import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import {
  cancelTrainingModalScroll,
  scrollTrainingModalTo,
} from "./training-stat-editor-animation";
import {
  TRAINING_STAT_EDITOR_DESKTOP_WIDTH,
  TRAINING_STAT_EDITOR_MOBILE_QUERY,
  trainingChartFit,
  trainingChartTargetScrollTop,
  trainingDesktopEditorPosition,
  type DesktopEditorPlacement,
  type DesktopEditorPosition,
  type TrainingChartMeasure,
} from "./training-stat-editor-layout";

/**
 * Places the editor and the chart it is about. The chart is scaled to fit
 * and scrolled clear of the sheet (a phone) or of the floating panel
 * (desktop), and follows resizes and scrolling; `setDesktopPosition` gets the
 * place of the panel on desktop (null on a phone and on cleanup).
 */
export function useStatEditorPlacement({
  panelRef,
  isClosingRef,
  chartElement,
  chartScale,
  onChartScaleChange,
  setDesktopPosition,
}: {
  panelRef: RefObject<HTMLDivElement | null>;
  isClosingRef: RefObject<boolean>;
  chartElement: HTMLElement | null;
  chartScale: number;
  onChartScaleChange: (scale: number) => void;
  setDesktopPosition: (position: DesktopEditorPosition | null) => void;
}) {
  const chartScaleRef = useRef(chartScale);

  useEffect(() => {
    chartScaleRef.current = chartScale;
  }, [chartScale]);

  useLayoutEffect(() => {
    const modal = document.querySelector<HTMLElement>(
      "[data-training-modal-scroll]",
    );
    const headers = modal
      ? [
          ...modal.querySelectorAll<HTMLElement>(
            "[data-training-modal-header]",
          ),
        ]
      : [];
    // The header, and the tabs under it, stay over the content; blocks
    // that are not displayed (`contents`) have no box and count as zero.
    const header = {
      getBoundingClientRect: () => ({
        bottom: Math.max(
          0,
          ...headers.map((element) => element.getBoundingClientRect().bottom),
        ),
      }),
    };
    const panel = panelRef.current;
    if (!chartElement || !modal || headers.length === 0 || !panel) return;

    // The chart is scrolled up above the sheet, which needs room under the
    // content. The tab usually ends soon after the chart, so on a phone only
    // the missing room is added while the sheet is open (the sheet may cover
    // what is left) and it is removed again afterwards.
    const originalPaddingBottom = modal.style.paddingBottom;
    let addedPadding = 0;

    let positionFrame = 0;
    let scrollFrame = 0;
    let editorFrame = 0;
    let shouldAnimateInitialScroll = true;
    let hasSmoothScroll = false;
    let desktopPlacement: DesktopEditorPlacement | undefined;

    const visibleChart =
      chartElement.querySelector<HTMLElement>("[data-ev-radar-visual]") ??
      chartElement;

    const positionDesktopEditor = () => {
      if (isClosingRef.current) return;
      const modalRect = modal.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      const chartRect = visibleChart.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const position = trainingDesktopEditorPosition({
        modalLeft: modalRect.left,
        modalRight: modalRect.right,
        visibleTop: Math.max(modalRect.top, headerRect.bottom),
        visibleBottom: modalRect.bottom,
        chartLeft: chartRect.left,
        chartRight: chartRect.right,
        chartTop: chartRect.top,
        chartHeight: chartRect.height,
        panelWidth: TRAINING_STAT_EDITOR_DESKTOP_WIDTH,
        panelHeight: panelRect.height,
        viewportWidth: window.innerWidth,
        placement: desktopPlacement,
      });
      desktopPlacement = position.placement;
      setDesktopPosition(position);
    };

    /** What is on screen now, as the placement of the chart needs it. */
    const measureChart = (isMobile: boolean): TrainingChartMeasure => {
      const modalRect = modal.getBoundingClientRect();
      const chartRect = visibleChart.getBoundingClientRect();
      return {
        isMobile,
        modalTop: modalRect.top,
        modalBottom: modalRect.bottom,
        headerBottom: header.getBoundingClientRect().bottom,
        backdropBottom: panel.parentElement?.getBoundingClientRect().bottom,
        panelHeight: panel.offsetHeight,
        chartTop: chartRect.top,
        chartHeight: chartRect.height,
        scrollTop: modal.scrollTop,
        scrollHeight: modal.scrollHeight,
        clientHeight: modal.clientHeight,
      };
    };

    const positionChart = () => {
      if (isClosingRef.current) return;
      cancelAnimationFrame(positionFrame);
      cancelAnimationFrame(scrollFrame);
      cancelAnimationFrame(editorFrame);
      positionFrame = requestAnimationFrame(() => {
        positionFrame = 0;
        if (isClosingRef.current) return;
        const isMobile = window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches;
        if (isMobile) {
          setDesktopPosition(null);
        } else {
          addedPadding = 0;
          modal.style.paddingBottom = originalPaddingBottom;
        }

        const fit = trainingChartFit({
          ...measureChart(isMobile),
          chartScale: chartScaleRef.current,
          addedPadding,
        });
        onChartScaleChange(fit.scale);
        if (isMobile) {
          addedPadding = fit.addedPadding;
          modal.style.paddingBottom = addedPadding
            ? `${addedPadding}px`
            : originalPaddingBottom;
        }

        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          if (isClosingRef.current) return;
          const nextScrollTop = trainingChartTargetScrollTop(
            measureChart(isMobile),
          );
          const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          const smoothInitialScroll =
            shouldAnimateInitialScroll && !prefersReducedMotion;
          scrollTrainingModalTo(modal, nextScrollTop, smoothInitialScroll);
          shouldAnimateInitialScroll = false;
          if (smoothInitialScroll) hasSmoothScroll = true;

          if (!isMobile) {
            editorFrame = requestAnimationFrame(() => {
              editorFrame = 0;
              if (isClosingRef.current) return;
              positionDesktopEditor();
            });
          }
        });
      });
    };

    const updateDesktopEditorPosition = () => {
      if (!window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches) {
        positionDesktopEditor();
      }
    };

    positionChart();
    window.addEventListener("resize", positionChart);
    window.visualViewport?.addEventListener("resize", positionChart);
    modal.addEventListener("scroll", updateDesktopEditorPosition);

    return () => {
      cancelAnimationFrame(positionFrame);
      cancelAnimationFrame(scrollFrame);
      cancelAnimationFrame(editorFrame);
      window.removeEventListener("resize", positionChart);
      window.visualViewport?.removeEventListener("resize", positionChart);
      modal.removeEventListener("scroll", updateDesktopEditorPosition);
      modal.style.paddingBottom = originalPaddingBottom;
      if (hasSmoothScroll) cancelTrainingModalScroll(modal);
      setDesktopPosition(null);
      onChartScaleChange(1);
    };
  }, [
    chartElement,
    onChartScaleChange,
    panelRef,
    isClosingRef,
    setDesktopPosition,
  ]);
}
