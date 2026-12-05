"use client";

import { useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";

const CLAMP_FROM = 110;

/** Muted text of two lines at most; longer text opens with a button. */
export function ClampedText({ text }: { text: string | null }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const long = text.length > CLAMP_FROM;
  return (
    <span className="grid justify-items-start gap-0.5">
      <span
        className={`text-xs text-muted ${long && !open ? "line-clamp-2" : ""}`}
      >
        {text}
      </span>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="text-xs font-medium text-muted underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {open ? t("ai.showLess") : t("ai.showMore")}
        </button>
      )}
    </span>
  );
}
