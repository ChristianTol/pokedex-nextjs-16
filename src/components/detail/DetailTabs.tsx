"use client";

import { useRef } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import type { MessageKey } from "@/lib/i18n/messages";

export const DETAIL_TABS = ["info", "matchups", "training", "moves"] as const;
export type DetailTab = (typeof DETAIL_TABS)[number];

const TAB_LABELS: Record<DetailTab, MessageKey> = {
  info: "detail.tabInfo",
  matchups: "detail.tabMatchups",
  training: "detail.tabTraining",
  moves: "detail.moves",
};

export const tabId = (tab: DetailTab) => `pokemon-tab-${tab}`;
export const tabPanelId = "pokemon-tabpanel";

/** The tabs under the details header; arrow keys, Home and End move between them. */
export function DetailTabs({
  active,
  onChange,
}: {
  active: DetailTab;
  onChange: (tab: DetailTab) => void;
}) {
  const { t } = useLanguage();
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  const move = (event: React.KeyboardEvent, index: number) => {
    const last = DETAIL_TABS.length - 1;
    const target =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    onChange(DETAIL_TABS[target]);
    buttons.current[DETAIL_TABS[target]]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={t("detail.tabs")}
      className="flex gap-1 overflow-x-auto rounded-xl border border-hud-light/30 bg-ink/70 p-1 sm:bg-ink/50 sm:backdrop-blur-md"
    >
      {DETAIL_TABS.map((tab, index) => {
        const selected = tab === active;
        return (
          <button
            key={tab}
            ref={(element) => {
              buttons.current[tab] = element;
            }}
            id={tabId(tab)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={tabPanelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab)}
            onKeyDown={(event) => move(event, index)}
            className={`flex-1 shrink-0 rounded-lg px-4 py-1.5 text-xs uppercase tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-hud-light ${
              selected
                ? "bg-selected font-bold text-selected-text shadow-[0_0_14px_color-mix(in_srgb,var(--hud)_65%,transparent)]"
                : "text-hud-lighter/70 hover:bg-hud-light/10 hover:text-hud-lighter"
            }`}
          >
            {t(TAB_LABELS[tab])}
          </button>
        );
      })}
    </div>
  );
}
