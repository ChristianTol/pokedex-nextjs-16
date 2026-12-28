import { useLanguage } from "@/hooks/useLanguage";

/** The Pokémon before or after this one in the list. */
export type Neighbor = { id: number; name: string };

export function NeighborButton({
  direction,
  neighbor,
  onSelect,
}: {
  direction: "previous" | "next";
  neighbor: Neighbor | null;
  onSelect: (id: number) => void;
}) {
  const { t } = useLanguage();
  const label = t(direction === "previous" ? "detail.previous" : "detail.next");
  return (
    <button
      type="button"
      disabled={!neighbor}
      onClick={() => neighbor && onSelect(neighbor.id)}
      aria-label={neighbor ? `${label}: ${neighbor.name}` : label}
      className="flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-selected disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={direction === "previous" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} />
      </svg>
    </button>
  );
}
