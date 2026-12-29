"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useBattleItems } from "@/hooks/useBattleItems";
import { useLanguage } from "@/hooks/useLanguage";
import { pickText } from "@/lib/i18n/languages";
import { itemsOutsideList } from "@/lib/pokedex/builds/battle-items";
import { formatName } from "@/lib/pokedex/shared/format";
import { normalizeSearch } from "@/lib/pokedex/list/search";
import { ClampedText } from "@/components/shared/ClampedText";
import { ItemSprite } from "@/components/shared/ItemSprite";

/** The localized name and description of an item slug. */
function useItemText(items: readonly string[]) {
  const { language } = useLanguage();
  const info = useBattleItems(itemsOutsideList(items));
  return {
    name: (item: string) =>
      pickText(info[item]?.names, language) ?? formatName(item),
    description: (item: string) => pickText(info[item]?.descriptions, language),
  };
}

/** The description of a held item, in muted text. */
export function BattleItemDescription({ item }: { item: string }) {
  const { description } = useItemText([item]);
  const text = description(item);
  return <ClampedText text={text ?? null} />;
}

/** A held item with its picture. */
export function BattleItemChip({ item }: { item: string }) {
  const { name: itemName } = useItemText([item]);
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-sm font-medium">
      <ItemSprite item={item} size={24} />
      <span className="min-w-0 break-words">{itemName(item)}</span>
    </span>
  );
}

/**
 * Chooses the held item of a build from a searchable list; the suggested one
 * is marked. It follows the combobox pattern of the move picker: focus stays
 * in the search field while the arrow keys move through the list.
 */
export function BattleItemSelect({
  items,
  suggested,
  value,
  onChange,
}: {
  items: readonly string[];
  suggested: string | null;
  value: string;
  onChange: (item: string) => void;
}) {
  const { language, t } = useLanguage();
  // A saved item stays selectable even when the list does not have it.
  const options = items.includes(value) ? items : [value, ...items];
  const { name: itemName, description } = useItemText(options);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const needle = normalizeSearch(query.trim());
  const results = options
    .map((item) => ({ item, label: itemName(item) }))
    .filter(
      ({ item, label }) =>
        !needle ||
        normalizeSearch(label).includes(needle) ||
        normalizeSearch(item.replaceAll("-", " ")).includes(needle),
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

  // Keep the highlighted option in view while arrowing through the list.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const pick = (item: string) => {
    onChange(item);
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
      if (choice) pick(choice.item);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div ref={rootRef} data-pokemon-swipe-exempt className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${t("detail.chooseItem")}: ${itemName(value)}`}
          onClick={() => (open ? close(false) : setOpen(true))}
          className="flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-hud-light/30 bg-ink/30 px-2 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hud-light"
        >
          <ItemSprite item={value} size={24} />
          <span className="min-w-0 flex-1 truncate text-left">
            {itemName(value)}
          </span>
          <span aria-hidden="true" className="text-muted">
            ▾
          </span>
        </button>
        {open && (
          <div className="absolute top-full left-0 z-20 mt-1 w-64 max-w-[80vw] rounded-xl border border-hud-light/30 bg-surface p-2 shadow-lg">
            <input
              ref={inputRef}
              type="search"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={
                results[active]
                  ? `${listId}-${results[active].item}`
                  : undefined
              }
              aria-label={t("detail.searchItems")}
              placeholder={t("detail.searchItems")}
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
                {t("detail.noItemsFound")}
              </p>
            ) : (
              <ul
                ref={listRef}
                id={listId}
                role="listbox"
                aria-label={t("detail.chooseItem")}
                className="mt-2 max-h-56 overflow-y-auto"
              >
                {results.map(({ item, label }, index) => (
                  <li
                    key={item}
                    id={`${listId}-${item}`}
                    role="option"
                    aria-selected={index === active}
                    // Keep focus in the search field while clicking.
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => pick(item)}
                    onPointerMove={() => setActiveIndex(index)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${
                      index === active ? "bg-surface-muted" : ""
                    }`}
                  >
                    <ItemSprite item={item} size={24} />
                    <span className="min-w-0 break-words">{label}</span>
                    {item === suggested && (
                      <span className="ml-auto shrink-0 text-xs text-muted">
                        {t("detail.suggestedItem")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {description(value) && (
        <ClampedText text={description(value)} />
      )}
    </div>
  );
}
