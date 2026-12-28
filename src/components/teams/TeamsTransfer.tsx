"use client";

import { useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { downloadFile } from "@/lib/download-file";
import { serializeTeams, type Teams } from "@/lib/pokedex/teams/teams";

// Round icon on mobile, a button with text from the sm breakpoint.
const BUTTON =
  "flex size-9 items-center justify-center gap-2 rounded-full border border-border bg-surface text-sm font-medium transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-selected disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:rounded-lg sm:px-3";

function Icon({ path }: { path: string }) {
  return (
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
      <path d={path} />
    </svg>
  );
}

/** Downloads all teams as a file, and adds teams back from such a file. */
export function TeamsTransfer({
  teams,
  onImport,
}: {
  teams: Teams;
  /** Adds the teams of the file's text; returns how many were valid. */
  onImport: (raw: string) => number;
}) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    const count = onImport(await file.text().catch(() => ""));
    setMessage(
      count > 0
        ? t("teams.imported").replace("{count}", String(count))
        : t("teams.importFailed"),
    );
    // Lets the same file be chosen again.
    if (input.current) input.current.value = "";
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => downloadFile("pokedex-teams.json", serializeTeams(teams))}
        disabled={teams.length === 0}
        aria-label={t("teams.export")}
        title={t("teams.export")}
        className={BUTTON}
      >
        <Icon path="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        <span className="hidden sm:inline">{t("teams.export")}</span>
      </button>
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={t("teams.import")}
        title={t("teams.import")}
        className={BUTTON}
      >
        <Icon path="M12 15V3m0 0L8 7m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        <span className="hidden sm:inline">{t("teams.import")}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      {message && (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
    </div>
  );
}
