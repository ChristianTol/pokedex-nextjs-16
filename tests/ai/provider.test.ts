import { describe, expect, it } from "vitest";
import { configuredProvider } from "@/lib/ai/provider";

describe("configuredProvider", () => {
  it("is off without any configuration", () => {
    expect(configuredProvider({})).toBeNull();
  });

  it("uses Claude when a key is set", () => {
    expect(configuredProvider({ ANTHROPIC_API_KEY: "key" })).toBe("anthropic");
  });

  it("uses Ollama when only a model is set", () => {
    expect(configuredProvider({ OLLAMA_MODEL: "llama3" })).toBe("ollama");
  });

  it("follows an explicit choice, and is off if that one is not configured", () => {
    const both = { ANTHROPIC_API_KEY: "key", OLLAMA_MODEL: "llama3" };
    expect(configuredProvider({ ...both, AI_PROVIDER: "ollama" })).toBe(
      "ollama",
    );
    expect(configuredProvider({ ...both, AI_PROVIDER: "anthropic" })).toBe(
      "anthropic",
    );
    expect(
      configuredProvider({ ANTHROPIC_API_KEY: "key", AI_PROVIDER: "ollama" }),
    ).toBeNull();
  });

  it("ignores an unknown provider", () => {
    expect(
      configuredProvider({ ANTHROPIC_API_KEY: "key", AI_PROVIDER: "other" }),
    ).toBeNull();
  });
});
