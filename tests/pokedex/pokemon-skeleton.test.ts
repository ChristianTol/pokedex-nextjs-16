import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DetailTab } from "@/components/pokedex/DetailTabs";
import {
  DetailsSkeleton,
  IntroSkeleton,
} from "@/components/pokedex/PokemonSkeleton";

const details = (tab: DetailTab) =>
  renderToStaticMarkup(createElement(DetailsSkeleton, { tab }));

const titles = (markup: string) =>
  [
    ...markup.matchAll(
      /<h3 class="text-sm font-semibold text-muted[^"]*">([^<]+)<\/h3>/g,
    ),
  ].map(([, title]) => title);

describe("IntroSkeleton", () => {
  it("only holds the forms of a phone", () => {
    const markup = renderToStaticMarkup(createElement(IntroSkeleton));

    expect(markup).toContain('class="sm:hidden rounded-2xl');
    expect(markup).toContain("<ul");
    expect(titles(markup)).toEqual(["Vormen"]);
  });
});

describe("DetailsSkeleton", () => {
  it("shows the stats, evolution and abilities on the info tab", () => {
    expect(titles(details("info"))).toEqual([
      "Statistieken",
      "Evolutielijn",
      "Abilities",
    ]);
  });

  it("does not stretch the stats placeholder out of line with the abilities", () => {
    const sections = [
      ...details("info").matchAll(/<section class="([^"]+)"/g),
    ];

    expect(sections[0]?.[1]).not.toContain("lg:self-center");
    expect(sections[1]?.[1]).not.toContain("lg:self-center");
  });

  it("shows only the section of the open tab", () => {
    expect(titles(details("matchups"))).toEqual(["Sterktes en zwaktes"]);
    expect(titles(details("moves"))).toEqual(["Moves"]);
  });

  it("includes a training-advice placeholder", () => {
    const markup = details("training");

    expect(titles(markup)).toEqual(["Nature- en EV-richtlijn"]);
    expect(markup.match(/skeleton rounded-md h-44 w-full/g)).toHaveLength(2);
    expect(markup).toContain('class="skeleton rounded-md h-4 w-3/4"');
    expect(markup).toContain('class="skeleton rounded-md h-4 w-36"');
  });
});
