export function startTrainingStatSheetAnimation(
  panel: Pick<HTMLElement, "animate">,
  isMobile: boolean,
  prefersReducedMotion: boolean,
) {
  if (
    !isMobile ||
    prefersReducedMotion ||
    typeof panel.animate !== "function"
  ) {
    return null;
  }

  const animation = panel.animate(
    [{ transform: "translateY(100%)" }, { transform: "none" }],
    { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );

  return () => animation.cancel();
}

export type TrainingEditorAnimation = {
  finished: Promise<void>;
  cancel: () => void;
};

function trainingEditorAnimation(animations: Animation[]): TrainingEditorAnimation {
  return {
    finished: Promise.all(
      animations.map((animation) => animation.finished.catch(() => undefined)),
    ).then(() => undefined),
    cancel: () => animations.forEach((animation) => animation.cancel()),
  };
}

export function startTrainingStatEditorOpenAnimation(
  panel: Pick<HTMLElement, "animate">,
  prefersReducedMotion: boolean,
) {
  if (prefersReducedMotion || typeof panel.animate !== "function") {
    return null;
  }

  const animation = panel.animate(
    [
      { opacity: 0, transform: "scale(0.96)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );
  return () => animation.cancel();
}

export function startTrainingStatBackdropOpenAnimation(
  backdrop: Pick<HTMLElement, "animate">,
  prefersReducedMotion: boolean,
) {
  if (prefersReducedMotion || typeof backdrop.animate !== "function") return null;

  const animation = backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 220,
    easing: "ease-out",
  });
  return () => animation.cancel();
}

export function startTrainingStatEditorCloseAnimation(
  panel: Pick<HTMLElement, "animate">,
  backdrop: Pick<HTMLElement, "animate">,
  isMobile: boolean,
  prefersReducedMotion: boolean,
  current?: {
    panelOpacity: string;
    panelTransform: string;
    backdropOpacity: string;
  },
): TrainingEditorAnimation | null {
  if (
    prefersReducedMotion ||
    typeof panel.animate !== "function" ||
    typeof backdrop.animate !== "function"
  ) {
    return null;
  }

  const animations = isMobile
    ? [
        panel.animate(
          [
            { transform: current?.panelTransform ?? "translateY(0)" },
            { transform: "translateY(100%)" },
          ],
          {
            duration: 220,
            easing: "cubic-bezier(0.4, 0, 1, 1)",
            fill: "forwards",
          },
        ),
        backdrop.animate([{ opacity: current?.backdropOpacity ?? 1 }, { opacity: 0 }], {
          duration: 220,
          easing: "ease-in",
          fill: "forwards",
        }),
      ]
    : [
        panel.animate(
          [
            {
              opacity: current?.panelOpacity ?? 1,
              transform: current?.panelTransform ?? "scale(1)",
            },
            { opacity: 0, transform: "scale(0.96)" },
          ],
          { duration: 160, easing: "ease-in", fill: "forwards" },
        ),
        backdrop.animate([{ opacity: current?.backdropOpacity ?? 1 }, { opacity: 0 }], {
          duration: 160,
          easing: "ease-in",
          fill: "forwards",
        }),
      ];

  return trainingEditorAnimation(animations);
}

export function finishTrainingStatEditorClose(
  backdrop: { style: Pick<CSSStyleDeclaration, "visibility"> } | null,
  onClose: () => void,
) {
  if (backdrop) backdrop.style.visibility = "hidden";
  onClose();
}

export function scrollTrainingModalTo(
  modal: Pick<HTMLElement, "scrollTop" | "scrollTo">,
  scrollTop: number,
  smooth: boolean,
) {
  if (smooth) {
    modal.scrollTo({ top: scrollTop, behavior: "smooth" });
  } else {
    modal.scrollTop = scrollTop;
  }
}

export function cancelTrainingModalScroll(
  modal: Pick<HTMLElement, "scrollTop">,
) {
  modal.scrollTop = modal.scrollTop;
}
