import { NextResponse } from "next/server";
import { pkhexGameOf } from "@/lib/pkhex/games";
import { pkhexRules } from "@/lib/pkhex/rules";

/** What a file of a species can hold in a game (moves with their lowest level, abilities); 404 when there is no such file. */
export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const game = pkhexGameOf(searchParams.get("game"));
  const species = Number(searchParams.get("species"));
  const form = Number(searchParams.get("form") ?? 0);
  const rules = game && Number.isInteger(species) && Number.isInteger(form) ? pkhexRules(game, species, form) : null;
  if (!rules) return NextResponse.json({ error: "No file for this" }, { status: 404 });
  return NextResponse.json(rules, { headers: { "Cache-Control": "public, max-age=86400" } });
}
