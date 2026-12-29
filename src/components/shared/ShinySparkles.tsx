import type { CSSProperties } from "react";

/** Position (in %), size (in px) and timing of every twinkling star. */
const STARS = [
  { x: 18, y: 22, size: 14, delay: 0, dur: 2.4, dx: -6, dy: -14 },
  { x: 76, y: 16, size: 10, delay: 0.7, dur: 3.1, dx: 8, dy: -10 },
  { x: 86, y: 52, size: 16, delay: 1.4, dur: 2.7, dx: 6, dy: -16 },
  { x: 24, y: 66, size: 10, delay: 2.1, dur: 3.3, dx: -8, dy: -12 },
  { x: 56, y: 82, size: 12, delay: 0.35, dur: 2.9, dx: 4, dy: -18 },
  { x: 50, y: 34, size: 9, delay: 1.05, dur: 2.2, dx: -4, dy: -10 },
  { x: 34, y: 44, size: 8, delay: 1.7, dur: 2.6, dx: 5, dy: -12 },
  { x: 68, y: 70, size: 11, delay: 0.2, dur: 3, dx: -5, dy: -15 },
] as const;

/**
 * Twinkling stars on top of a shiny Pokémon. Put it inside a `relative`
 * box the size of the picture; it ignores the pointer and is hidden from
 * screen readers.
 */
export function ShinySparkles() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
    >
      {STARS.map((star) => (
        <svg
          key={`${star.x}-${star.y}`}
          viewBox="0 0 24 24"
          className="shiny-sparkle absolute"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.size,
            height: star.size,
            animationDelay: `${star.delay}s`,
            "--dur": `${star.dur}s`,
            "--dx": `${star.dx}px`,
            "--dy": `${star.dy}px`,
          } as CSSProperties}
        >
          <path
            d="M12 0c.8 6.4 4.4 10.4 12 12-7.6 1.6-11.2 5.6-12 12-.8-6.4-4.4-10.4-12-12 7.6-1.6 11.2-5.6 12-12z"
            fill="currentColor"
          />
        </svg>
      ))}
    </div>
  );
}
