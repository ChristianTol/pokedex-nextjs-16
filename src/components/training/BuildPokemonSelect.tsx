"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { usePokemonDetails } from "@/hooks/usePokemonDetails";
import { pickText } from "@/lib/i18n/languages";
import type { PokemonIndexEntry } from "@/lib/pokeapi/index-list";
import { formatName } from "@/lib/pokedex/shared/format";
import { GameSprite } from "@/components/shared/GameSprite";

type Props = {
  /** The Pokémon that have a build, in list order. */
  entries: readonly PokemonIndexEntry[];
  /** The chosen species id; null means all of them. */
  value: number | null;
  onChange: (id: number | null) => void;
};

/**
 * A dropdown of the Pokémon with a build, each with its game sprite. A native
 * <select> cannot show images, so this is a small listbox of our own.
 */
export function BuildPokemonSelect({ entries, value, onChange }: Props) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const ids = useMemo(() => entries.map((entry) => entry.id), [entries]);
  const { details } = usePokemonDetails(ids);

  const nameOf = (entry: PokemonIndexEntry) =>
    pickText(details[entry.id]?.names, language) ?? formatName(entry.name);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const chosen = entries.find((entry) => entry.id === value) ?? null;
  const pick = (id: number | null) => {
    setOpen(false);
    onChange(id);
  };
  const optionClass = (selected: boolean) =>
    `flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none ${
      selected ? "font-semibold" : ""
    }`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t("build.allPokemon")}
        onClick={() => setOpen(!open)}
        className="flex min-w-44 items-center gap-2 rounded-lg border border-hud-light/25 bg-ink/25 py-1 pr-9 pl-2 text-left text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-selected"
      >
        {chosen ? (
          <GameSprite
            id={chosen.id}
            sprites={details[chosen.id]?.gameSprites}
            className="size-7"
          />
        ) : null}
        <span className={`truncate ${chosen ? "" : "py-0.5 pl-1"}`}>
          {chosen ? nameOf(chosen) : t("build.allPokemon")}
        </span>
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6l5 5 5-5" />
        </svg>
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("build.allPokemon")}
          className="absolute left-0 z-30 mt-1 max-h-72 min-w-full overflow-y-auto rounded-lg border border-border bg-surface py-1 shadow-lg"
        >
          <li role="option" aria-selected={value === null}>
            <button
              type="button"
              onClick={() => pick(null)}
              className={optionClass(value === null)}
            >
              <span className="py-1 pl-1">{t("build.allPokemon")}</span>
            </button>
          </li>
          {entries.map((entry) => (
            <li
              key={entry.id}
              role="option"
              aria-selected={entry.id === value}
            >
              <button
                type="button"
                onClick={() => pick(entry.id)}
                className={optionClass(entry.id === value)}
              >
                <GameSprite
                  id={entry.id}
                  sprites={details[entry.id]?.gameSprites}
                  className="size-8"
                />
                <span className="truncate">{nameOf(entry)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
