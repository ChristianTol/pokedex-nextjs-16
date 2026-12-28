import { useEffect, type RefObject } from "react";
import type { Neighbor } from "./NeighborButton";

const FOCUSABLE =
  'button:not(:disabled), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keyboard: Escape closes, the arrows go to the neighbours, Tab stays inside the window. */
export function usePokemonModalKeyboard({
  panelRef,
  requestClose,
  previous,
  next,
  onSelectPokemon,
}: {
  panelRef: RefObject<HTMLDivElement | null>;
  requestClose: () => void;
  previous: Neighbor | null;
  next: Neighbor | null;
  onSelectPokemon: (id: number) => void;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        requestClose();
        return;
      }
      // Left and right go to the neighbours, unless the arrows are in use
      // (text fields, the move tabs, a scrolling table).
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const target = event.target as HTMLElement | null;
        const taken = target?.closest(
          'input, select, textarea, [role="tab"], [role="region"]',
        );
        const neighbor = event.key === "ArrowLeft" ? previous : next;
        const modified =
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
        if (!taken && neighbor && !modified) {
          event.preventDefault();
          onSelectPokemon(neighbor.id);
        }
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [panelRef, requestClose, previous, next, onSelectPokemon]);
}
