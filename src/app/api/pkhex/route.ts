import { NextResponse } from "next/server";
import { fetchPokeApi } from "@/lib/pokeapi/client";
import { getExportDetail } from "@/lib/pokeapi/detail/export";
import { exportPokemon, parseExportBody } from "@/lib/pkhex/export";

/**
 * Random numbers from the system's source, taken a block at a time. The search
 * for a seed in Legends: Z-A draws two numbers per seed it tries, up to millions
 * for a shiny; one call to `crypto.getRandomValues` per number was most of that time.
 */
function randomSource(): () => number {
  const block = new Uint32Array(8192);
  let next = block.length;
  return () => {
    if (next === block.length) {
      crypto.getRandomValues(block);
      next = 0;
    }
    return block[next++];
  };
}

/**
 * The Pokémon file of a build, for PKHeX. The file is only made here, on the
 * server, from the rules in lib/pkhex, so no request can get a file that
 * breaks them. Nothing about the trainer is stored.
 */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ issues: [{ code: "invalid" }] }, { status: 400 });
  }
  const body = parseExportBody(raw);
  if (!body) return NextResponse.json({ issues: [{ code: "invalid" }] }, { status: 400 });

  const checkOnly = new URL(request.url).searchParams.has("check");
  const result = await exportPokemon(
    body,
    {
      random: randomSource(),
      now: new Date(),
    },
    {
      detail: (speciesId, formId) => getExportDetail(speciesId, formId),
      // The PP of a move is no part of what makes a file legal, so a check does not wait for PokéAPI for it.
      movePp: async (slug) => (checkOnly ? null : (await fetchPokeApi<{ pp: number | null }>(`/move/${slug}`)).pp),
    },
  );

  if (!result.ok) {
    const unavailable = result.issues.some((issue) => issue.code === "unavailable");
    return NextResponse.json({ issues: result.issues }, { status: unavailable ? 502 : 422 });
  }
  // `?check` only says whether the file can be made, so the page can show a build is legal before it is downloaded.
  if (checkOnly) {
    return NextResponse.json(
      { ok: true, notes: result.notes?.map((note) => note.code) ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return new Response(result.file.bytes as BodyInit, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${result.file.fileName}"`,
      "Cache-Control": "no-store",
      // What the file does differently from the build, for the page to say.
      ...(result.notes?.length ? { "X-Pkhex-Notes": result.notes.map((note) => note.code).join(",") } : {}),
    },
  });
}
