export const SELECT_CLASS =
  "h-9 w-full min-w-0 rounded-lg border border-hud-light/30 bg-ink/30 px-2 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hud-light";


/** A field's label with a small reset icon that shows once it differs from the suggestion. */
export function FieldHeader({
  label,
  htmlFor,
  resetLabel,
  onReset,
}: {
  label: string;
  htmlFor?: string;
  resetLabel: string;
  onReset?: () => void;
}) {
  const className =
    "font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent";
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className={className}>
          {label}
        </label>
      ) : (
        <p className={className}>{label}</p>
      )}
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          aria-label={resetLabel}
          title={resetLabel}
          className="inline-flex size-6 items-center justify-center rounded-md text-sm text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">↺</span>
        </button>
      )}
    </div>
  );
}
