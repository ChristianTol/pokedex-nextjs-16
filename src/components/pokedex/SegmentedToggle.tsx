/** A switch that shows all its options, so it is clear what it toggles. */
export function SegmentedToggle({
  options,
  active,
  onChange,
  compact = false,
}: {
  options: readonly string[];
  /** Index of the option that is on. */
  active: number;
  onChange: (index: number) => void;
  /** Smaller buttons, for tight spots such as a card header. */
  compact?: boolean;
}) {
  return (
    <div className="inline-flex rounded-full border border-border/50 p-0.5 text-xs">
      {options.map((label, index) => (
        <button
          key={`${index}:${label}`}
          type="button"
          aria-pressed={active === index}
          onClick={() => onChange(index)}
          className={`rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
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
