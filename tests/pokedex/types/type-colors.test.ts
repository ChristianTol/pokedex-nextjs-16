import { describe, expect, it } from "vitest";
import {
  hudStyle,
  luminance,
  typeBackground,
  typeColor,
} from "@/lib/pokedex/types/type-colors";

describe("typeBackground", () => {
  it("has no background without types", () => {
    expect(typeBackground([])).toBeUndefined();
  });

  it("is one flat tint for a single type", () => {
    const background = typeBackground(["fire"]);
    expect(background).toContain(typeColor("fire"));
    expect(background).toContain("color-mix");
    expect(background).not.toContain("gradient");
  });

  it("is a gradient from the first to the second type", () => {
    const background = typeBackground(["fire", "flying"]) ?? "";
    expect(background).toContain("linear-gradient");
    expect(background.indexOf(typeColor("fire"))).toBeLessThan(
      background.indexOf(typeColor("flying")),
    );
  });

  it("tints with the surface, so the text on it stays readable", () => {
    expect(typeBackground(["water"])).toContain("var(--surface)");
    expect(typeBackground(["water"])).toContain("var(--type-tint)");
  });
});

describe("hudStyle", () => {
  it("keeps the default colours without types", () => {
    expect(hudStyle([])).toBeUndefined();
  });

  it("uses the same colour twice for a single type", () => {
    const style = hudStyle(["fire"])!;
    expect(style["--hud"]).toBeDefined();
    expect(style["--hud-2"]).toBe(style["--hud"]);
  });

  it("uses the second type for the second colour", () => {
    const style = hudStyle(["water", "ice"])!;
    expect(style["--hud-2"]).not.toBe(style["--hud"]);
  });

  it("makes every type bright enough for dark text on the light shade", () => {
    for (const type of [
      "normal", "fire", "water", "electric", "grass", "ice", "fighting",
      "poison", "ground", "flying", "psychic", "bug", "rock", "ghost",
      "dragon", "dark", "steel", "fairy",
    ]) {
      const light = hudStyle([type])!["--hud-light"];
      const channels = light.match(/\d+/g)!.map(Number) as [number, number, number];
      // Dark text (#020a12) on it needs a contrast of at least 4.5:1.
      expect((luminance(channels) + 0.05) / 0.053).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("hudStyle on the light theme", () => {
  it("has a darker set for every type, readable with white text on it", () => {
    for (const type of [
      "normal", "fire", "water", "electric", "grass", "ice", "fighting",
      "poison", "ground", "flying", "psychic", "bug", "rock", "ghost",
      "dragon", "dark", "steel", "fairy",
    ]) {
      const style = hudStyle([type])!;
      for (const name of ["--selected-lt", "--hud-light-lt"]) {
        const channels = style[name].match(/\d+/g)!.map(Number) as [number, number, number];
        // White text (or the colour as text on a light screen) needs 4.5:1.
        expect(1.05 / (luminance(channels) + 0.05)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
