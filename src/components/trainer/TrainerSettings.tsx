"use client";

import { useId, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useTrainers } from "@/hooks/useTrainers";
import { TrainersTransfer } from "./TrainersTransfer";
import { formatGame } from "@/lib/pokedex/shared/games";
import {
  MAX_OT_LENGTH,
  MAX_SID,
  MAX_TID,
  TRAINER_GAMES,
  cleanTrainerName,
  isValidTrainerIds,
  parseTrainerNumber,
  type Trainer,
} from "@/lib/pokedex/builds/trainer";

const INPUT =
  "h-9 w-full min-w-0 rounded-lg border border-border/50 bg-surface px-2 text-sm font-medium tabular-nums text-foreground aria-[invalid=true]:border-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const LABEL =
  "grid min-w-0 gap-1 text-[11px] font-medium uppercase tracking-wide text-muted";

/** Text of a number field: empty clears it, a valid number is stored, anything else is kept as typed. */
function numberChange(text: string, max: number) {
  if (text.trim() === "") return { value: undefined, valid: true };
  const value = parseTrainerNumber(text, max);
  return { value, valid: value !== undefined };
}

/** The OT, TID and SID of one game. */
function TrainerFields({ game }: { game: string }) {
  const { language, t } = useLanguage();
  const { trainers, change } = useTrainers();
  const stored: Trainer = trainers[game] ?? {};
  const id = useId();
  // What is being typed. A field shows what is stored, which only arrives after
  // the page has loaded, until it is typed in; a half-typed or invalid value
  // is not stored, and is dropped when the field loses focus.
  const [draft, setDraft] = useState<{ ot?: string; tid?: string; sid?: string }>({});
  const ot = draft.ot ?? stored.ot ?? "";
  const tid = draft.tid ?? stored.tid?.toString() ?? "";
  const sid = draft.sid ?? stored.sid?.toString() ?? "";
  const type = (field: "ot" | "tid" | "sid", text: string) =>
    setDraft((current) => ({ ...current, [field]: text }));
  const settle = (field: "ot" | "tid" | "sid") =>
    setDraft((current) => ({ ...current, [field]: undefined }));

  const tidResult = numberChange(tid, MAX_TID);
  const sidResult = numberChange(sid, MAX_SID);
  const mismatch =
    tidResult.value !== undefined &&
    sidResult.value !== undefined &&
    !isValidTrainerIds(tidResult.value, sidResult.value);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid gap-3 rounded-xl border border-border/50 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="font-semibold">
          {formatGame(game, language)}
        </h2>
        {(ot || tid || sid) && (
          <button
            type="button"
            onClick={() => {
              setDraft({});
              change(game, { ot: undefined, tid: undefined, sid: undefined });
            }}
            className="rounded-md px-2 py-1 text-xs font-medium text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            {t("trainer.clear")}
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label htmlFor={`${id}-ot`} className={LABEL}>
          {t("trainer.ot")}
          <input
            id={`${id}-ot`}
            type="text"
            value={ot}
            maxLength={MAX_OT_LENGTH}
            autoComplete="off"
            onChange={(event) => {
              type("ot", event.target.value);
              change(game, { ot: cleanTrainerName(event.target.value) });
            }}
            onBlur={() => settle("ot")}
            className={INPUT}
          />
        </label>
        <label htmlFor={`${id}-tid`} className={LABEL}>
          {t("trainer.tid")}
          <input
            id={`${id}-tid`}
            type="text"
            inputMode="numeric"
            value={tid}
            maxLength={6}
            autoComplete="off"
            aria-invalid={!tidResult.valid || mismatch}
            onChange={(event) => {
              const text = event.target.value;
              type("tid", text);
              const result = numberChange(text, MAX_TID);
              if (result.valid) change(game, { tid: result.value });
            }}
            onBlur={() => settle("tid")}
            className={INPUT}
          />
        </label>
        <label htmlFor={`${id}-sid`} className={LABEL}>
          {t("trainer.sid")}
          <input
            id={`${id}-sid`}
            type="text"
            inputMode="numeric"
            value={sid}
            maxLength={4}
            autoComplete="off"
            aria-invalid={!sidResult.valid || mismatch}
            onChange={(event) => {
              const text = event.target.value;
              type("sid", text);
              const result = numberChange(text, MAX_SID);
              if (result.valid) change(game, { sid: result.value });
            }}
            onBlur={() => settle("sid")}
            className={INPUT}
          />
        </label>
      </div>
      {mismatch && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {t("trainer.invalid")}
        </p>
      )}
    </section>
  );
}

/** The trainer (OT, TID, SID) of every game; builds use the one of their game. */
export function TrainerSettings() {
  const { t } = useLanguage();
  return (
    <div className="grid max-w-3xl gap-4">
      <p className="text-sm text-muted">{t("trainer.intro")}</p>
      <p className="text-xs text-muted">{t("trainer.hint")}</p>
      <TrainersTransfer />
      {TRAINER_GAMES.map((game) => (
        <TrainerFields key={game} game={game} />
      ))}
    </div>
  );
}
