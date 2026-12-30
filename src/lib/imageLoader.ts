const MAX_WIDTH = 480;

/**
 * next/image loader that resizes the PokeAPI artwork through the free
 * wsrv.nl proxy, so it does not use Vercel's image optimization quota.
 * Local files and other URLs are returned untouched.
 */
export default function imageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  if (!src.startsWith("https://raw.githubusercontent.com/")) return src;
  const params = new URLSearchParams({
    url: src,
    // The source artwork is only 475px wide; never upscale it. Huge decoded
    // bitmaps (3840px ≈ 59 MB each) make iOS reload the page (out of memory).
    w: String(Math.min(width, MAX_WIDTH)),
    we: "", // without enlargement
    q: String(quality ?? 75),
    output: "webp",
  });
  return `https://wsrv.nl/?${params}`;
}
