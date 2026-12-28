"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/hooks/useLanguage";
import {
  startTrainingStatBackdropOpenAnimation,
  startTrainingStatEditorCloseAnimation,
  startTrainingStatEditorOpenAnimation,
  startTrainingStatSheetAnimation,
  TRAINING_STAT_EDITOR_MOBILE_QUERY,
} from "@/components/training/stat-editor/TrainingStatEditor";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = () =>
  window.matchMedia(TRAINING_STAT_EDITOR_MOBILE_QUERY).matches;

const DESKTOP_WIDTH = 320;
const DESKTOP_GAP = 8;

/**
 * The "are you sure" window: a sheet sliding up from the bottom on mobile,
 * like the EV/IV editor. On desktop it opens next to the button, without a
 * backdrop, and closes on a click elsewhere.
 */
function ResetDialog({
  anchor,
  onConfirm,
  onClose,
}: {
  anchor: HTMLElement | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const panelRef = useRef<HTMLDivElement>(null);
  const dimmerRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const [mobile] = useState(isMobile);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);

  // Runs `done` after the closing animation, at once when there is none.
  const close = useCallback((done: () => void) => {
    if (closing.current) return;
    closing.current = true;
    const panel = panelRef.current;
    const dimmer = dimmerRef.current;
    const animation =
      panel && dimmer
        ? startTrainingStatEditorCloseAnimation(
            panel,
            dimmer,
            true,
            reducedMotion(),
          )
        : null;
    if (!animation) return done();
    void animation.finished.then(done);
  }, []);
  const cancel = useCallback(
    () => (mobile ? close(onClose) : onClose()),
    [mobile, close, onClose],
  );

  // Desktop: beside the button, or under it when there is no room to the left.
  const place = useCallback(() => {
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    const rect = anchor.getBoundingClientRect();
    const { height } = panel.getBoundingClientRect();
    const fitsLeft = rect.left - DESKTOP_WIDTH - DESKTOP_GAP >= DESKTOP_GAP;
    const left = fitsLeft
      ? rect.left - DESKTOP_WIDTH - DESKTOP_GAP
      : Math.max(
          DESKTOP_GAP,
          Math.min(
            rect.right - DESKTOP_WIDTH,
            window.innerWidth - DESKTOP_WIDTH - DESKTOP_GAP,
          ),
        );
    const top = fitsLeft ? rect.top : rect.bottom + DESKTOP_GAP;
    setPosition({
      left,
      top: Math.max(
        DESKTOP_GAP,
        Math.min(top, window.innerHeight - height - DESKTOP_GAP),
      ),
    });
  }, [anchor]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (mobile) {
      const dimmer = dimmerRef.current;
      const cancelDimmer = dimmer
        ? startTrainingStatBackdropOpenAnimation(dimmer, reducedMotion())
        : null;
      const cancelPanel = startTrainingStatSheetAnimation(
        panel,
        true,
        reducedMotion(),
      );
      return () => {
        cancelDimmer?.();
        cancelPanel?.();
      };
    }
    place();
  }, [mobile, place]);

  const placed = position !== null;
  useLayoutEffect(() => {
    if (mobile || !placed || !panelRef.current) return;
    const cancelPanel = startTrainingStatEditorOpenAnimation(
      panelRef.current,
      reducedMotion(),
    );
    return () => cancelPanel?.();
  }, [mobile, placed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    document.addEventListener("keydown", onKeyDown);
    if (mobile) {
      const overflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.removeEventListener("keydown", onKeyDown);
        document.body.style.overflow = overflow;
      };
    }
    const onPointerDown = (event: Event) => {
      const target = event.target as Node;
      // The button itself toggles the window.
      if (panelRef.current?.contains(target) || anchor?.contains(target))
        return;
      cancel();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [mobile, anchor, cancel, place]);

  const content = (
    <>
      <p className="text-sm leading-relaxed">{t("build.resetConfirm")}</p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={cancel}
          className="h-9 cursor-pointer rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {t("build.cancel")}
        </button>
        <button
          type="button"
          onClick={() => {
            const done = () => {
              onClose();
              onConfirm();
            };
            if (mobile) close(done);
            else done();
          }}
          className="h-9 cursor-pointer rounded-lg bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {t("build.resetConfirmAction")}
        </button>
      </div>
    </>
  );

  if (!mobile) {
    return createPortal(
      <div
        ref={panelRef}
        role="alertdialog"
        aria-label={t("build.reset")}
        className="fixed z-[60] grid gap-4 rounded-2xl border border-border bg-surface p-4 shadow-2xl"
        style={{
          width: DESKTOP_WIDTH,
          left: position?.left ?? 0,
          top: position?.top ?? 0,
          opacity: position ? undefined : 0,
        }}
      >
        {content}
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) cancel();
      }}
    >
      <div
        ref={dimmerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black/40"
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-label={t("build.reset")}
        className="relative grid w-full gap-4 rounded-t-2xl border-t border-border bg-surface p-4 shadow-2xl"
      >
        {content}
      </div>
    </div>,
    document.body,
  );
}

/** A button that, after an "are you sure" window, puts a build back to the suggestion. */
export function ResetBuildButton({ onReset }: { onReset: () => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="h-8 cursor-pointer rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        ↺ {t("build.reset")}
      </button>
      {open && (
        <ResetDialog
          anchor={anchor}
          onConfirm={onReset}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
