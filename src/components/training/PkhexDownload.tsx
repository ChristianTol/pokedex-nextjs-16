"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDownloadWarning } from "@/hooks/useDownloadWarning";
import { useLanguage } from "@/hooks/useLanguage";
import { usePkhexCheck, type Issue } from "@/hooks/usePkhexCheck";
import { useTrainers } from "@/hooks/useTrainers";
import { downloadBlob } from "@/lib/download-file";
import type { MessageKey } from "@/lib/i18n/messages";
import type { ExportBody } from "@/lib/pkhex/export";
import { FILE_EXTENSION, pkhexGameOf } from "@/lib/pkhex/games";
import { trainerForGame } from "@/lib/pokedex/builds/trainer";

/** The sentence for a reason the server gave; codes the page never causes get a general one. */
const KNOWN_ISSUES = new Set([
  "not-in-game",
  "not-in-wild",
  "seed-not-found",
  "cannot-hatch",
  "evolution-trade",
  "evolution-special",
  "level-too-low",
  "ability-not-available",
  "move-not-learnable",
  "ot-invalid",
  "trainer-ids-invalid",
  "form-unsupported",
  "form-battle-only",
  "game-unsupported",
  "shiny-locked",
  "unavailable",
]);

function issueKey(code: string): MessageKey {
  // An evolution that cannot be reached is as good as one with conditions of its own.
  const known = code === "evolution-unreachable" ? "evolution-special" : code;
  return `pkhex.issue.${KNOWN_ISSUES.has(known) ? known : "invalid"}` as MessageKey;
}

/**
 * Reasons that say what the file maker cannot do, not that the build breaks a rule of the game:
 * when all reasons are of this kind the build is not called illegal.
 */
const LIMITS = new Set(["cannot-hatch", "evolution-trade", "evolution-special", "evolution-unreachable", "form-unsupported", "form-battle-only"]);

/** The heading above the reasons a file cannot be made. */
export function issuesHeading(
  t: (key: MessageKey) => string,
  issues: readonly Issue[],
): string {
  return t(
    issues.length > 0 && issues.every((issue) => LIMITS.has(issue.code))
      ? "pkhex.noFile"
      : "pkhex.illegal",
  );
}

/** A quiet box with an info icon, for what is no problem of the build. */
function InfoBox({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex gap-2.5 rounded-lg border border-border/60 bg-surface-muted/60 p-3 text-xs text-muted">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 16v-4m0-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
      </svg>
      <p className="min-w-0">{children}</p>
    </div>
  );
}

const isLimit = (issues: readonly Issue[]) => issues.length > 0 && issues.every((issue) => LIMITS.has(issue.code));

/**
 * Why a build has no file. A limit (no egg, a form that only exists in battle) is calm information in a
 * quiet box; a build that breaks a rule of the game is a problem and stays red.
 */
export function IssueNotice({ issues }: { issues: readonly Issue[] }) {
  const { t } = useLanguage();
  const limit = isLimit(issues);
  const list =
    issues.length === 1 ? (
      <p>{issueText(t, issues[0])}</p>
    ) : (
      <ul className="list-disc pl-5">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${index}`}>{issueText(t, issue)}</li>
        ))}
      </ul>
    );
  return (
    <div
      role="status"
      className={
        limit
          ? "flex gap-2.5 rounded-lg border border-border/60 bg-surface-muted/60 p-3 text-xs text-muted"
          : "flex gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
      }
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {limit ? <path d="M12 16v-4m0-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /> : <path d="M12 8v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />}
      </svg>
      <div className="grid min-w-0 gap-1">
        <p className={limit ? "font-medium text-foreground" : "font-medium"}>{issuesHeading(t, issues)}</p>
        {list}
      </div>
    </div>
  );
}

/** The sentence for one reason the server gave. */
export function issueText(
  t: (key: MessageKey) => string,
  issue: Issue,
): string {
  return t(issueKey(issue.code))
    .replace("{level}", String(issue.detail ?? ""))
    .replace("{move}", String(issue.detail ?? ""));
}

/**
 * The button that downloads a build as a Pokémon file for PKHeX. The file is
 * made on the server, which only makes legal ones, and the trainer of the
 * build's game (from the Trainer page) goes in it.
 */
export function PkhexDownload({
  build,
  moves,
}: {
  build: Omit<ExportBody, "trainer" | "moves">;
  /** The moves of the build; null while they are loading. */
  moves: string[] | null;
}) {
  const { t } = useLanguage();
  const { trainers } = useTrainers();
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Issue[] | null>(null);
  /** What the file did differently from the build; the server names it in a header. */
  const [notes, setNotes] = useState<string[]>([]);
  const { accepted, accept } = useDownloadWarning();
  const [warning, setWarning] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const check = usePkhexCheck(build, moves);
  const game = pkhexGameOf(build.game);
  if (!game) {
    // Say why there is no button, instead of leaving it out.
    return (
      <section className="grid border-t border-border/50 pt-3">
        <InfoBox>{t("pkhex.unsupported")}</InfoBox>
      </section>
    );
  }

  const trainer = trainerForGame(trainers, build.game);
  const hasTrainer = Object.keys(trainer).length > 0;

  function closeWarning() {
    setWarning(false);
    setAgreed(false);
  }

  async function download() {
    setBusy(true);
    setIssues(null);
    setNotes([]);
    try {
      const response = await fetch("/api/pkhex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...build,
          moves,
          trainer: hasTrainer ? trainer : undefined,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          issues?: Issue[];
        } | null;
        setIssues(
          data?.issues?.length ? data.issues : [{ code: "unavailable" }],
        );
        return;
      }
      const name = /filename="([^"]+)"/.exec(
        response.headers.get("Content-Disposition") ?? "",
      )?.[1];
      setNotes(
        response.headers.get("X-Pkhex-Notes")?.split(",").filter(Boolean) ?? [],
      );
      downloadBlob(
        name ?? `pokemon.${FILE_EXTENSION[game!]}`,
        await response.blob(),
      );
    } catch {
      setIssues([{ code: "unavailable" }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-2 border-t border-border/50 pt-3 text-sm">
      {/* The button is as wide as the fields above it. A build that cannot be made has no button, only the reasons below. */}
      {check.status !== "illegal" && (
        <div className="grid gap-x-5 @2xl:grid-cols-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (accepted ? void download() : setWarning(true))}
              disabled={busy || moves === null}
              aria-label={
                busy
                  ? undefined
                  : `${t("pkhex.download")} (.${FILE_EXTENSION[game]})`
              }
              className="inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 font-medium transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-selected disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
              {/* A phone has little room: there only the format, with the icon saying it is a download. */}
              {busy ? (
                <span className="truncate">{t("pkhex.preparing")}</span>
              ) : (
                <>
                  <span className="truncate sm:hidden">
                    PKHeX (.{FILE_EXTENSION[game]})
                  </span>
                  <span className="hidden truncate sm:inline">{`${t("pkhex.download")} (.${FILE_EXTENSION[game]})`}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
      {warning && (
        <WarningDialog
          agreed={agreed}
          onAgreed={setAgreed}
          onCancel={closeWarning}
          onAccept={() => {
            accept();
            closeWarning();
            void download();
          }}
        />
      )}
      {!hasTrainer && (
        <p className="text-xs text-muted">{t("pkhex.noTrainer")}</p>
      )}
      {notes.length > 0 && (
        <div role="status" className="grid gap-1 text-xs text-muted">
          <p className="font-medium">{t("pkhex.notes")}</p>
          <ul className="list-disc pl-5">
            {notes.map((note) => (
              <li key={note}>{t(`pkhex.note.${note}` as MessageKey)}</li>
            ))}
          </ul>
        </div>
      )}
      {check.status === "illegal" && <IssueNotice issues={check.issues} />}
      {issues && (
        <div
          role="alert"
          className="grid gap-1 text-xs text-red-600 dark:text-red-400"
        >
          <p className="font-medium">{t("pkhex.problems")}</p>
          <ul className="list-disc pl-5">
            {issues.map((issue, index) => (
              <li key={`${issue.code}-${index}`}>{issueText(t, issue)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The one-time warning before the first download; it has to be ticked and accepted. */
function WarningDialog({
  agreed,
  onAgreed,
  onCancel,
  onAccept,
}: {
  agreed: boolean;
  onAgreed: (value: boolean) => void;
  onCancel: () => void;
  onAccept: () => void;
}) {
  const { t } = useLanguage();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCancel();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("pkhex.warning.title")}
        className="grid w-full max-w-sm gap-4 rounded-2xl border border-border bg-background p-5 text-sm shadow-xl"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="mx-auto size-12 text-amber-500"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9v4m0 4h.01" />
        </svg>
        <p className="text-center font-medium">{t("pkhex.warning.text")}</p>
        <label className="flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => onAgreed(event.target.checked)}
            className="mt-0.5 size-4 shrink-0"
          />
          <span>{t("pkhex.warning.check")}</span>
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 font-medium transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-selected"
          >
            {t("pkhex.warning.cancel")}
          </button>
          <button
            type="button"
            onClick={onAccept}
            disabled={!agreed}
            className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-selected bg-selected px-3 font-medium text-selected-text transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-selected disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            {t("pkhex.warning.accept")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
