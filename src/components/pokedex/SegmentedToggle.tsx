import { useEffect, useRef } from "react";

/** A switch that shows all its options, so it is clear what it toggles. */
export function SegmentedToggle({
  options,
  active,
  onChange,
  compact = false,
  scrollable = false,
}: {
  options: readonly string[];
  /** Index of the option that is on. */
  active: number;
  onChange: (index: number) => void;
  /** Smaller buttons, for tight spots such as a card header. */
  compact?: boolean;
  /**
   * Stays within its container and scrolls sideways when the options do not
   * fit, keeping the active one in view.
   */
  scrollable?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = ref.current;
    const button = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!scrollable || !list || !button) return;
    const left = button.offsetLeft - list.offsetLeft;
    const right = left + button.offsetWidth;
    if (left < list.scrollLeft) list.scrollLeft = left;
    else if (right > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = right - list.clientWidth;
    }
  }, [active, scrollable]);

  return (
    <div
      ref={ref}
      className={`inline-flex rounded-full border border-border/50 p-0.5 text-xs ${
        scrollable ? "max-w-full overflow-x-auto [scrollbar-width:none]" : ""
      }`}
    >
      {options.map((label, index) => (
        <button
          key={`${index}:${label}`}
          type="button"
          aria-pressed={active === index}
          onClick={() => onChange(index)}
          className={`rounded-full transition ${
            scrollable ? "max-w-40 shrink-0 truncate whitespace-nowrap" : ""
          } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            compact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1"
          } ${
            active === index
              ? "bg-selected font-medium text-selected-text"
              : "text-muted hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
