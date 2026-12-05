import { NextResponse } from "next/server";
import { getMoveCoverages } from "@/lib/pokeapi/move-coverage";

/** The types of the damaging moves a Pokémon can learn and what they hit hard. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^\d{1,5}$/.test(id) || Number(id) < 1) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  try {
    const coverage = (await getMoveCoverages([Number(id)])).get(Number(id));
    if (!coverage) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(coverage);
  } catch {
    return NextResponse.json(
      { error: "Could not load move coverage" },
      { status: 502 },
    );
  }
}
