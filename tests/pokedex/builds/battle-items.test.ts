import { describe, expect, it } from "vitest";
import type { PokemonStat } from "@/lib/pokeapi/detail";
import {
  battleItemsForGame,
  formItem,
  type BuildPokemon,
  suggestedBattleItem,
} from "@/lib/pokedex/builds/battle-items";
import { parseItemDescriptions } from "@/lib/pokeapi/items";
import type { TrainingAdvice } from "@/lib/pokedex/builds/training-advice";

const stats = (
  attack: number,
  specialAttack: number,
  speed = 130,
): PokemonStat[] => [
  { name: "hp", value: 80 },
  { name: "attack", value: attack },
  { name: "defense", value: 80 },
  { name: "special-attack", value: specialAttack },
  { name: "special-defense", value: 80 },
  { name: "speed", value: speed },
];

const advice = (stat: string): TrainingAdvice => ({
  nature: "jolly",
  increasedStat: "speed",
  decreasedStat: stat === "attack" ? "special-attack" : "attack",
  evs: [
    { stat, value: 252 },
    { stat: "speed", value: 252 },
    { stat: "hp", value: 4 },
  ],
});

describe("battleItemsForGame", () => {
  it("only has the items that exist in the game's generation", () => {
    expect(battleItemsForGame("gold-silver")).toContain("leftovers");
    expect(battleItemsForGame("gold-silver")).not.toContain("choice-band");
    expect(battleItemsForGame("emerald")).not.toContain("choice-specs");
    expect(battleItemsForGame("sword-shield")).toContain("heavy-duty-boots");
    expect(battleItemsForGame("sword-shield")).not.toContain("covert-cloak");
    expect(battleItemsForGame("sword-shield")).toContain("assault-vest");
  });

  it("has none without a game or in games without held items", () => {
    expect(battleItemsForGame(null)).toEqual([]);
    expect(battleItemsForGame("legends-arceus")).toEqual([]);
  });
});

const pokemon = (
  speciesName: string,
  overrides: Partial<BuildPokemon> = {},
): BuildPokemon => ({
  speciesName,
  name: speciesName,
  types: ["normal"],
  abilities: [],
  stats: stats(100, 100),
  ...overrides,
});

const ability = (name: string) =>
  ({ name }) as BuildPokemon["abilities"][number];

describe("suggestedBattleItem", () => {
  const suggest = (
    mon: BuildPokemon,
    kind: "offensive" | "defensive",
    game: string | null,
    stat = "attack",
  ) => suggestedBattleItem(advice(stat), mon, kind, game);

  it("suggests the Choice item of the attacking side", () => {
    expect(
      suggest(
        pokemon("x", { stats: stats(120, 70) }),
        "offensive",
        "scarlet-violet",
      ),
    ).toBe("choice-band");
    expect(
      suggest(
        pokemon("x", { stats: stats(70, 120) }),
        "offensive",
        "scarlet-violet",
        "special-attack",
      ),
    ).toBe("choice-specs");
  });

  it("suggests Choice Scarf for a mid-speed attacker", () => {
    const suggestScarf = (mon: BuildPokemon, game = "scarlet-violet") =>
      suggestedBattleItem(advice("attack"), mon, "offensive", game);
    expect(suggestScarf(pokemon("x", { stats: stats(100, 60, 85) }))).toBe(
      "choice-scarf",
    );
    // Too slow, too fast, or an attack so high that Band is better.
    expect(suggestScarf(pokemon("x", { stats: stats(100, 60, 60) }))).toBe(
      "choice-band",
    );
    expect(suggestScarf(pokemon("x", { stats: stats(100, 60, 110) }))).toBe(
      "choice-band",
    );
    expect(suggestScarf(pokemon("x", { stats: stats(130, 60, 85) }))).toBe(
      "choice-band",
    );
    // No Choice Scarf before generation 4.
    expect(
      suggestScarf(pokemon("x", { stats: stats(100, 60, 85) }), "emerald"),
    ).toBe("leftovers");
  });

  it("falls back when the game has no Choice Specs", () => {
    expect(
      suggest(
        pokemon("x", { stats: stats(70, 120) }),
        "offensive",
        "emerald",
        "special-attack",
      ),
    ).toBe("leftovers");
  });

  it("suggests Leftovers for a defensive build, and nothing without items", () => {
    expect(suggest(pokemon("x"), "defensive", "scarlet-violet")).toBe(
      "leftovers",
    );
    expect(suggest(pokemon("x"), "defensive", null)).toBeNull();
    expect(suggest(pokemon("x"), "defensive", "red-blue")).toBeNull();
  });

  it("suggests the item of its own for a few Pokémon", () => {
    expect(
      suggest(pokemon("flutter-mane"), "offensive", "scarlet-violet"),
    ).toBe("covert-cloak");
    expect(suggest(pokemon("chansey"), "defensive", "scarlet-violet")).toBe(
      "eviolite",
    );
    expect(suggest(pokemon("ferrothorn"), "defensive", "sword-shield")).toBe(
      "rocky-helmet",
    );
  });

  it("uses the next rule when the game lacks that item", () => {
    expect(
      suggest(
        pokemon("flutter-mane"),
        "offensive",
        "sword-shield",
        "special-attack",
      ),
    ).toBe("choice-specs");
  });

  it("suggests Toxic Orb for Poison Heal", () => {
    const gliscor = pokemon("gliscor", { abilities: [ability("poison-heal")] });
    expect(suggest(gliscor, "defensive", "scarlet-violet")).toBe("toxic-orb");
  });

  it("suggests Booster Energy for Protosynthesis and Quark Drive, offensive only", () => {
    const paradox = pokemon("roaring-moon", {
      abilities: [ability("protosynthesis")],
    });
    expect(suggest(paradox, "offensive", "scarlet-violet")).toBe(
      "booster-energy",
    );
    expect(suggest(paradox, "defensive", "scarlet-violet")).toBe("leftovers");
    expect(suggest(paradox, "offensive", "sword-shield")).toBe("choice-band");
  });

  it("suggests Black Sludge for a defensive Poison type", () => {
    const toxapex = pokemon("toxapex", { types: ["poison", "water"] });
    expect(suggest(toxapex, "defensive", "scarlet-violet")).toBe(
      "black-sludge",
    );
    expect(suggest(toxapex, "offensive", "scarlet-violet")).toBe("choice-band");
    expect(suggest(toxapex, "defensive", "diamond-pearl")).toBe("black-sludge");
    expect(suggest(toxapex, "defensive", "gold-silver")).toBe("leftovers");
  });

  it("suggests the item a form is tied to", () => {
    const mega = pokemon("charizard", { name: "charizard-mega-x" });
    expect(suggest(mega, "offensive", "x-y")).toBe("charizardite-x");
    // No Mega Evolution in Scarlet/Violet: the species rule applies.
    expect(suggest(mega, "offensive", "scarlet-violet")).toBe(
      "heavy-duty-boots",
    );
    expect(
      suggest(
        pokemon("ogerpon", { name: "ogerpon-wellspring-mask" }),
        "offensive",
        "scarlet-violet",
      ),
    ).toBe("wellspring-mask");
    expect(
      suggest(
        pokemon("zacian", { name: "zacian-crowned" }),
        "offensive",
        "sword-shield",
      ),
    ).toBe("rusted-sword");
  });
});

describe("formItem and the item list", () => {
  it("knows items of the later Mega Evolutions and of the normal forms", () => {
    expect(formItem("dragonite-mega", "legends-za")).toBe("dragoninite");
    expect(formItem("dialga", "platinum")).toBe("adamant-orb");
    expect(formItem("groudon", "omega-ruby-alpha-sapphire")).toBe("red-orb");
    expect(formItem("groudon", "emerald")).toBeNull();
    expect(formItem("groudon", "sun-moon")).toBeNull();
    expect(formItem("groudon-primal", "ultra-sun-ultra-moon")).toBe("red-orb");
    expect(formItem("kyogre-primal", "sun-moon")).toBe("blue-orb");
  });

  it("knows the Plates of Arceus and the Drives of Genesect", () => {
    expect(formItem("arceus-fire", "platinum")).toBe("flame-plate");
    expect(formItem("arceus-fire", "legends-arceus")).toBeNull();
    expect(formItem("arceus-normal", "platinum")).toBeNull();
    expect(formItem("arceus-fairy", "platinum")).toBeNull();
    expect(formItem("arceus-fairy", "x-y")).toBe("pixie-plate");
    expect(formItem("genesect-douse", "black-2-white-2")).toBe("douse-drive");
    expect(formItem("genesect-douse", "platinum")).toBeNull();
    expect(formItem("genesect", "black-2-white-2")).toBeNull();
  });

  it("knows the Memories of Silvally and the item of Ultra Necrozma", () => {
    expect(formItem("silvally-fire", "sun-moon")).toBe("fire-memory");
    expect(formItem("silvally-fairy", "scarlet-violet")).toBe("fairy-memory");
    expect(formItem("silvally-fire", "x-y")).toBeNull();
    expect(formItem("silvally-normal", "sun-moon")).toBeNull();
    expect(formItem("necrozma-ultra", "ultra-sun-ultra-moon")).toBe(
      "ultranecrozium-z--held",
    );
    expect(formItem("necrozma-ultra", "sun-moon")).toBeNull();
    expect(formItem("necrozma-ultra", "sword-shield")).toBeNull();
  });

  it("adds the item of the form to the list of the game", () => {
    expect(battleItemsForGame("x-y", "charizard-mega-x")).toContain(
      "charizardite-x",
    );
    expect(battleItemsForGame("x-y")).not.toContain("charizardite-x");
  });
});

describe("parseItemDescriptions", () => {
  it("takes the newest text per language and prefers kanji Japanese", () => {
    expect(
      parseItemDescriptions([
        { text: "Old.", language: { name: "en" } },
        { text: "かな", language: { name: "ja-hrkt" } },
        { text: "漢字", language: { name: "ja" } },
        { text: "Newest.\n", language: { name: "en" } },
        { text: "ignored", language: { name: "zh-hans" } },
      ]),
    ).toEqual({ en: "Newest.", ja: "漢字" });
  });
});
