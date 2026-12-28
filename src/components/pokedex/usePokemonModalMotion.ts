import {
  useCallback,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";

const OPEN_MS = 340;
const CLOSE_MS = 240;
const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";
export { EASING };

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Transform that makes the panel look like the given card rect. */
function transformFrom(card: DOMRect, panel: DOMRect) {
  const scale = card.width / panel.width;
  const dx = card.left + card.width / 2 - (panel.left + panel.width / 2);
  const dy = card.top + card.height / 2 - (panel.top + panel.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${scale})`;
}

/**
 * The window grows out of the clicked card on mount, and `requestClose`
 * shrinks it back into the card (if still on screen) before `onClose` runs.
 */
export function usePokemonModalMotion({
  panelRef,
  backdropRef,
  entryId,
  originRect,
  onClose,
}: {
  panelRef: RefObject<HTMLDivElement | null>;
  backdropRef: RefObject<HTMLDivElement | null>;
  entryId: number;
  originRect: DOMRect | null | undefined;
  onClose: () => void;
}) {
  const closingRef = useRef(false);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop || prefersReducedMotion()) return;

    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: OPEN_MS,
      easing: "ease-out",
    });
    const from = originRect
      ? { transform: transformFrom(originRect, panel.getBoundingClientRect()) }
      : { transform: "scale(0.94)" };
    panel.animate(
      [
        { ...from, opacity: originRect ? 0.6 : 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: OPEN_MS, easing: EASING },
    );
    // Only on mount; later changes of the origin must not replay the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestClose = useCallback(() => {
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (closingRef.current) return;
    closingRef.current = true;

    if (!panel || !backdrop || prefersReducedMotion()) {
      onClose();
      return;
    }

    // Shrink back into the card if it is still on screen.
    const card = document
      .querySelector(`[data-pokemon-card="${entryId}"]`)
      ?.getBoundingClientRect();
    const cardVisible =
      card && card.bottom > 0 && card.top < window.innerHeight;
    const to = cardVisible
      ? transformFrom(card, panel.getBoundingClientRect())
      : "scale(0.94)";

    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: CLOSE_MS,
      easing: "ease-in",
      fill: "forwards",
    });
    panel
      .animate(
        [
          { transform: "none", opacity: 1 },
          { transform: to, opacity: cardVisible ? 0.6 : 0 },
        ],
        { duration: CLOSE_MS, easing: "ease-in", fill: "forwards" },
      )
      .finished.then(onClose, onClose);
  }, [entryId, onClose, panelRef, backdropRef]);

  return { requestClose, closingRef };
}
