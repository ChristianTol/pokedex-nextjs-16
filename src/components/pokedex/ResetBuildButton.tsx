"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/hooks/useLanguage";

/** A button that, after an "are you sure" window, puts a build back to the suggestion. */
export function ResetBuildButton({ onReset }: { onReset: () => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-8 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        ↺ {t("build.reset")}
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label={t("build.reset")}
              className="grid w-full max-w-sm gap-4 rounded-2xl border border-border bg-background p-5 shadow-xl"
            >
              <p className="text-sm leading-relaxed">
                {t("build.resetConfirm")}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setOpen(false)}
                  className="h-9 rounded-lg border border-border/50 px-4 text-sm font-medium hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  {t("build.cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onReset();
                  }}
                  className="h-9 rounded-lg bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  {t("build.resetConfirmAction")}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
