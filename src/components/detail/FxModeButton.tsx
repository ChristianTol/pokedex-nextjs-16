import { useLanguage } from "@/hooks/useLanguage";
import type { FxMode } from "@/lib/fx/mode";

/** A round button in the toolbar that switches how the attack animations play. */
export function FxModeButton({ mode, onCycle }: { mode: FxMode; onCycle: () => void }) {
  const { t } = useLanguage();
  const label = `${t("detail.fx")}: ${t(`detail.fx.${mode}`)}`;
  return (
    <button
      type="button"
      onClick={onCycle}
      aria-label={label}
      title={label}
      className="dex-btn dex-btn-plain flex size-9 shrink-0 items-center justify-center !rounded-full !shadow-none border border-border text-foreground focus-visible:outline-2 focus-visible:outline-selected"
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {mode === "auto" && (
          <>
            {/* plays by itself: a play triangle in an arrow that goes round */}
            <path d="M13.3 8A5.3 5.3 0 1 1 11.6 4.1" />
            <path d="M13.5 1.8v3.2h-3.2" />
            <path d="M6.6 5.7v4.6l3.8-2.3z" fill="currentColor" />
          </>
        )}
        {mode === "tap" && (
          <>
            {/* only on a tap: a dot with rings, like a touch on the screen */}
            <circle cx="8" cy="8" r="1.8" fill="currentColor" stroke="none" />
            <circle cx="8" cy="8" r="4.2" />
            <circle cx="8" cy="8" r="6.8" strokeOpacity="0.45" />
          </>
        )}
        {mode === "off" && (
          <>
            {/* off: a play triangle with a line through it */}
            <path d="M5 3.5v9l7.5-4.5z" />
            <path d="M2 14L14 2" />
          </>
        )}
      </svg>
    </button>
  );
}
