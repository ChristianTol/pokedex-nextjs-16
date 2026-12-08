import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as status } from "@/app/api/ai/status/route";
import { POST as buildAdvice } from "@/app/api/ai/build-advice/route";
import { POST as compareAdvice } from "@/app/api/ai/compare-advice/route";
import { POST as matchupAdvice } from "@/app/api/ai/matchup-advice/route";
import {
  configuredProvider,
  generateJson,
  isAiAvailable,
} from "@/lib/ai/provider";

vi.mock("@/lib/ai/provider", () => ({
  configuredProvider: vi.fn(),
  generateJson: vi.fn(),
  isAiAvailable: vi.fn(),
}));

const body = {
  pokemon: "pikachu",
  types: ["electric"],
  stats: [{ name: "speed", value: 90 }],
  abilities: ["static"],
  items: ["light-ball"],
  moves: [
    {
      name: "thunderbolt",
      type: "electric",
      damageClass: "special",
      power: 90,
      accuracy: 100,
      priority: 0,
    },
  ],
  game: "scarlet-violet",
  kind: "offensive",
  language: "English",
};

const post = (payload: unknown) =>
  buildAdvice(
    new Request("http://localhost/api/ai/build-advice", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  );

describe("AI routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reports availability without revealing anything else", async () => {
    vi.mocked(isAiAvailable).mockResolvedValue(false);
    const response = await status();
    expect(await response.json()).toEqual({ available: false });
  });

  it("answers 503 when no provider is configured", async () => {
    vi.mocked(configuredProvider).mockReturnValue(null);
    expect((await post(body)).status).toBe(503);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("answers 400 to an invalid request without calling the model", async () => {
    vi.mocked(configuredProvider).mockReturnValue("anthropic");
    expect((await post({ ...body, moves: [] })).status).toBe(400);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("returns the validated proposal", async () => {
    vi.mocked(configuredProvider).mockReturnValue("anthropic");
    vi.mocked(generateJson).mockResolvedValue({
      role: "Special attacker",
      nature: "timid",
      evs: {
        hp: 0,
        attack: 0,
        defense: 0,
        speed: 252,
        "special-defense": 4,
        "special-attack": 252,
      },
      ability: "static",
      item: "light-ball",
      moves: ["thunderbolt", "made-up-move"],
      reason: "Fast special attacker.",
    });
    const response = await post(body);
    expect(response.status).toBe(200);
    expect((await response.json()).moves).toEqual(["thunderbolt"]);
  });

  it("answers 502 when the model's answer is not a valid build", async () => {
    vi.mocked(configuredProvider).mockReturnValue("anthropic");
    vi.mocked(generateJson).mockResolvedValue({ nature: "timid" });
    expect((await post(body)).status).toBe(502);
  });

  it("answers 502 when the provider fails", async () => {
    vi.mocked(configuredProvider).mockReturnValue("ollama");
    vi.mocked(generateJson).mockRejectedValue(new Error("down"));
    expect((await post(body)).status).toBe(502);
  });
});

describe("matchup advice route", () => {
  beforeEach(() => vi.clearAllMocks());

  const postMatchup = (payload: unknown) =>
    matchupAdvice(
      new Request("http://localhost/api/ai/matchup-advice", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    );

  it("answers 503 when no provider is configured", async () => {
    vi.mocked(configuredProvider).mockReturnValue(null);
    const response = await postMatchup({
      members: [4],
      opponents: [7],
      language: "Dutch",
    });
    expect(response.status).toBe(503);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("answers 400 to an invalid request without calling the model", async () => {
    vi.mocked(configuredProvider).mockReturnValue("anthropic");
    expect(
      (await postMatchup({ members: [4], opponents: [], language: "Dutch" }))
        .status,
    ).toBe(400);
    expect(generateJson).not.toHaveBeenCalled();
  });
});

describe("advice progress stream", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reports the steps and then the answer to a client that asks for it", async () => {
    vi.mocked(configuredProvider).mockReturnValue("anthropic");
    vi.mocked(generateJson).mockResolvedValue({ nature: "timid" });
    const response = await buildAdvice(
      new Request("http://localhost/api/ai/build-advice", {
        method: "POST",
        headers: { Accept: "application/x-ndjson" },
        body: JSON.stringify(body),
      }),
    );
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events[0]).toEqual({ step: "generate" });
    expect(events).toContainEqual({ step: "check" });
    expect(events).toContainEqual({ step: "retry" });
    expect(events.at(-1)).toEqual({ error: 502 });
  });
});

describe("compare advice route", () => {
  beforeEach(() => vi.clearAllMocks());

  const postCompare = (payload: unknown) =>
    compareAdvice(
      new Request("http://localhost/api/ai/compare-advice", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    );

  it("answers 503 when no provider is configured", async () => {
    vi.mocked(configuredProvider).mockReturnValue(null);
    const response = await postCompare({ a: 4, b: 7, language: "Dutch" });
    expect(response.status).toBe(503);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it("answers 400 to an invalid request without calling the model", async () => {
    vi.mocked(configuredProvider).mockReturnValue("anthropic");
    expect((await postCompare({ a: 4, b: 4, language: "Dutch" })).status).toBe(
      400,
    );
    expect(generateJson).not.toHaveBeenCalled();
  });
});
