"use client";

import { useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useTrainers } from "@/hooks/useTrainers";
import { downloadFile } from "@/lib/download-file";
import { serializeTrainers } from "@/lib/pokedex/builds/trainer";

const BUTTON =
  "inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-selected disabled:cursor-not-allowed disabled:opacity-50";

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

/** Downloads the trainers as a file, and adds them back from such a file. */
export function TrainersTransfer() {
  const { t } = useLanguage();
  const { trainers, importFile } = useTrainers();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    const count = importFile(await file.text().catch(() => ""));
    setMessage(
      count > 0
        ? t("trainer.imported").replace("{count}", String(count))
        : t("trainer.importFailed"),
    );
    // Lets the same file be chosen again.
    if (input.current) input.current.value = "";
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => downloadFile("pokedex-trainers.json", serializeTrainers(trainers))}
        disabled={Object.keys(trainers).length === 0}
        className={BUTTON}
      >
        <Icon path="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        {t("trainer.export")}
      </button>
      <button type="button" onClick={() => input.current?.click()} className={BUTTON}>
        <Icon path="M12 15V3m0 0L8 7m4-4 4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        {t("trainer.import")}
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
