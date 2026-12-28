import { useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import {
  MAX_BUILD_NAME_LENGTH,
  type BuildEntry,
} from "@/lib/pokedex/builds/saved-builds";
import type { MessageKey } from "@/lib/i18n/messages";
import {
  TRAINING_BUILD_KINDS,
  type TrainingBuildKind,
} from "@/lib/pokedex/builds/training-builds";
import { SegmentedToggle } from "@/components/shared/SegmentedToggle";

const BUTTON =
  "h-8 rounded-lg border border-border/50 px-3 text-sm font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50";
const INPUT =
  "h-8 min-w-0 flex-1 rounded-lg border border-border/50 bg-surface px-2 text-base md:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const ICON_BUTTON =
  "inline-flex size-8 items-center justify-center rounded-lg text-sm text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

export const KIND_ICON: Record<TrainingBuildKind, string> = {
  offensive: "⚔️",
  defensive: "🛡️",
  "speed-offensive": "⚡",
  "speed-defensive": "⚡",
};

const KIND_LABEL: Record<TrainingBuildKind, MessageKey[]> = {
  offensive: ["build.offense"],
  defensive: ["build.defense"],
  "speed-offensive": ["build.speed", "build.offense"],
  "speed-defensive": ["build.speed", "build.defense"],
};

/** The name of a kind of build, such as "Speed + Offense". */
export function kindLabel(
  kind: TrainingBuildKind,
  t: (key: MessageKey) => string,
): string {
  return KIND_LABEL[kind].map(t).join(" + ");
}

type Props = {
  entries: BuildEntry[];
  selectedKey: string;
  /** The name shown for an entry: the user's own, or the kind for a default build. */
  nameOf: (entry: BuildEntry) => string;
  /** Builds can only be added once a game is known. */
  editable: boolean;
  onSelect: (key: string) => void;
  onCreate: (name: string, kind: TrainingBuildKind) => void;
};

/**
 * The builds of a Pokémon in the chosen game as tabs, with a button to add
 * one. Renaming and deleting happen in the header of the build itself.
 */
export function BuildInventory({
  entries,
  selectedKey,
  nameOf,
  editable,
  onSelect,
  onCreate,
}: Props) {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<TrainingBuildKind>("offensive");

  const close = () => setAdding(false);
  const submit = () => {
    onCreate(name.trim(), kind);
    setName("");
    close();
  };

  return (
    <div data-pokemon-swipe-exempt className="flex flex-col gap-2">
      <ul
        aria-label={t("build.inventory")}
        className="flex flex-wrap items-center gap-2"
      >
        {entries.map((entry) => (
          <li key={entry.key}>
            <button
              type="button"
              aria-pressed={entry.key === selectedKey}
              onClick={() => {
                close();
                onSelect(entry.key);
              }}
              className={`h-8 max-w-48 truncate rounded-full border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
                entry.key === selectedKey
                  ? "border-selected bg-selected font-medium text-selected-text"
                  : "border-border/50 text-muted hover:text-foreground"
              }`}
            >
              <span aria-hidden="true">{KIND_ICON[entry.kind]}</span>{" "}
              {nameOf(entry)}
            </button>
          </li>
        ))}
        {editable && (
          <li>
            <button
              type="button"
              onClick={() => setAdding(true)}
              disabled={adding}
              className={BUTTON}
            >
              + {t("build.add")}
            </button>
          </li>
        )}
      </ul>
      {adding && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <SegmentedToggle
            compact
            options={TRAINING_BUILD_KINDS.map(
              (option) => `${KIND_ICON[option]} ${kindLabel(option, t)}`,
            )}
            active={TRAINING_BUILD_KINDS.indexOf(kind)}
            onChange={(index) => setKind(TRAINING_BUILD_KINDS[index])}
          />
          <input
            type="text"
            value={name}
            maxLength={MAX_BUILD_NAME_LENGTH}
            autoFocus
            aria-label={t("build.name")}
            placeholder={t("build.name")}
            onChange={(event) => setName(event.target.value)}
            className={INPUT}
          />
          <button
            type="submit"
            className="h-8 rounded-lg bg-foreground px-3 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {t("build.create")}
          </button>
          <button type="button" onClick={close} className={BUTTON}>
            {t("build.cancel")}
          </button>
        </form>
      )}
    </div>
  );
}

/** Rename and delete of the selected build, as small icons in its header. */
export function BuildActions({
  canDelete,
  name,
  onRename,
  onDelete,
}: {
  canDelete: boolean;
  name: string;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <button
        type="button"
        onClick={onRename}
        aria-label={t("build.rename")}
        title={t("build.rename")}
        className={ICON_BUTTON}
      >
        <span aria-hidden="true">✏️</span>
      </button>
      {canDelete && (
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(t("build.deleteConfirm").replace("{name}", name))
            ) {
              onDelete();
            }
          }}
          aria-label={t("build.delete")}
          title={t("build.delete")}
          className={ICON_BUTTON}
        >
          <span aria-hidden="true">🗑️</span>
        </button>
      )}
    </>
  );
}

/**
 * The name of the build as an input in the header. A default build may be
 * left empty, which puts its own name back.
 */
export function BuildNameEditor({
  initial,
  required,
  onSave,
  onCancel,
}: {
  initial: string;
  required: boolean;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(name.trim());
      }}
      className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
    >
      <input
        type="text"
        value={name}
        maxLength={MAX_BUILD_NAME_LENGTH}
        autoFocus
        aria-label={t("build.name")}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onCancel();
        }}
        className={INPUT}
      />
      <button
        type="submit"
        disabled={required && !name.trim()}
        className="h-8 rounded-lg bg-foreground px-3 text-sm font-semibold text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50"
      >
        {t("build.save")}
      </button>
      <button type="button" onClick={onCancel} className={BUTTON}>
        {t("build.cancel")}
      </button>
    </form>
  );
}
