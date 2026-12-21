/** Offers text as a file to save; the browser decides where it goes. */
export function downloadFile(
  filename: string,
  content: string,
  type = "application/json",
) {
  downloadBlob(filename, new Blob([content], { type }));
}

/** Offers any file (also binary) to save. */
export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** A file name from free text: letters and digits, the rest becomes a dash. */
export function fileSafeName(name: string, fallback: string): string {
  const safe = name
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return safe || fallback;
}
