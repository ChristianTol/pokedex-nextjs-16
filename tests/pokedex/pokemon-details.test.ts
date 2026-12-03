import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  abilityDescriptionModeReducer,
  abilityDescriptionForMode,
  PokemonDetails,
  toggleAbilityDescriptionMode,
} from "@/components/pokedex/PokemonDetails";
import { DETAIL_TABS } from "@/components/pokedex/DetailTabs";
import {
  toggleTrainingValueMode,
  trainingNatureGroups,
} from "@/components/pokedex/TrainingGuide";
import type { PokemonMovesState } from "@/hooks/usePokemonMoves";
import type { Language } from "@/lib/i18n/languages";
import { translate, type MessageKey } from "@/lib/i18n/messages";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import type { MoveInfo, PokemonMoves } from "@/lib/pokeapi/moves";

vi.mock("@/components/pokedex/EvolutionChain", () => ({
  EvolutionChain: () => null,
  FamilyShinyButton: () => null,
}));

vi.mock("@/components/pokedex/PokemonMoves", () => ({
  PokemonMoves: () => null,
}));

vi.mock("@/components/pokedex/TypeMatchups", () => ({
  TypeMatchups: () => null,
}));

describe("PokemonDetails", () => {
  // Every tab, one after the other, so a test can look at all the sections.
  const render = (
    detail: PokemonDetail,
    game: string | null,
    moves: PokemonMovesState = {} as PokemonMovesState,
  ) =>
    DETAIL_TABS.map((tab) =>
      renderToStaticMarkup(
        createElement(PokemonDetails, {
          detail: Object.assign({ heightMeters: 0, weightKg: 0, evYield: [] }, detail),
          onSelectPokemon: () => {},
          moves,
          shinyIds: new Set<number>(),
          onSetShiny: () => {},
          game,
          showSprite: true,
          tab,
        }),
      ),
    ).join("");

  it("stretches the stats section to the height of the evolution section", () => {
    const detail = {
      stats: [{ name: "hp", value: 45 }],
      evolution: {},
      types: ["grass", "poison"],
      name: "bulbasaur",
      id: 1,
      pokemonId: 1,
      abilities: [],
      matchups: [],
    } as unknown as PokemonDetail;
    const markup = render(detail, null);
    const sections = [...markup.matchAll(/<section class="([^"]+)"/g)];

    expect(sections[0]?.[1]).not.toContain("lg:self-center");
    expect(sections[1]?.[1]).not.toContain("lg:self-center");
  });

  it("shows clearly qualified offensive and defensive examples for supported games", () => {
    const detail = {
      stats: [
        { name: "hp", value: 80 },
        { name: "attack", value: 130 },
        { name: "defense", value: 80 },
        { name: "special-attack", value: 60 },
        { name: "special-defense", value: 80 },
        { name: "speed", value: 100 },
      ],
      evolution: {},
      types: ["fire", "flying"],
      name: "charizard",
      id: 6,
      pokemonId: 6,
      abilities: [],
      matchups: [],
    } as unknown as PokemonDetail;

    const markup = render(detail, "sword-shield");
    const sectionTitles = [
      ...markup.matchAll(/<h3 class="text-sm font-semibold text-muted[^\"]*">([^<]+)<\/h3>/g),
    ].map(([, title]) => title);

    expect(markup).toContain("Nature- en EV-richtlijn");
    expect(sectionTitles.slice(-3)).toEqual([
      "Sterktes en zwaktes",
      "Nature- en EV-richtlijn",
      "Moves",
    ]);
    expect(markup).toContain(
      "Voorbeelden op basis van basisstats en beschikbare moves; niet competitief geoptimaliseerd.",
    );
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain("Toon EV-waarden");
    expect(markup.match(/Berekende stats \(level 100\)/g)).toHaveLength(2);
    expect(markup.match(/type="range"/g)).toHaveLength(1);
    expect(markup).toContain('aria-label="Level"');
    expect(markup).toContain('value="100"');
    expect(markup.match(/aria-label="Level (?:20|40|60|80)"/g)).toHaveLength(4);
    expect(markup).toContain('data-pokemon-swipe-exempt="true"');
    expect(markup).toContain("touch-none");
    expect(markup).toContain(
      "Berekend met het gekozen level en de ingestelde IV’s en EV’s.",
    );
    expect(markup).toContain("rounded-xl border border-border/50 p-4");
    expect(markup).toContain("Aanvallend voorbeeld");
    expect(markup).toMatch(/<option value="jolly" selected="">Jolly/);
    const natureOptions = [
      ...markup.matchAll(/<select aria-label="Nature kiezen"[\s\S]*?<\/select>/g),
    ].map(([select]) =>
      [...select.matchAll(/<option value="([^"]+)"/g)].map(([, value]) => value),
    );
    expect(natureOptions).toHaveLength(2);
    const [offensiveNatures, defensiveNatures] = natureOptions;
    const renderedNatureGroups = [
      ...markup.matchAll(
        /(<select aria-label="Nature kiezen"[\s\S]*?<\/select>)/g,
      ),
    ].map(([, select]) =>
      [...select.matchAll(/<optgroup label="([^"]+)">([\s\S]*?)<\/optgroup>/g)].map(
        ([, label, content]) => ({
          label,
          natures: [...content.matchAll(/<option value="([^"]+)"/g)].map(
            ([, value]) => value,
          ),
        }),
      ),
    );
    expect(renderedNatureGroups).toEqual([
      [
        { label: "Aanval", natures: ["adamant", "brave", "lonely", "naughty"] },
        {
          label: "Speciale aanval",
          natures: ["mild", "modest", "quiet", "rash"],
        },
        { label: "Snelheid", natures: ["hasty", "jolly", "naive", "timid"] },
        {
          label: "Neutraal: geen stat verhoogd of verlaagd",
          natures: ["bashful", "docile", "hardy", "quirky", "serious"],
        },
      ],
      [
        {
          label: "Verdediging",
          natures: ["bold", "impish", "lax", "relaxed"],
        },
        {
          label: "Speciale verdediging",
          natures: ["calm", "careful", "gentle", "sassy"],
        },
        { label: "Snelheid", natures: ["hasty", "jolly", "naive", "timid"] },
        {
          label: "Neutraal: geen stat verhoogd of verlaagd",
          natures: ["bashful", "docile", "hardy", "quirky", "serious"],
        },
      ],
    ]);
    expect(offensiveNatures).not.toContain("bold");
    expect(offensiveNatures).not.toContain("relaxed");
    expect(offensiveNatures).not.toContain("impish");
    expect(offensiveNatures).not.toContain("lax");
    expect(offensiveNatures).not.toContain("calm");
    expect(offensiveNatures).not.toContain("gentle");
    expect(offensiveNatures).not.toContain("sassy");
    expect(offensiveNatures).not.toContain("careful");
    expect(defensiveNatures).not.toContain("lonely");
    expect(defensiveNatures).not.toContain("brave");
    expect(defensiveNatures).not.toContain("adamant");
    expect(defensiveNatures).not.toContain("naughty");
    expect(defensiveNatures).not.toContain("modest");
    expect(defensiveNatures).not.toContain("mild");
    expect(defensiveNatures).not.toContain("quiet");
    expect(defensiveNatures).not.toContain("rash");
    for (const nature of ["timid", "hasty", "jolly", "naive"]) {
      expect(offensiveNatures).toContain(nature);
      expect(defensiveNatures).toContain(nature);
    }
    for (const nature of ["hardy", "docile", "serious", "bashful", "quirky"]) {
      expect(offensiveNatures).toContain(nature);
      expect(defensiveNatures).toContain(nature);
    }
    expect(markup).toContain("Jolly (↑ Snelheid, ↓ Speciale aanval)");
    expect(markup).toContain(
      'data-stat="speed" data-nature-effect="up" aria-label="IV&#x27;s en EV&#x27;s aanpassen: Snelheid" class="absolute -translate-x-1/2 -translate-y-1/2 break-words text-center text-xs leading-tight cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"',
    );
    expect(markup).toContain(
      'data-stat="special-attack" data-nature-effect="down" aria-label="IV&#x27;s en EV&#x27;s aanpassen: Speciale aanval" class="absolute -translate-x-1/2 -translate-y-1/2 break-words text-center text-xs leading-tight cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"',
    );
    expect(markup).toContain('<span aria-hidden="true" class="absolute left-full top-0 ml-1 font-bold leading-none text-red-600 dark:text-red-400">↑</span>');
    expect(markup).toContain('<span aria-hidden="true" class="absolute left-full top-0 ml-1 font-bold leading-none text-blue-700 dark:text-blue-400">↓</span>');
    expect(markup).not.toContain("leading-tight font-semibold text-red-600");
    expect(markup).not.toContain("leading-tight font-semibold text-blue-700");
    expect(markup).not.toContain("rounded-full text-white");
    expect(markup.match(/viewBox="0 0 240 240"/g)).toHaveLength(2);
    expect(markup.match(/type="button" data-stat="/g)).toHaveLength(12);
    expect(markup.match(/aria-label="IV&#x27;s en EV&#x27;s aanpassen:/g)).toHaveLength(12);
    expect(markup).not.toContain('role="dialog"');
    expect(markup).toContain(
      '<span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-orange-500"></span><span class="block min-w-0 max-w-full break-words">Aanval</span></span><span class="block font-semibold tabular-nums">359</span></button>',
    );
    expect(markup).toContain(
      '<span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-pink-500"></span><span class="block min-w-0 max-w-full break-words">Snelheid</span><span aria-hidden="true" class="absolute left-full top-0 ml-1 font-bold leading-none text-red-600 dark:text-red-400">↑</span></span><span class="block font-semibold tabular-nums text-foreground">328</span></button>',
    );
    expect(markup).toContain(
      '<span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-red-500"></span><span class="block min-w-0 max-w-full break-words">HP</span></span><span class="block font-semibold tabular-nums">302</span></button>',
    );
    expect(markup).toContain(
      '<span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-blue-500"></span><span class="block min-w-0 max-w-full break-words">Speciale aanval</span><span aria-hidden="true" class="absolute left-full top-0 ml-1 font-bold leading-none text-blue-700 dark:text-blue-400">↓</span></span><span class="block font-semibold tabular-nums text-foreground">140</span></button>',
    );
    const calculatedStatLabels = [
      ...markup.matchAll(
        /data-stat="([^"]+)"[^>]*><span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-[^"]+"><\/span><span class="block min-w-0 max-w-full break-words">([^<]+)<\/span>(?:<span aria-hidden="true" class="absolute left-full top-0 ml-1 font-bold leading-none [^"]+">[↑↓]<\/span>)?<\/span><span class="block font-semibold tabular-nums(?: text-foreground)?">(\d+)<\/span><\/button>/g,
      ),
    ].map(([, stat, label, value]) => ({ stat, label, value }));
    const expectedEvStatOrder = [
      { stat: "hp", label: "HP" },
      { stat: "attack", label: "Aanval" },
      { stat: "defense", label: "Verdediging" },
      { stat: "speed", label: "Snelheid" },
      { stat: "special-defense", label: "Speciale verdediging" },
      { stat: "special-attack", label: "Speciale aanval" },
    ];
    expect(calculatedStatLabels.slice(0, 6).map(({ stat, label }) => ({ stat, label }))).toEqual(expectedEvStatOrder);
    expect(calculatedStatLabels.slice(6, 12).map(({ stat, label }) => ({ stat, label }))).toEqual(expectedEvStatOrder);
    expect(calculatedStatLabels.map(({ value }) => value)).toEqual([
      "302", "359", "196", "328", "196", "140",
      "364", "296", "284", "236", "197", "140",
    ]);
    expect(calculatedStatLabels).toHaveLength(12);
    expect(markup).not.toContain("grid w-full grid-cols-2 gap-x-3 gap-y-1.5");
    expect(markup).toContain("Verdedigend voorbeeld");
    expect(markup).toMatch(/<option value="impish" selected="">Impish/);
    expect(markup).toContain("Impish (↑ Verdediging, ↓ Speciale aanval)");
    expect(markup).toContain(
      '<span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-yellow-500"></span><span class="block min-w-0 max-w-full break-words">Verdediging</span><span aria-hidden="true" class="absolute left-full top-0 ml-1 font-bold leading-none text-red-600 dark:text-red-400">↑</span></span><span class="block font-semibold tabular-nums text-foreground">284</span></button>',
    );
    expect(markup).toContain(
      '<span class="relative mx-auto block w-fit max-w-full"><span aria-hidden="true" class="absolute -left-3 top-1 size-2 rounded-full bg-green-500"></span><span class="block min-w-0 max-w-full break-words">Speciale verdediging</span></span><span class="block font-semibold tabular-nums">197</span></button>',
    );
    expect(markup).toContain("Over deze voorbeelden");
    expect(markup).not.toContain("Gebalanceerd alternatief");
    expect(markup).not.toContain("128 Verdediging");
    expect(markup).not.toContain("128 Speciale verdediging");
    expect(markup).toContain("egg moves zijn niet meegenomen");
  });

  it("sorts each nature group by its translated name for the active locale", () => {
    const languages: Language[] = ["nl", "en", "de", "fr", "ja", "es", "it", "ko"];
    const builds = [
      {
        kind: "offensive" as const,
        statOrder: ["attack", "special-attack", "speed", ""],
      },
      {
        kind: "defensive" as const,
        statOrder: ["defense", "special-defense", "speed", ""],
      },
    ];

    for (const language of languages) {
      const t = (key: MessageKey) => translate(language, key);
      const collator = new Intl.Collator(language, { sensitivity: "base" });

      for (const build of builds) {
        const groups = trainingNatureGroups(build.kind, language, t);
        expect(groups.map(({ stat }) => stat)).toEqual(build.statOrder);
        for (const group of groups) {
          const names = group.natures.map((nature) => t(`nature.${nature}`));
          expect(names).toEqual(
            [...names].sort((first, second) => collator.compare(first, second)),
          );
        }
      }
    }
  });

  it("cycles the shared training chart value mode through stats, EVs and IVs", () => {
    expect(toggleTrainingValueMode("stats")).toBe("evs");
    expect(toggleTrainingValueMode("evs")).toBe("ivs");
    expect(toggleTrainingValueMode("ivs")).toBe("stats");
  });

  it("shows game-specific suggestions and does not show stale moves while loading", () => {
    const detail = {
      stats: [
        { name: "hp", value: 80 },
        { name: "attack", value: 130 },
        { name: "defense", value: 80 },
        { name: "special-attack", value: 60 },
        { name: "special-defense", value: 80 },
        { name: "speed", value: 100 },
      ],
      types: ["fire"],
      evolution: {},
      name: "charizard",
      id: 6,
      pokemonId: 6,
      abilities: [],
      matchups: [],
    } as unknown as PokemonDetail;
    const move: MoveInfo = {
      name: "flamethrower",
      names: { en: "Flamethrower" },
      type: "fire",
      damageClass: "special",
      power: 90,
      accuracy: 100,
      pp: 15,
      descriptions: {},
      effects: {},
      effectChance: null,
      priority: 0,
      target: "selected-pokemon",
    };
    const secondMove: MoveInfo = {
      ...move,
      name: "brick-break",
      names: { en: "Brick Break" },
      type: "fighting",
      damageClass: "physical",
      power: 75,
    };
    const moves: PokemonMoves = {
      games: ["sword-shield"],
      game: "sword-shield",
      levelUp: [
        { move: move.name, level: 1 },
        { move: secondMove.name, level: 1 },
      ],
      tutor: [],
      machine: [],
      egg: [],
      moves: { [move.name]: move, [secondMove.name]: secondMove },
    };

    const currentMarkup = render(
      detail,
      "sword-shield",
      { data: moves, loading: false, failed: false, retry: () => {} },
    );
    expect(currentMarkup).toContain("Movesuggesties");
    expect(currentMarkup).toContain("Flamethrower");
    expect(currentMarkup).toContain(
      "rounded-full border border-border/50 bg-surface-muted px-2.5 py-1 text-xs font-medium",
    );
    expect(currentMarkup).toContain(
      "%2Fsprites%2Ftypes%2Fgeneration-viii%2Fsword-shield%2Fsmall%2F10.png",
    );
    expect(currentMarkup).toContain(
      "%2Fsprites%2Ftypes%2Fgeneration-viii%2Fsword-shield%2Fsmall%2F2.png",
    );
    expect(currentMarkup).toContain('<span class="sr-only">Vuur</span>');
    expect(currentMarkup).toContain('<span class="sr-only">Vechter</span>');
    expect(currentMarkup).toContain("Brick Break");

    const staleMarkup = render(
      detail,
      "scarlet-violet",
      { data: moves, loading: true, failed: false, retry: () => {} },
    );
    expect(staleMarkup).toContain("Moves voor advies laden…");
    expect(staleMarkup).not.toContain("Flamethrower");

    const failedMarkup = render(
      detail,
      "scarlet-violet",
      { data: moves, loading: false, failed: true, retry: () => {} },
    );
    expect(failedMarkup).toContain("Moves voor dit spel konden niet worden geladen.");
    expect(failedMarkup).not.toContain("Flamethrower");
  });

  it("keeps the offensive example when defensive stats are missing", () => {
    const detail = {
      stats: [
        { name: "hp", value: 80 },
        { name: "attack", value: 130 },
        { name: "special-attack", value: 60 },
        { name: "special-defense", value: 80 },
        { name: "speed", value: 100 },
      ],
      evolution: {},
      name: "charizard",
      id: 6,
      pokemonId: 6,
      abilities: [],
      matchups: [],
    } as unknown as PokemonDetail;

    const markup = render(detail, "sword-shield");

    expect(markup).toContain("Aanvallend voorbeeld");
    expect(markup).toMatch(/<option value="jolly" selected="">Jolly/);
    expect(markup).toContain("Verdedigend voorbeeld");
    expect(markup).toContain("Geen toepasbare nature- of EV-richtlijn beschikbaar.");
  });

  it("explains when traditional EV advice is unavailable for the selected game", () => {
    const detail = {
      stats: [
        { name: "hp", value: 80 },
        { name: "attack", value: 100 },
        { name: "special-attack", value: 70 },
        { name: "speed", value: 50 },
      ],
      evolution: {},
      name: "pikachu",
      id: 25,
      pokemonId: 25,
      abilities: [],
      matchups: [],
    } as unknown as PokemonDetail;

    expect(render(detail, "legends-arceus")).toContain(
      "Geen toepasbare nature- of EV-richtlijn beschikbaar.",
    );
  });

  it("shows game descriptions by default and offers the general-effect mode", () => {
    const detail = {
      stats: [],
      evolution: {},
      name: "charizard",
      id: 6,
      pokemonId: 6,
      abilities: [
        {
          slot: 1,
          name: "blaze",
          hidden: false,
          names: { en: "Blaze" },
          descriptions: { en: "General effect." },
          effectDescriptions: { en: "Detailed effect explanation." },
          gameDescriptions: {
            "x-y": { en: "X/Y flavor text." },
            "sword-shield": { en: "Sword/Shield flavor text." },
          },
        },
      ],
      matchups: [],
    } as unknown as PokemonDetail;

    const xYMarkup = render(detail, "x-y");
    const swordShieldMarkup = render(detail, "sword-shield");

    expect(xYMarkup).toContain("X/Y flavor text.");
    expect(xYMarkup).not.toContain("Detailed effect explanation.");
    expect(xYMarkup).not.toContain("Sword/Shield flavor text.");
    expect(xYMarkup).toContain('aria-pressed="false"');
    expect(xYMarkup).toContain("Spelbeschrijving");
    expect(swordShieldMarkup).toContain("Sword/Shield flavor text.");
    expect(swordShieldMarkup).not.toContain("Detailed effect explanation.");
    expect(swordShieldMarkup).not.toContain("X/Y flavor text.");
  });

  it("switches between game and general descriptions with a fallback to the available text", () => {
    const ability = {
      slot: 1,
      name: "blaze",
      hidden: false,
      names: { en: "Blaze" },
      descriptions: {},
      effectDescriptions: { en: "General effect." },
      gameDescriptions: { "x-y": { en: "X/Y flavor text." } },
    } as PokemonDetail["abilities"][number];

    let showGeneralEffect = false;
    expect(
      abilityDescriptionForMode(ability, "x-y", "en", showGeneralEffect),
    ).toBe("X/Y flavor text.");

    showGeneralEffect = toggleAbilityDescriptionMode(showGeneralEffect);
    expect(
      abilityDescriptionForMode(ability, "x-y", "en", showGeneralEffect),
    ).toBe("General effect.");

    showGeneralEffect = toggleAbilityDescriptionMode(showGeneralEffect);
    expect(
      abilityDescriptionForMode(ability, "x-y", "en", showGeneralEffect),
    ).toBe("X/Y flavor text.");
    expect(
      abilityDescriptionForMode(ability, "unknown-game", "en", true),
    ).toBe("General effect.");
  });

  it("resets the ability description mode whenever the selected game changes", () => {
    const gameMode = abilityDescriptionModeReducer(
      { game: "x-y", showGeneralEffect: false },
      { type: "toggle", game: "x-y" },
    );

    expect(gameMode.showGeneralEffect).toBe(true);
    expect(
      abilityDescriptionModeReducer(gameMode, {
        type: "toggle",
        game: "x-y",
      }),
    ).toEqual({ game: "x-y", showGeneralEffect: false });

    const changedGameMode = abilityDescriptionModeReducer(gameMode, {
      type: "toggle",
      game: "sword-shield",
    });
    expect(changedGameMode).toEqual({
      game: "sword-shield",
      showGeneralEffect: false,
    });

    expect(
      abilityDescriptionModeReducer(changedGameMode, {
        type: "reset",
        game: null,
      }),
    ).toEqual({ game: null, showGeneralEffect: false });
    expect(
      abilityDescriptionModeReducer(changedGameMode, {
        type: "reset",
        game: "x-y",
      }),
    ).toEqual({ game: "x-y", showGeneralEffect: false });
  });

  it("falls back to the game description when no general effect exists", () => {
    const ability = {
      slot: 1,
      name: "blaze",
      hidden: false,
      names: { en: "Blaze" },
      descriptions: {},
      effectDescriptions: {},
      gameDescriptions: { "x-y": { en: "X/Y flavor text." } },
    } as PokemonDetail["abilities"][number];

    expect(abilityDescriptionForMode(ability, "x-y", "en", true)).toBe(
      "X/Y flavor text.",
    );
  });

  it("uses the English full effect fallback when no other description exists", () => {
    const detail = {
      stats: [],
      evolution: {},
      name: "bulbasaur",
      id: 1,
      pokemonId: 1,
      abilities: [
        {
          slot: 1,
          name: "overgrow",
          hidden: false,
          names: { en: "Overgrow" },
          descriptions: {},
          effectDescriptions: { en: "Boosts Grass-type moves at low HP." },
          gameDescriptions: {},
        },
      ],
      matchups: [],
    } as unknown as PokemonDetail;

    const markup = render(detail, null);

    expect(markup).toContain("Boosts Grass-type moves at low HP.");
    expect(markup).not.toContain("No description available.");
    expect(markup).toContain("aria-pressed=\"false\"");
  });

  it("does not repeat a full effect identical to the existing description", () => {
    const detail = {
      stats: [],
      evolution: {},
      name: "bulbasaur",
      id: 1,
      pokemonId: 1,
      abilities: [
        {
          slot: 1,
          name: "overgrow",
          hidden: false,
          names: { en: "Overgrow" },
          descriptions: { en: "The same effect." },
          effectDescriptions: { en: "The same effect." },
          gameDescriptions: {},
        },
      ],
      matchups: [],
    } as unknown as PokemonDetail;

    const markup = render(detail, null);

    expect(markup.match(/The same effect\./g)).toHaveLength(1);
    expect(markup).not.toContain("Algemeen effect:");
  });

  it("shows the no-description fallback when both ability texts are missing", () => {
    const detail = {
      stats: [],
      evolution: {},
      name: "bulbasaur",
      id: 1,
      pokemonId: 1,
      abilities: [
        {
          slot: 1,
          name: "overgrow",
          hidden: false,
          names: { en: "Overgrow" },
          descriptions: {},
          effectDescriptions: {},
          gameDescriptions: {},
        },
      ],
      matchups: [],
    } as unknown as PokemonDetail;

    expect(render(detail, null)).toContain("Geen beschrijving beschikbaar.");
    // No ability toggle (the matchups section has its own).
    expect(render(detail, null)).not.toContain("Spelbeschrijving");
    expect(render(detail, null)).not.toContain("Algemeen effect");
  });

  it("offers a toggle between the Pokémon's own types and its learnable moves", () => {
    const detail = {
      stats: [{ name: "hp", value: 45 }],
      evolution: {},
      name: "bulbasaur",
      id: 1,
      pokemonId: 1,
      abilities: [],
      matchups: [],
    } as unknown as PokemonDetail;
    const markup = render(detail, null);

    expect(markup).toMatch(
      /<button[^>]*aria-pressed="true"[^>]*>Eigen types<\/button>/,
    );
    expect(markup).toMatch(
      /<button[^>]*aria-pressed="false"[^>]*>Aan te leren moves<\/button>/,
    );
  });
});