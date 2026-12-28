import { beforeAll } from "vitest";
import { LANGUAGES } from "@/lib/i18n/languages";
import { loadMessages } from "@/lib/i18n/messages";

// In the app the other languages are fetched on demand; tests translate
// synchronously, so they start with every language there.
beforeAll(async () => {
  await Promise.all(LANGUAGES.map(loadMessages));
});
