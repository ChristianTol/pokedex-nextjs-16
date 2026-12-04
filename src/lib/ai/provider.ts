import Anthropic from "@anthropic-ai/sdk";

/**
 * Server-side only: the keys never reach the browser. Configure with
 * environment variables (see `.env.local`):
 *
 * - `AI_PROVIDER`: "anthropic" or "ollama"; by default Claude when
 *   `ANTHROPIC_API_KEY` is set, otherwise no AI.
 * - `AI_MODEL`: the Claude model (default Haiku, the cheapest).
 * - `OLLAMA_URL` / `OLLAMA_MODEL`: a local server and model.
 * - `OLLAMA_NUM_CTX`: context size in tokens for Ollama (default 8192).
 */
export type AiProvider = "anthropic" | "ollama";

const DEFAULT_CLAUDE_MODEL = "claude-haiku-4-5";
const DEFAULT_OLLAMA_URL = "http://localhost:11434";
const OLLAMA_STATUS_TIMEOUT_MS = 1500;
const DEFAULT_OLLAMA_NUM_CTX = 8192;
const MAX_OUTPUT_TOKENS = 2000;

export function configuredProvider(
  env: Record<string, string | undefined> = process.env,
): AiProvider | null {
  const choice = env.AI_PROVIDER?.toLowerCase();
  const anthropic = env.ANTHROPIC_API_KEY ? "anthropic" : null;
  const ollama = env.OLLAMA_MODEL ? "ollama" : null;
  if (choice === "anthropic") return anthropic;
  if (choice === "ollama") return ollama;
  return choice ? null : (anthropic ?? ollama);
}

function ollamaUrl(env: Record<string, string | undefined> = process.env) {
  return (env.OLLAMA_URL || DEFAULT_OLLAMA_URL).replace(/\/+$/, "");
}

/** Whether a request would be answered: a key is set, or Ollama is up. */
export async function isAiAvailable(): Promise<boolean> {
  const provider = configuredProvider();
  if (provider === "anthropic") return true;
  if (provider !== "ollama") return false;
  try {
    const response = await fetch(`${ollamaUrl()}/api/tags`, {
      signal: AbortSignal.timeout(OLLAMA_STATUS_TIMEOUT_MS),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export type JsonRequest = {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
};

async function claudeJson({ system, prompt, schema }: JsonRequest) {
  const client = new Anthropic();
  const response = await client.messages.create({
    model: process.env.AI_MODEL || DEFAULT_CLAUDE_MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    system,
    messages: [{ role: "user", content: prompt }],
    output_config: { format: { type: "json_schema", schema } },
  });
  if (response.stop_reason === "refusal") {
    throw new Error("The model declined the request");
  }
  const text = response.content.find((block) => block.type === "text");
  if (!text || text.type !== "text") throw new Error("No answer");
  return JSON.parse(text.text) as unknown;
}

async function ollamaJson({ system, prompt, schema }: JsonRequest) {
  const response = await fetch(`${ollamaUrl()}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL,
      stream: false,
      format: schema,
      // The default context (2048 tokens) silently cuts off long prompts.
      options: {
        temperature: 0.3,
        num_ctx: Number(process.env.OLLAMA_NUM_CTX) || DEFAULT_OLLAMA_NUM_CTX,
      },
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`);
  const data = (await response.json()) as { message?: { content?: string } };
  if (!data.message?.content) throw new Error("No answer");
  return JSON.parse(data.message.content) as unknown;
}

/** Asks the configured model for JSON that follows the schema (unvalidated). */
export async function generateJson(request: JsonRequest): Promise<unknown> {
  const provider = configuredProvider();
  if (provider === "anthropic") return claudeJson(request);
  if (provider === "ollama") return ollamaJson(request);
  throw new Error("No AI provider configured");
}
