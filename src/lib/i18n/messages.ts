import type { Language } from "./languages";
import { nl, type MessageKey, type Messages } from "./messages/nl";

export type { MessageKey };

/**
 * Dutch is always there (it is the language of the server and the reference
 * for the keys). Every other language is its own chunk that is fetched when
 * it is needed; see `loadMessages`.
 */
const loaded: Partial<Record<Language, Messages>> = { nl };

const LOADERS: Record<Exclude<Language, "nl">, () => Promise<{ default: Messages }>> = {
  en: () => import("./messages/en"),
  de: () => import("./messages/de"),
  fr: () => import("./messages/fr"),
  ja: () => import("./messages/ja"),
  es: () => import("./messages/es"),
  it: () => import("./messages/it"),
  ko: () => import("./messages/ko"),
};

const pending = new Map<Language, Promise<void>>();
const listeners = new Set<() => void>();
/** Goes up whenever a language arrives, so the UI knows to render again. */
let version = 0;

export function isLoaded(language: Language): boolean {
  return language in loaded;
}

export function messagesVersion(): number {
  return version;
}

export function subscribeMessages(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Fetches the texts of a language; resolves at once when they are there. */
export function loadMessages(language: Language): Promise<void> {
  if (isLoaded(language) || language === "nl") return Promise.resolve();
  let promise = pending.get(language);
  if (!promise) {
    promise = LOADERS[language]().then(
      ({ default: messages }) => {
        loaded[language] = messages;
        version++;
        listeners.forEach((listener) => listener());
      },
      () => {
        // Let a later call try again (e.g. after the network is back).
        pending.delete(language);
      },
    );
    pending.set(language, promise);
  }
  return promise;
}

/** The texts of a language; Dutch until that language has been loaded. */
function messagesOf(language: Language): Messages {
  return loaded[language] ?? nl;
}

export function translate(language: Language, key: MessageKey): string {
  return messagesOf(language)[key];
}

/** For keys built from API slugs (types, regions); null when unknown. */
export function translateOptional(
  language: Language,
  key: string,
): string | null {
  const messages: Record<string, string> = messagesOf(language);
  return messages[key] ?? null;
}
