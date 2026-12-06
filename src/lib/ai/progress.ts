import { NextResponse } from "next/server";

/** What the server is doing while an advice request is being answered. */
export type AdviceStep =
  "prepare" | "generate" | "check" | "retry" | "fallback";

/** One line of the progress stream (newline-delimited JSON). */
export type AdviceEvent =
  { step: AdviceStep } | { result: unknown } | { error: number };

export const NDJSON = "application/x-ndjson";

/** A failure that is answered with this status (and nothing else). */
export class AdviceError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const statusOf = (error: unknown) =>
  error instanceof AdviceError ? error.status : 502;

/**
 * Runs `run` and answers with its result. A client that asks for
 * `application/x-ndjson` also gets a line for every step `run` reports, so it
 * can show what is going on; any other client gets the plain JSON answer.
 */
export function adviceResponse(
  request: Request,
  run: (step: (step: AdviceStep) => void) => Promise<unknown>,
): Response | Promise<Response> {
  if (!request.headers.get("accept")?.includes(NDJSON)) {
    return run(() => {}).then(
      (result) => NextResponse.json(result),
      (error: unknown) =>
        NextResponse.json(
          {
            error:
              error instanceof AdviceError
                ? error.message
                : "Could not get advice",
          },
          { status: statusOf(error) },
        ),
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AdviceEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        send({ result: await run((step) => send({ step })) });
      } catch (error) {
        send({ error: statusOf(error) });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": NDJSON, "Cache-Control": "no-cache" },
  });
}
