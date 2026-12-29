import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/hooks/useLanguage";
import { pickText } from "@/lib/i18n/languages";
import type { MoveInfo } from "@/lib/pokeapi/moves";
import { formatName } from "@/lib/pokedex/shared/format";
import { normalizeSearch as normalize } from "@/lib/pokedex/list/search";
import { TypeIcon } from "@/components/types/TypeIcon";
import { readHudColors } from "@/lib/pokedex/types/read-hud";

/** The width of the list beside its anchor (Tailwind `w-72`). */
const SIDE_WIDTH = 288;
const SIDE_GAP = 16;
const SIDE_EDGE = 12;
const SIDE_MAX_HEIGHT = 440;
/** Below this width there is no room beside the moves; the list drops down under the button. */
const SIDE_MIN_VIEWPORT = "(min-width: 768px)";

type SidePosition = { left: number; top: number; maxHeight: number };

/** Where the list goes beside the anchor, or null when there is no room on its right. */
function sidePosition(anchor: HTMLElement): SidePosition | null {
  if (!window.matchMedia(SIDE_MIN_VIEWPORT).matches) return null;
  const rect = anchor.getBoundingClientRect();
  const left = rect.right + SIDE_GAP;
  if (left + SIDE_WIDTH > window.innerWidth - SIDE_EDGE) return null;
  const height = Math.min(SIDE_MAX_HEIGHT, window.innerHeight - SIDE_EDGE * 2);
  const top = Math.max(
    SIDE_EDGE,
    Math.min(rect.top, window.innerHeight - height - SIDE_EDGE),
  );
  return {
    left,
    top,
    maxHeight: Math.min(height, window.innerHeight - top - SIDE_EDGE),
  };
}

/**
 * A button that opens a searchable list of moves. It follows the combobox
 * pattern: focus stays in the search field while the arrow keys move through
 * the list. With an `anchorRef` the list opens to the right of that element
 * when there is room, as the stat editor does beside the chart; otherwise it
 * drops down under the button.
 */
export function MovePicker({
  moves,
  onPick,
  anchorRef,
}: {
  moves: MoveInfo[];
  onPick: (name: string) => void;
  anchorRef?: RefObject<HTMLElement | null>;
}) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  /** Undefined until the place beside the anchor is known; null when there is none. */
  const [side, setSide] = useState<SidePosition | null | undefined>(undefined);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const label = (move: MoveInfo) =>
    pickText(move.names, language) ?? formatName(move.name);
  const needle = normalize(query.trim());
  const results = moves
    .map((move) => ({ move, label: label(move) }))
    .filter(
      ({ move, label: text }) =>
        !needle ||
        normalize(text).includes(needle) ||
        normalize(move.name.replaceAll("-", " ")).includes(needle),
    )
    .sort((a, b) => a.label.localeCompare(b.label, language));
  const active = Math.min(activeIndex, Math.max(0, results.length - 1));

  const close = (restoreFocus: boolean) => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
        setQuery("");
        setActiveIndex(0);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Beside the anchor while it is open; follows the page when it scrolls or resizes.
  useEffect(() => {
    const anchor = anchorRef?.current;
    if (!open || !anchor) return;
    let frame = 0;
    const place = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSide(sidePosition(anchor)));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      setSide(undefined);
    };
  }, [open, anchorRef]);

  // Moving to the side makes a new search field; the focus goes with it.
  useEffect(() => {
    if (open && side !== undefined) inputRef.current?.focus();
  }, [open, side]);

  // Keep the highlighted option in view while arrowing through a long list.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const pick = (name: string) => {
    onPick(name);
    close(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(Math.min(active + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(Math.max(active - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const choice = results[active];
      if (choice) pick(choice.move.name);
    }
  };

  // Beside the anchor (outside the window's scroll, so fixed and in a portal) or under the button.
  const sideLayout = !!side;
  const pending = !!anchorRef && side === undefined;
  // The panel may be drawn outside the window, so it takes the colours of the Pokémon along.
  const hud = open ? readHudColors(triggerRef.current) : {};
  const panel = (
    <div
      ref={panelRef}
      data-pokemon-swipe-exempt
      className={
        side
          ? `fixed z-[60] flex flex-col rounded-xl border border-hud-light/30 bg-surface p-2 shadow-lg`
          : `absolute top-full left-0 z-20 mt-1 w-64 max-w-[80vw] rounded-xl border border-hud-light/30 bg-surface p-2 shadow-lg ${
              pending ? "pointer-events-none opacity-0" : ""
            }`
      }
      style={{
        ...hud,
        ...(side
          ? {
              left: side.left,
              top: side.top,
              width: SIDE_WIDTH,
              maxHeight: side.maxHeight,
            }
          : {}),
      }}
    >
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={
          results[active] ? `${listId}-${results[active].move.name}` : undefined
        }
        aria-label={t("detail.searchMoves")}
        placeholder={t("detail.searchMoves")}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={onKeyDown}
        className="w-full rounded-lg border border-hud-light/25 bg-ink/30 px-2.5 py-1.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-selected md:text-sm"
      />
      {results.length === 0 ? (
        <p className="px-2 py-3 text-sm text-muted">
          {t("detail.noMovesFound")}
        </p>
      ) : (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={t("detail.addMove")}
          className={`mt-2 overflow-y-auto ${
            sideLayout ? "min-h-0 flex-1" : "max-h-56"
          }`}
        >
          {results.map(({ move, label: text }, index) => (
            <li
              key={move.name}
              id={`${listId}-${move.name}`}
              role="option"
              aria-selected={index === active}
              // Keep focus in the search field while clicking.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => pick(move.name)}
              onPointerMove={() => setActiveIndex(index)}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${
                index === active ? "bg-surface-muted" : ""
              }`}
            >
              <TypeIcon type={move.type} size={16} />
              <span className="min-w-0 break-words">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div ref={rootRef} data-pokemon-swipe-exempt className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close(false) : setOpen(true))}
        className="rounded-lg border border-hud-light/30 bg-ink/30 px-3 py-1.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-selected focus-visible:outline-none"
      >
        <span aria-hidden="true">+ </span>
        {t("detail.addMove")}
      </button>
      {open && (side ? createPortal(panel, document.body) : panel)}
    </div>
  );
}
