import { NextResponse } from "next/server";
import {
  BUILD_ADVICE_SCHEMA,
  BUILD_ADVICE_SYSTEM_PROMPT,
  buildAdvicePrompt,
  buildAdviceProblem,
  parseBuildAdviceRequest,
  validateBuildAdvice,
} from "@/lib/ai/build-advice";
import { configuredProvider, generateJson } from "@/lib/ai/provider";

const MAX_RETRIES = 2;

/** A build proposal for one Pokémon, checked against the options it was given. */
export async function POST(request: Request) {
  if (!configuredProvider()) {
    return NextResponse.json(
      { error: "AI is not configured" },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const advice = parseBuildAdviceRequest(body);
  if (!advice) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const prompt = buildAdvicePrompt(advice);
    let proposal = null;
    let feedback = "";
    // A weak model sometimes breaks a rule: tell it what was wrong and retry.
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const answer = await generateJson({
        system: BUILD_ADVICE_SYSTEM_PROMPT,
        prompt: feedback
          ? `${prompt}

Your previous answer was rejected: ${feedback}`
          : prompt,
        schema: BUILD_ADVICE_SCHEMA,
      });
      const candidate = validateBuildAdvice(answer, advice);
      if (!candidate) {
        feedback =
          "it was not a valid build; use only the given abilities, items and moves.";
        continue;
      }
      proposal = candidate;
      const problem = buildAdviceProblem(candidate, advice);
      if (!problem) break;
      feedback = problem;
    }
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
