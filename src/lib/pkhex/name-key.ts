/** "Will-O-Wisp" and "will-o-wisp" are the same name once the punctuation and accents are gone. */
export function nameKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
