import { NextResponse } from "next/server";
import {
  BUILD_ADVICE_SCHEMA,
  BUILD_ADVICE_SYSTEM_PROMPT,
  buildAdvicePrompt,
  parseBuildAdviceRequest,
  validateBuildAdvice,
} from "@/lib/ai/build-advice";
import { configuredProvider, generateJson } from "@/lib/ai/provider";

/** A build proposal for one Pokémon, checked against the options it was given. */
export async function POST(request: Request) {
  if (!configuredProvider()) {
    return NextResponse.json({ error: "AI is not configured" }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const advice = parseBuildAdviceRequest(body);
  if (!advice) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const answer = await generateJson({
      system: BUILD_ADVICE_SYSTEM_PROMPT,
      prompt: buildAdvicePrompt(advice),
      schema: BUILD_ADVICE_SCHEMA,
    });
    const proposal = validateBuildAdvice(answer, advice);
    if (!proposal) {
      return NextResponse.json(
        { error: "The answer was not a valid build" },
        { status: 502 },
      );
    }
    return NextResponse.json(proposal);
  } catch {
    return NextResponse.json(
      { error: "Could not get advice" },
      { status: 502 },
    );
  }
}
