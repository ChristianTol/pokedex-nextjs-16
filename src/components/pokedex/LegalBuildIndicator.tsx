"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useTrainers } from "@/hooks/useTrainers";
import type { MessageKey } from "@/lib/i18n/messages";
import type { ExportBody } from "@/lib/pkhex/export";
import { pkhexGameOf } from "@/lib/pkhex/games";
import { trainerForGame } from "@/lib/pokedex/trainer";
import { issueText, type Issue } from "./PkhexDownload";

/** How long a build has to stay as it is before it is checked, so a slider does not send a request per step. */
const CHECK_DELAY_MS = 400;

type Check = { key: string; issues: Issue[]; notes: string[] };

/**
 * Says whether the file for PKHeX can be made of a build: the server checks
 * it with the rules the download uses, so a check mark means the download works.
 */
export function LegalBuildIndicator({
  build,
  moves,
}: {
  build: Omit<ExportBody, "trainer" | "moves">;
  /** The moves of the build; null while they are loading. */
  moves: string[] | null;
}) {
  const { t } = useLanguage();
  const { trainers } = useTrainers();
  const [check, setCheck] = useState<Check | null>(null);
  const supported = pkhexGameOf(build.game) !== null;
  const trainer = trainerForGame(trainers, build.game);
  const body =
    supported && moves
      ? JSON.stringify({
          ...build,
          moves,
          trainer: Object.keys(trainer).length > 0 ? trainer : undefined,
        })
      : null;

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let result: Check;
      try {
        const response = await fetch("/api/pkhex?check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => null)) as {
          ok?: boolean;
          notes?: string[];
          issues?: Issue[];
        } | null;
        result = {
          key: body,
          issues: response.ok ? [] : data?.issues?.length ? data.issues : [{ code: "unavailable" }],
          notes: response.ok ? (data?.notes ?? []) : [],
        };
      } catch {
        if (controller.signal.aborted) return;
        result = { key: body, issues: [{ code: "unavailable" }], notes: [] };
      }
      setCheck(result);
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body]);

  // No indicator for a game without files; the download says why.
  if (!body) return null;
  // The answer of an earlier build is no answer for this one.
  const current = check?.key === body ? check : null;

  if (!current) {
    return (
      <p role="status" className="flex items-center gap-2 text-xs text-muted">
        <span aria-hidden="true" className="size-4 shrink-0 animate-pulse rounded-full bg-surface-muted" />
        {t("pkhex.checking")}
      </p>
    );
  }

  if (current.issues.length === 0) {
    return (
      <div role="status" className="grid gap-1 text-xs">
        <p className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m5 12 5 5 9-10" />
          </svg>
          {t("pkhex.legal")}
        </p>
        {current.notes.length > 0 && (
          <ul className="list-disc pl-5 text-muted">
            {current.notes.map((note) => (
              <li key={note}>{t(`pkhex.note.${note}` as MessageKey)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div role="status" className="grid gap-1 text-xs text-red-600 dark:text-red-400">
      <p className="flex items-center gap-2 font-medium">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
        {t("pkhex.illegal")}
      </p>
      <ul className="list-disc pl-5">
        {current.issues.map((issue, index) => (
          <li key={`${issue.code}-${index}`}>{issueText(t, issue)}</li>
        ))}
      </ul>
    </div>
  );
}
