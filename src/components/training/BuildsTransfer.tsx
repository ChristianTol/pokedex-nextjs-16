"use client";

import { useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSavedBuilds } from "@/hooks/useSavedBuilds";
import { serializeSavedBuilds } from "@/lib/pokedex/builds/saved-builds";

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

/** Downloads the saved builds as a file, and adds them back from such a file. */
export function BuildsTransfer() {
  const { t } = useLanguage();
  const { builds, importFile } = useSavedBuilds();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  function download() {
    const blob = new Blob([serializeSavedBuilds(builds)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pokedex-builds.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    const count = importFile(await file.text().catch(() => ""));
    setMessage(
      count > 0
        ? t("build.imported").replace("{count}", String(count))
        : t("build.importFailed"),
    );
    // Lets the same file be chosen again.
    if (input.current) input.current.value = "";
  }

  return (
    <div className="ml-auto flex flex-wrap items-center justify-end gap-2 sm:ml-0 sm:justify-start">
      <button
        type="button"
        onClick={download}
        disabled={Object.keys(builds).length === 0}
        aria-label={t("build.export")}
        title={t("build.export")}
        className={BUTTON}
      >
        <Icon path="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        <span className="hidden sm:inline">{t("build.export")}</span>
      </button>
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={t("build.import")}
        title={t("build.import")}
        className={BUTTON}
      >
        <Icon path="M12 15V3m0 0L8 7m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        <span className="hidden sm:inline">{t("build.import")}</span>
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
