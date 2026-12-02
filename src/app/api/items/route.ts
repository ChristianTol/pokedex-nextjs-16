import { NextResponse } from "next/server";
import { getBattleItems, getItemInfo } from "@/lib/pokeapi/items";

const MAX_NAMES = 5;
const ITEM_PATTERN = /^[a-z0-9-]{1,60}$/;

/**
 * Without a query: the names and descriptions of the battle item list. With
 * `?names=a,b`: those of the given items (one a form is tied to, say).
 */
export async function GET(request: Request) {
  const names = new URL(request.url).searchParams.get("names");
  const slugs = names?.split(",");
  if (
    slugs &&
    (slugs.length > MAX_NAMES || slugs.some((slug) => !ITEM_PATTERN.test(slug)))
  ) {
    return NextResponse.json({ error: "Invalid names" }, { status: 400 });
  }

  try {
    return NextResponse.json(
      await (slugs ? getItemInfo(slugs) : getBattleItems()),
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load items" },
      { status: 502 },
    );
  }
}
