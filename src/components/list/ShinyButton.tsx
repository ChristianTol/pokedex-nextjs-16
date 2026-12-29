import { SparkleIcon } from "@/components/shared/SparkleIcon";

type Props = {
  active: boolean;
  /** Accessible name, e.g. "Pikachu toon shiny-versie". */
  label: string;
  onToggle: () => void;
  className?: string;
};

export function ShinyButton({ active, label, onToggle, className }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label={label}
      className={`flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-selected ${
        active
          ? "text-selected drop-shadow-[0_0_6px_var(--selected)]"
          : "text-foreground/70 hover:text-accent"
      } ${className ?? ""}`}
    >
      <SparkleIcon filled={active} className="size-5" />
    </button>
  );
}
