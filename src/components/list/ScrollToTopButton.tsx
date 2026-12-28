"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { scrollTopButtonVisible } from "@/lib/pokedex/list/scroll-memory";

/**
 * A round button that takes you back to the top of the list. It only shows
 * while scrolling up (see `scrollTopButtonVisible`), so it never sits over the
 * cards while reading down, and it stays clear of the notch and home bar.
 */
export function ScrollToTopButton({ hidden = false }: { hidden?: boolean }) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    lastY.current = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        setVisible((was) => scrollTopButtonVisible(lastY.current, y, was));
        lastY.current = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const shown = visible && !hidden;
  return (
    <button
      type="button"
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        })
      }
      aria-label={t("list.scrollTop")}
      title={t("list.scrollTop")}
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      style={{
        bottom: "calc(1rem + env(safe-area-inset-bottom))",
        // Sits just right of the list (main is max-w-screen-2xl with px-4) when
        // there is room beside it, otherwise in the corner.
        right:
          "max(calc(1rem + env(safe-area-inset-right)), calc(50vw - 768px + 1rem - 2.75rem - 0.75rem))",
      }}
      className={`fixed z-40 flex size-11 items-center justify-center rounded-full border border-border/60 bg-surface/90 text-foreground shadow-md backdrop-blur transition duration-200 hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-selected ${
        shown
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 10l5-5 5 5" />
      </svg>
    </button>
  );
}
