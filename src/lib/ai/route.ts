import { NextResponse } from "next/server";
import { adviceResponse, type AdviceStep } from "./progress";
import { configuredProvider } from "./provider";

/**
 * The shared start of every advice route: 503 without an AI provider, 400
 * when the body does not parse, otherwise `run` answers with the parsed
 * request and a way to report its steps.
 */
export async function adviceRoute<Req>(
  request: Request,
  parse: (body: unknown) => Req | null,
  run: (body: Req, step: (step: AdviceStep) => void) => Promise<unknown>,
): Promise<Response> {
  if (!configuredProvider()) {
    return NextResponse.json(
      { error: "AI is not configured" },
      { status: 503 },
    );
  }
  const body = parse(await request.json().catch(() => null));
  if (!body) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  return adviceResponse(request, (step) => run(body, step));
}
