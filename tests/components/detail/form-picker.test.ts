import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PokemonForm, PokemonFormSprites } from "@/lib/pokeapi/detail";
import { FormPicker } from "@/components/detail/FormPicker";

const languageState = vi.hoisted(() => ({ language: "nl" }));

vi.mock("@/hooks/useLanguage", () => ({
  useLanguage: () => ({
    language: languageState.language,
    t: (key: string) =>
        ({
          "detail.forms": "Vormen",
          "detail.formDefault": "Standaard",
          "detail.shiny": "Shiny",
          "type.normal": "Normaal",
          "type.fire": "Vuur",
        })[key] ?? key,
    tOptional: (key: string) =>
        ({
          "type.normal": "Normaal",
          "type.fire": "Vuur",
          "type.ice": "IJs",
          "type.shadow": "Schaduw",
        })[key],
  }),
}));

const forms: PokemonForm[] = [
  { id: 6, name: "charizard", isDefault: true },
  { id: 10034, name: "charizard-mega-x", isDefault: false },
  { id: 10045, name: "charizard-gmax", isDefault: false },
];

const sprites: PokemonFormSprites[] = [
  {
    id: 6,
    gameSprites: { "red-blue": { front: "/charizard.png", shiny: null } },
    defaultSprite: "/charizard-default.png",
    shinyDefaultSprite: null,
    artwork: "/charizard-art.png",
    shinyArtwork: null,
  },
  {
    id: 10034,
    gameSprites: { "red-blue": { front: "/mega-x.png", shiny: null } },
    defaultSprite: "/mega-x-default.png",
    shinyDefaultSprite: null,
    artwork: "/mega-x-art.png",
    shinyArtwork: null,
  },
  {
    id: 10045,
    gameSprites: {
      "sword-shield": { front: "/gmax-animated.webp", shiny: null },
    },
    defaultSprite: "/gmax-static.png",
    shinyDefaultSprite: null,
    artwork: "/gmax-art.png",
    shinyArtwork: null,
  },
];

function renderPicker(
    overrides: Partial<React.ComponentProps<typeof FormPicker>> = {},
) {
  return renderToStaticMarkup(
      createElement(FormPicker, {
        speciesName: "charizard",
        forms,
        sprites,
        formDataLoading: false,
        game: "red-blue",
        showSprite: true,
        currentFormId: 6,
        onSelect: () => {},
        shiny: null,
        onToggleShiny: () => {},
        ...overrides,
      }),
  );
}

describe("FormPicker", () => {
  it("renders each form as a sprite tile with its label below", () => {
    const markup = renderPicker();

    expect(markup).toContain('src="/charizard.png"');
    expect(markup).toContain('src="/mega-x.png"');
    expect(markup).toContain('src="/gmax-animated.webp"');
    expect(markup).toContain("max-h-full max-w-full h-auto w-auto object-contain");
    expect(markup.indexOf('src="/mega-x.png"')).toBeLessThan(
        markup.indexOf(">Mega X</span>"),
    );
  });

  it("shows artwork for each form when artwork mode is selected", () => {
    const markup = renderPicker({ showSprite: false });

    expect(markup).toContain('src="/charizard-art.png"');
    expect(markup).toContain('src="/mega-x-art.png"');
    expect(markup).toContain('src="/gmax-art.png"');
    expect(markup).not.toContain('src="/charizard.png"');
    expect(markup).not.toContain('src="/gmax-animated.webp"');
    expect(markup).not.toContain("image-rendering:pixelated");
  });

  it("uses the Dutch form suffix fallback for labels without Dutch API names", () => {
    const markup = renderPicker({
      speciesName: "vulpix",
      forms: [{ id: 10001, name: "vulpix-alola", isDefault: false }],
      sprites: [
        {
          id: 10001,
          names: { en: "Alolan" },
          gameSprites: {},
          defaultSprite: null,
          shinyDefaultSprite: null,
          artwork: null,
          shinyArtwork: null,
        },
      ],
      currentFormId: 10001,
    });

    expect(markup).toContain(">Alolaans</span>");
  });

  it("uses translated type names for Arceus form labels, including Normal", () => {
    const markup = renderPicker({
      speciesName: "arceus",
      forms: [
        { id: 493, name: "arceus-normal", isDefault: true },
        { id: 10046, name: "arceus-fire", isDefault: false },
      ],
      sprites: [],
    });

    expect(markup).toContain('aria-label="Normaal"');
    expect(markup).toContain('aria-label="Vuur"');
    expect(markup).not.toContain('aria-label="Standaard"');
  });

  it("uses translated type names for Silvally's type forms", () => {
    const markup = renderPicker({
      speciesName: "silvally",
      forms: [
        { id: 773, name: "silvally-normal", isDefault: true },
        { id: 10240, name: "silvally-fire", isDefault: false },
      ],
      sprites: [],
    });

    expect(markup).toContain('aria-label="Normaal"');
    expect(markup).toContain('aria-label="Vuur"');
    expect(markup).not.toContain('aria-label="Standaard"');
  });

  it("keeps Calyrex Rider names instead of treating them as type forms", () => {
    const markup = renderPicker({
      speciesName: "calyrex",
      forms: [
        { id: 898, name: "calyrex", isDefault: true },
        { id: 10193, name: "calyrex-ice", isDefault: false },
        { id: 10194, name: "calyrex-shadow", isDefault: false },
      ],
      sprites: [],
    });

    expect(markup).toContain('aria-label="IJs Ruiter"');
    expect(markup).toContain('aria-label="Schaduw Ruiter"');
    expect(markup).not.toContain('aria-label="IJs"');
    expect(markup).not.toContain('aria-label="Schaduw"');
  });

  it("uses Calyrex's official localized Rider names when available", () => {
    languageState.language = "en";
    const markup = renderPicker({
      speciesName: "calyrex",
      forms: [{ id: 10193, name: "calyrex-ice", isDefault: false }],
      sprites: [
        {
          id: 10193,
          names: { en: "Ice Rider" },
          gameSprites: {},
          defaultSprite: null,
          shinyDefaultSprite: null,
          artwork: null,
          shinyArtwork: null,
        },
      ],
    });
    languageState.language = "nl";

    expect(markup).toContain('aria-label="Ice Rider"');
    expect(markup).not.toContain('aria-label="IJs"');
  });

  it("prefixes each official Unown form name with Unown", () => {
    const markup = renderPicker({
      speciesName: "unown",
      forms: [
        { id: 201, name: "unown-a", isDefault: true },
        { id: 10001, name: "unown-b", isDefault: false },
        { id: 10026, name: "unown-exclamation", isDefault: false },
        { id: 10027, name: "unown-question", isDefault: false },
      ],
      sprites: [
        {
          id: 201,
          names: { en: "A" },
          gameSprites: {},
          defaultSprite: null,
          shinyDefaultSprite: null,
          artwork: null,
          shinyArtwork: null,
        },
        {
          id: 10001,
          names: { en: "B" },
          gameSprites: {},
          defaultSprite: null,
          shinyDefaultSprite: null,
          artwork: null,
          shinyArtwork: null,
        },
        {
          id: 10026,
          names: { en: "!" },
          gameSprites: {},
          defaultSprite: null,
          shinyDefaultSprite: null,
          artwork: null,
          shinyArtwork: null,
        },
        {
          id: 10027,
          names: { en: "?" },
          gameSprites: {},
          defaultSprite: null,
          shinyDefaultSprite: null,
          artwork: null,
          shinyArtwork: null,
        },
      ],
    });

    expect(markup).toContain('aria-label="Unown A"');
    expect(markup).toContain('aria-label="Unown B"');
    expect(markup).toContain('aria-label="Unown !"');
    expect(markup).toContain('aria-label="Unown ?"');
    expect(markup).not.toContain('aria-label="Standaard"');
  });

  it("uses each Unown form's HOME artwork in artwork mode", () => {
    const markup = renderPicker({
      speciesName: "unown",
      forms: [
        { id: 201, name: "unown-a", isDefault: true },
        { id: 10001, name: "unown-b", isDefault: false },
      ],
      sprites: [
        {
          id: 201,
          names: { en: "A" },
          gameSprites: {},
          defaultSprite: "/sprites/unown-a.png",
          shinyDefaultSprite: "/sprites/shiny/unown-a.png",
          artwork: "/home/unown-a.png",
          shinyArtwork: "/home/shiny/unown-a.png",
        },
        {
          id: 10001,
          names: { en: "B" },
          gameSprites: {},
          defaultSprite: "/sprites/unown-b.png",
          shinyDefaultSprite: "/sprites/shiny/unown-b.png",
          artwork: "/home/unown-b.png",
          shinyArtwork: "/home/shiny/unown-b.png",
        },
      ],
      showSprite: false,
    });

    expect(markup).toContain('src="/home/unown-a.png"');
    expect(markup).toContain('src="/home/unown-b.png"');
    expect(markup).not.toContain("/artwork/unown-");
  });

  it("keeps the default label for non-Unown Pokémon", () => {
    const markup = renderPicker({ forms: [forms[0]] });

    expect(markup).toContain('aria-label="Standaard"');
  });

  it("shows name skeletons while keeping the forms picker available", () => {
    const markup = renderPicker({ formDataLoading: true, sprites: [] });

    expect(markup).toContain(">Standaard</span>");
    expect(markup).toContain(
        'aria-hidden="true" class="skeleton mx-auto block h-4 w-16 rounded-md"',
    );
    expect(markup).not.toContain(">Mega X</span>");
    expect(markup).not.toContain(">Gigantamax</span>");
    expect(markup).toContain('aria-label="Mega X"');
    expect(markup.match(/aria-pressed=/g)).toHaveLength(forms.length);
    expect(markup).not.toContain("skeleton size-20 rounded-lg");
  });

  it("shows the translated form label after loading", () => {
    languageState.language = "en";
    const markup = renderPicker({
      formDataLoading: false,
      sprites: [
        { ...sprites[1], names: { en: "Mega Venusaur" } },
      ],
    });
    languageState.language = "nl";

    expect(markup).toContain(">Mega Venusaur X</span>");
    expect(markup).not.toContain("skeleton mx-auto block h-4");
  });

  it("shows the fallback form label when name loading fails", () => {
    const markup = renderPicker({ formDataLoading: false, sprites: [] });

    expect(markup).toContain(">Mega X</span>");
    expect(markup).not.toContain("skeleton mx-auto block h-4");
  });

  it("keeps the selected form aligned with the selected game's sprite", () => {
    const markup = renderPicker({
      game: "sword-shield",
      currentFormId: 10045,
    });

    expect(markup).toContain('src="/gmax-animated.webp"');
    expect(markup).not.toContain('src="/gmax-static.png"');
  });

  it("uses each form's available game sprite when no game is selected", () => {
    const markup = renderPicker({ game: null });

    expect(markup).toContain('src="/charizard.png"');
    expect(markup).toContain('src="/mega-x.png"');
  });

  it("keeps three forms wrapping on mobile", () => {
    const markup = renderPicker();

    expect(markup).not.toContain("<ul tabindex=");
    expect(markup).toContain(
        'class="flex min-w-0 gap-2 focus-visible:outline-2 focus-visible:outline-selected max-w-full flex-wrap sm:max-w-[21.5rem] lg:max-w-full sm:flex-nowrap sm:overflow-x-auto sm:pb-1"',
    );
    expect(markup).toContain('class="flex w-[calc((100%-1.5rem)/4)] sm:w-20 lg:w-[4.4rem] sm:shrink-0"');
  });

  it("makes four forms a horizontally scrollable mobile row", () => {
    const markup = renderPicker({
      forms: [...forms, { id: 10046, name: "charizard-mega-y", isDefault: false }],
    });

    expect(markup).toContain(
        'tabindex="0" class="flex min-w-0 gap-2 focus-visible:outline-2 focus-visible:outline-selected max-w-full flex-nowrap overflow-x-auto pb-1 sm:max-w-[21.5rem] lg:max-w-full sm:flex-nowrap sm:overflow-x-auto sm:pb-1"',
    );
    expect(markup).toContain('class="flex w-[calc((100%-1.5rem)/4)] sm:w-20 lg:w-[4.4rem] shrink-0"');
    expect((markup.match(/aria-pressed=/g) ?? [])).toHaveLength(4);
  });

  it("keeps more than four forms in a horizontally scrollable desktop row", () => {
    const markup = renderPicker({
      forms: [
        ...forms,
        { id: 10046, name: "charizard-mega-y", isDefault: false },
        { id: 10047, name: "charizard-gigantamax", isDefault: false },
      ],
    });

    expect(markup).toContain(
        'tabindex="0" class="flex min-w-0 gap-2 focus-visible:outline-2 focus-visible:outline-selected max-w-full flex-nowrap overflow-x-auto pb-1 sm:max-w-[21.5rem] lg:max-w-full sm:flex-nowrap sm:overflow-x-auto sm:pb-1"',
    );
    expect(markup).toContain('class="flex w-[calc((100%-1.5rem)/4)] sm:w-20 lg:w-[4.4rem] shrink-0"');
    expect((markup.match(/aria-pressed=/g) ?? [])).toHaveLength(5);
  });

  it("marks the active tile and uses the selected border token", () => {
    const markup = renderPicker();

    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain(
        'class="relative flex aspect-square w-full sm:size-20 lg:size-[4.4rem] items-center justify-center overflow-hidden rounded-xl border-2 p-2 transition-colors group-focus-visible:border-dotted border-selected bg-surface-muted"',
    );
  });

  it("keeps keyboard focus visible on the existing sprite border without underlining the name", () => {
    const markup = renderPicker();
    const formButton = [...markup.matchAll(/<button\b[\s\S]*?<\/button>/g)].find(
        ([button]) => button.includes('aria-label="Standaard"'),
    )?.[0];

    expect(formButton).toContain("focus-visible:outline-none");
    expect(formButton).not.toContain("focus-visible:outline-2");
    expect(formButton).toContain("group-focus-visible:border-dotted");
    expect(formButton).not.toContain("group-focus-visible:underline");
  });

  it("places the shiny control at the right of the title at every screen size", () => {
    const markup = renderPicker({ shiny: true });

    const headingIndex = markup.indexOf("<h3");
    const shinyIndex = markup.indexOf('aria-pressed="true"');
    const formsIndex = markup.indexOf("<ul");

    expect(markup).toContain(
        'class="flex flex-wrap items-center justify-between gap-2"',
    );
    expect(headingIndex).toBeLessThan(shinyIndex);
    expect(shinyIndex).toBeLessThan(formsIndex);
  });

  it("shows the default form tile for a single-form Pokémon", () => {
    const markup = renderPicker({ forms: [forms[0]], shiny: false });

    expect(markup).toContain('src="/charizard.png"');
    expect(markup).toContain(">Standaard</span>");
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain("border-selected");
    expect((markup.match(/<li/g) ?? [])).toHaveLength(1);
  });

  it("omits the shiny control when the form has no shiny artwork", () => {
    const markup = renderPicker({ shiny: null });

    expect(markup).not.toContain("detail.shiny");
  });
});