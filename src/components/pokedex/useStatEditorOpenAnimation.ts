import { useLayoutEffect, useRef, type RefObject } from "react";
import {
  startTrainingStatBackdropOpenAnimation,
  startTrainingStatEditorOpenAnimation,
  startTrainingStatSheetAnimation,
} from "./training-stat-editor-animation";
import { TRAINING_STAT_EDITOR_MOBILE_QUERY } from "./training-stat-editor-layout";

/**
 * How the editor appears: the backdrop fades in and, on a phone, the sheet
 * slides up at once. On desktop the panel only appears once it has a place
 * next to the chart (`hasDesktopPlacement`).
 */
export function useStatEditorOpenAnimation({
  panelRef,
  backdropRef,
  isClosingRef,
  hasDesktopPlacement,
}: {
  panelRef: RefObject<HTMLDivElement | null>;
  backdropRef: RefObject<HTMLDivElement | null>;
  isClosingRef: RefObject<boolean>;
  hasDesktopPlacement: boolean;
}) {
  const hasStartedDesktopOpeningAnimationRef = useRef(false);

  useLayoutEffect(() => {
    const backdrop = backdropRef.current;
    if (!backdrop) return;

    const cancelAnimation = startTrainingStatBackdropOpenAnimation(
      backdrop,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    return () => cancelAnimation?.();
  }, [backdropRef]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const cancelAnimation = startTrainingStatSheetAnimation(
      panel,
      window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );

    return () => cancelAnimation?.();
  }, [panelRef]);

  useLayoutEffect(() => {
    if (
      !hasDesktopPlacement ||
      isClosingRef.current ||
      window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches ||
      hasStartedDesktopOpeningAnimationRef.current
    ) {
      return;
    }

    hasStartedDesktopOpeningAnimationRef.current = true;
    const panel = panelRef.current;
    if (!panel) return;

    const cancelAnimation = startTrainingStatEditorOpenAnimation(
      panel,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );

    return () => cancelAnimation?.();
  }, [hasDesktopPlacement, panelRef, isClosingRef]);
}
