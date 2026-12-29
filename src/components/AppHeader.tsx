"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import { LanguageSelect } from "./LanguageSelect";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/", label: "nav.pokedex" },
  { href: "/teams", label: "nav.team" },
  { href: "/compare", label: "nav.compare" },
  { href: "/types", label: "nav.types" },
  { href: "/trainer", label: "nav.trainer" },
] as const;

export function AppHeader() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border pb-4 shadow-[0_1px_0_0_var(--glow)]">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3">
          {/* The lens of the device; for show only. */}
          <span aria-hidden="true" className="dex-lens !size-7" />
          <h1 className="dex-title text-2xl font-bold sm:text-3xl">
            {t("app.title")}
          </h1>
        </div>
        <nav aria-label={t("nav.label")}>
          <ul className="flex flex-wrap items-center gap-1">
            {LINKS.map(({ href, label }) => {
              const current = pathname === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors focus-visible:outline-2 focus-visible:outline-selected ${
                      current
                        ? "border-transparent bg-selected text-selected-text shadow-[0_0_14px_var(--glow)]"
                        : "border-transparent text-muted hover:border-border hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    {t(label)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      {/* The list has these buttons in its filter bar. */}
      {pathname !== "/" && (
        <div className="flex items-center gap-3">
          <LanguageSelect />
          <ThemeToggle />
        </div>
      )}
    </header>
  );
}
