import { NDJSON, type AdviceEvent, type AdviceStep } from "./progress";

/**
 * Posts `body` to an advice route and resolves with its answer, calling
 * `onStep` for every step the server reports on the way. Rejects when the
 * server could not give advice.
 */
export async function fetchAdvice<T>(
  url: string,
  body: unknown,
  signal: AbortSignal,
  onStep: (step: AdviceStep) => void,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: NDJSON },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(String(response.status));
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let result: { value: T } | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as AdviceEvent;
    if ("error" in event) throw new Error(String(event.error));
    if ("step" in event) onStep(event.step);
    else result = { value: event.result as T };
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(handle);
  }
  handle(buffer);
  if (!result) throw new Error("No answer");
  return (result as { value: T }).value;
}
