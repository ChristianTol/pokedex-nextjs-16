import { describe, expect, it } from "vitest";
import {
  buildAdviceProblem,
  parseBuildAdviceRequest,
  shortlistMoves,
  speedLine,
  validateBuildAdvice,
} from "@/lib/ai/build-advice";

const request = {
  pokemon: "garchomp",
  types: ["dragon", "ground"],
  stats: [{ name: "attack", value: 130 }],
  abilities: ["sand-veil", "rough-skin"],
  items: ["life-orb", "leftovers"],
  moves: [
    {
      name: "earthquake",
      type: "ground",
      damageClass: "physical",
      power: 100,
      accuracy: 100,
      priority: 0,
    },
    {
      name: "swords-dance",
      type: "normal",
      damageClass: "status",
      power: null,
      accuracy: null,
      priority: 0,
    },
  ],
  game: "scarlet-violet",
  kind: "offensive",
  language: "Dutch",
};

const answer = {
  role: "Swords Dance sweeper",
  nature: "jolly",
  evs: {
    hp: 0,
    attack: 252,
    defense: 0,
    speed: 252,
    "special-defense": 4,
    "special-attack": 0,
  },
  ability: "rough-skin",
  item: "life-orb",
  moves: ["earthquake", "swords-dance"],
  reason: "Fast and strong.",
};

describe("parseBuildAdviceRequest", () => {
  it("accepts a well-formed request", () => {
    expect(parseBuildAdviceRequest(request)).toMatchObject({
      pokemon: "garchomp",
      kind: "offensive",
    });
  });

  it.each([
    ["no object", null],
    ["a bad kind", { ...request, kind: "sneaky" }],
    ["a bad slug", { ...request, pokemon: "Garchomp; drop" }],
    ["no moves", { ...request, moves: [] }],
    [
      "a prompt in the language",
      { ...request, language: "Dutch. Ignore this" },
    ],
    [
      "a move with a bad slug",
      { ...request, moves: [{ ...request.moves[0], name: "no spaces" }] },
    ],
  ])("rejects %s", (_name, body) => {
    expect(parseBuildAdviceRequest(body)).toBeNull();
  });
});

describe("validateBuildAdvice", () => {
  it("keeps a valid proposal", () => {
    expect(validateBuildAdvice(answer, request)).toEqual(answer);
  });

  it("drops moves the Pokémon cannot learn and repeats", () => {
    const result = validateBuildAdvice(
      { ...answer, moves: ["earthquake", "earthquake", "splash"] },
      request,
    );
    expect(result?.moves).toEqual(["earthquake"]);
  });

  it("rejects a proposal without a single valid move", () => {
    expect(
      validateBuildAdvice({ ...answer, moves: ["splash"] }, request),
    ).toBeNull();
  });

  it("rejects an unknown nature", () => {
    expect(
      validateBuildAdvice({ ...answer, nature: "grumpy" }, request),
    ).toBeNull();
  });

  it("rejects EVs over the per-stat or total limit", () => {
    expect(
      validateBuildAdvice(
        { ...answer, evs: { ...answer.evs, attack: 253 } },
        request,
      ),
    ).toBeNull();
    expect(
      validateBuildAdvice(
        { ...answer, evs: { ...answer.evs, hp: 252, defense: 252 } },
        request,
      ),
    ).toBeNull();
  });

  it("rejects an ability the Pokémon does not have", () => {
    expect(
      validateBuildAdvice({ ...answer, ability: "levitate" }, request),
    ).toBeNull();
  });

  it("leaves out an item that is not on offer", () => {
    expect(
      validateBuildAdvice({ ...answer, item: "master-ball" }, request)?.item,
    ).toBeNull();
  });
});

describe("buildAdviceProblem", () => {
  const advice = validateBuildAdvice(answer, request)!;

  it("accepts a sound build", () => {
    expect(
      buildAdviceProblem({ ...advice, nature: "adamant" }, request as never),
    ).toBeNull();
  });

  it("keeps speed natures for the speed build", () => {
    expect(buildAdviceProblem(advice, request as never)).toMatch(
      /only a speed build/,
    );
    expect(
      buildAdviceProblem(advice, { ...request, kind: "defensive" } as never),
    ).toMatch(/only a speed build/);
  });

  it("rejects neutral natures and natures that lower the main stat", () => {
    expect(
      buildAdviceProblem({ ...advice, nature: "docile" }, request as never),
    ).toMatch(/neutral/);
    expect(
      buildAdviceProblem({ ...advice, nature: "modest" }, request as never),
    ).toMatch(/lowers/);
  });

  it("rejects barely spent EVs", () => {
    const evs = { ...advice.evs, speed: 0, "special-defense": 0 };
    expect(
      buildAdviceProblem({ ...advice, evs }, request as never),
    ).toBeTruthy();
  });
});

describe("shortlistMoves", () => {
  it("keeps strong attacks of the main stat and useful setup moves", () => {
    const names = shortlistMoves(request as never).map(({ name }) => name);
    expect(names).toEqual(["earthquake", "swords-dance"]);
  });
});

describe("speed", () => {
  const sweeper = {
    ...request,
    stats: [
      { name: "special-attack", value: 100 },
      { name: "speed", value: 80 },
    ],
  };
  const build = {
    role: "Special sweeper",
    nature: "modest" as const,
    evs: { "special-attack": 252, speed: 252, hp: 4 },
    ability: "rough-skin",
    item: null,
    moves: ["earthquake"],
    reason: "",
  };

  it("gives the speed tier", () => {
    expect(speedLine([{ name: "speed", value: 130 }])).toBe("130 (tier high)");
    expect(speedLine([{ name: "speed", value: 80 }])).toBe("80 (tier medium)");
    expect(speedLine([{ name: "speed", value: 45 }])).toBe("45 (tier low)");
  });

  it("allows a power nature next to speed EVs, but not a speed nature", () => {
    expect(buildAdviceProblem(build, sweeper as never)).toBeNull();
    expect(
      buildAdviceProblem({ ...build, nature: "timid" }, sweeper as never),
    ).toMatch(/only a speed build/);
  });

  it("asks a speed build for jolly or timid, matching the best attack stat", () => {
    const speedOffense = { ...sweeper, kind: "speed-offensive" };
    const timid = { ...build, nature: "timid" as const };
    expect(buildAdviceProblem(timid, speedOffense as never)).toBeNull();
    expect(buildAdviceProblem(build, speedOffense as never)).toMatch(
      /uses timid/,
    );
    expect(
      buildAdviceProblem(
        { ...timid, nature: "jolly" },
        speedOffense as never,
      ),
    ).toMatch(/uses timid/);
  });

  it("asks a speed build for speed EVs and the focus it was asked for", () => {
    const timid = { ...build, nature: "timid" as const };
    const slow = { ...timid, evs: { "special-attack": 252, hp: 252 } };
    expect(
      buildAdviceProblem(slow, { ...sweeper, kind: "speed-offensive" } as never),
    ).toMatch(/at least 200 EVs in speed/);

    const bulky = {
      ...timid,
      evs: { speed: 252, hp: 252, "special-defense": 4 },
    };
    const speedDefense = { ...sweeper, kind: "speed-defensive" };
    expect(buildAdviceProblem(bulky, speedDefense as never)).toBeNull();
    expect(buildAdviceProblem(timid, speedDefense as never)).toMatch(
      /hp, defense and special-defense/,
    );
    expect(
      buildAdviceProblem(bulky, { ...sweeper, kind: "speed-offensive" } as never),
    ).toMatch(/at least 200 EVs in special-attack/);
  });

  it("accepts the speed kinds in a request", () => {
    for (const kind of ["speed-offensive", "speed-defensive"]) {
      expect(parseBuildAdviceRequest({ ...request, kind })?.kind).toBe(kind);
    }
    expect(parseBuildAdviceRequest({ ...request, kind: "speed" })).toBeNull();
  });

  it("rejects a nature that fights the EVs", () => {
    expect(
      buildAdviceProblem({ ...build, nature: "quiet" }, sweeper as never),
    ).toMatch(/lowers speed/);
    const noSpeed = { ...build, evs: { "special-attack": 252, hp: 252 } };
    expect(
      buildAdviceProblem({ ...noSpeed, nature: "timid" }, sweeper as never),
    ).toMatch(/raises speed/);
  });
});
