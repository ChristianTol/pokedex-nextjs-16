import { useCallback, useEffect, useRef, type RefObject } from "react";
import {
  cancelTrainingModalScroll,
  finishTrainingStatEditorClose,
  startTrainingStatEditorCloseAnimation,
  type TrainingEditorAnimation,
} from "./training-stat-editor-animation";
import { TRAINING_STAT_EDITOR_MOBILE_QUERY } from "./training-stat-editor-layout";

/**
 * Closing the editor: the panel and the backdrop animate out from where they
 * are, then `onClose` runs. `isClosingRef` tells the other effects to stop
 * positioning once the close has begun.
 */
export function useStatEditorClose({
  overlayRef,
  panelRef,
  backdropRef,
  onClose,
}: {
  overlayRef: RefObject<HTMLDivElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  backdropRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  const isMountedRef = useRef(false);
  const isClosingRef = useRef(false);
  const closeAnimationRef = useRef<TrainingEditorAnimation | null>(null);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    const modal = document.querySelector<HTMLElement>(
      "[data-training-modal-scroll]",
    );
    if (modal) cancelTrainingModalScroll(modal);

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const panelStyle = panel ? window.getComputedStyle(panel) : null;
    const backdropStyle = backdrop ? window.getComputedStyle(backdrop) : null;
    const closeAnimation =
      panel && backdrop && panelStyle && backdropStyle
        ? startTrainingStatEditorCloseAnimation(
            panel,
            backdrop,
            window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches,
            window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            {
              panelOpacity: panelStyle.opacity,
              panelTransform: panelStyle.transform,
              backdropOpacity: backdropStyle.opacity,
            },
          )
        : null;

    if (!closeAnimation) {
      onClose();
      return;
    }

    isClosingRef.current = true;
    closeAnimationRef.current = closeAnimation;
    void closeAnimation.finished.then(() => {
      if (!isMountedRef.current || closeAnimationRef.current !== closeAnimation) {
        return;
      }
      closeAnimationRef.current = null;
      finishTrainingStatEditorClose(overlayRef.current, onClose);
    });
  }, [onClose, overlayRef, panelRef, backdropRef]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      closeAnimationRef.current?.cancel();
      closeAnimationRef.current = null;
    };
  }, []);

  return { requestClose, isClosingRef };
}
