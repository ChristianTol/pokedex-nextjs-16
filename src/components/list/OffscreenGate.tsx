"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** How far outside the screen a card is still kept rendered. */
const MARGIN = "1500px 0px";

/**
 * Renders its children only while they are near the screen. Far away, an empty
 * box of the same shape takes their place, so the grid and the scroll position
 * stay exactly the same. The list only grows while you scroll, so without this
 * every card (image, layers, animations) stays in memory, and iOS reloads the
 * page when that gets too much.
 *
 * `placeholderClassName` must give the box the height of the real card.
 */
export function OffscreenGate({
  children,
  placeholderClassName,
}: {
  children: ReactNode;
  placeholderClassName: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Starts true, so the server render and the first paint show the cards.
  const [near, setNear] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { rootMargin: MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref}>
      {near ? children : <div aria-hidden="true" className={placeholderClassName} />}
    </div>
  );
}
