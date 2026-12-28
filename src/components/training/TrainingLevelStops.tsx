import type { MouseEvent, PointerEvent } from "react";
import { trainingRangeValueAtPointer } from "@/components/training/stat-editor/TrainingStatEditor";

const TRAINING_LEVEL_STOPS = [20, 40, 60, 80] as const;

export function TrainingLevelStops({
  level,
  onSelectLevel,
  levelLabel,
}: {
  level: number;
  onSelectLevel: (level: number) => void;
  levelLabel: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {TRAINING_LEVEL_STOPS.map((stop) => (
        <button
          key={stop}
          type="button"
          aria-label={`${levelLabel} ${stop}`}
          aria-pressed={level === stop}
          title={`${levelLabel} ${stop}`}
          onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onSelectLevel(stop);
          }}
          onPointerMove={(event: PointerEvent<HTMLButtonElement>) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;

            const bounds =
              event.currentTarget.parentElement?.getBoundingClientRect();
            if (!bounds) return;

            onSelectLevel(
              trainingRangeValueAtPointer(event.clientX, bounds, 1, 100),
            );
          }}
          onClick={(event: MouseEvent<HTMLButtonElement>) => {
            if (event.detail === 0) onSelectLevel(stop);
          }}
          style={{
            left: `calc(${((stop - 1) / 99) * 100}% + ${8 - ((stop - 1) / 99) * 16}px)`,
          }}
          className="group pointer-events-auto absolute top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] dark:focus-visible:outline-[#6ee7b7]"
        >
          <span
            aria-hidden="true"
            className={`rounded-full transition-transform group-hover:scale-125 group-focus-visible:scale-125 ${
              level === stop
                ? "size-3 border-2 border-[#047857] bg-[#047857] dark:border-[#6ee7b7] dark:bg-[#6ee7b7]"
                : "size-2 bg-border"
            }`}
          />
        </button>
      ))}
    </div>
  );
}
