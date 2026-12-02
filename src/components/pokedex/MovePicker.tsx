import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { pickText } from "@/lib/i18n/languages";
import type { MoveInfo } from "@/lib/pokeapi/moves";
import { formatName } from "@/lib/pokedex/format";
import { TypeIcon } from "./TypeIcon";

/** Lowercase without accents, so "pound" also finds "Pound" and "é" finds "e". */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * A button that opens a searchable list of moves. It follows the combobox
 * pattern: focus stays in the search field while the arrow keys move through
 * the list.
 */
export function MovePicker({
  moves,
  onPick,
}: {
  moves: MoveInfo[];
  onPick: (name: string) => void;
}) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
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
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
        setActiveIndex(0);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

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

  return (
    <div ref={rootRef} data-pokemon-swipe-exempt className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close(false) : setOpen(true))}
        className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-selected focus-visible:outline-none"
      >
        <span aria-hidden="true">+ </span>
        {t("detail.addMove")}
      </button>
      {open && (
        <div className="absolute top-full left-0 z-20 mt-1 w-64 max-w-[80vw] rounded-xl border border-border bg-surface p-2 shadow-lg">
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
            className="w-full rounded-lg border border-border bg-surface-muted px-2.5 py-1.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-selected md:text-sm"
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
              className="mt-2 max-h-56 overflow-y-auto"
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
      )}
    </div>
  );
}
