/** Lowercase without accents, so "pound" also finds "Pound" and "é" finds "e". */
export function normalizeSearch(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
