import { NextResponse } from "next/server";
import { isAiAvailable } from "@/lib/ai/provider";

/** Whether the AI advisor can answer; never the key or the provider itself. */
export async function GET() {
  return NextResponse.json({ available: await isAiAvailable() });
}
