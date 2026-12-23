"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { usePkhexCheck } from "@/hooks/usePkhexCheck";
import type { MessageKey } from "@/lib/i18n/messages";
import type { ExportBody } from "@/lib/pkhex/export";
import { issueText, issuesHeading } from "./PkhexDownload";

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
  const check = usePkhexCheck(build, moves);

  // No indicator for a game without files; the download says why.
  if (check.status === "none") return null;

  if (check.status === "checking") {
    return (
      <p role="status" className="flex items-center gap-2 text-xs text-muted">
        {/* Takes the colour of the text (muted), so it stands out in the light and the dark theme. */}
        <span
          aria-hidden="true"
          className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
        {t("pkhex.checking")}
      </p>
    );
  }

  if (check.status === "legal") {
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
        {check.notes.length > 0 && (
          <ul className="list-disc pl-5 text-muted">
            {check.notes.map((note) => (
              <li key={note}>{t(`pkhex.note.${note}` as MessageKey)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (check.status === "unavailable") {
    return (
      <p role="status" className="text-xs text-muted">
        {issueText(t, { code: "unavailable" })}
      </p>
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
        {issuesHeading(t, check.issues)}
      </p>
      <ul className="list-disc pl-5">
        {check.issues.map((issue, index) => (
          <li key={`${issue.code}-${index}`}>{issueText(t, issue)}</li>
        ))}
      </ul>
    </div>
  );
}
