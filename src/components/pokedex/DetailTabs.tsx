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
      className="flex gap-1 overflow-x-auto rounded-full border border-border/40 bg-surface/70 p-1 shadow-sm backdrop-blur-md"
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
            className={`flex-1 shrink-0 rounded-full px-4 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-selected ${
              selected
                ? "bg-selected font-semibold text-selected-text shadow-sm"
                : "text-muted hover:bg-surface/60 hover:text-foreground"
            }`}
          >
            {t(TAB_LABELS[tab])}
          </button>
        );
      })}
    </div>
  );
}
