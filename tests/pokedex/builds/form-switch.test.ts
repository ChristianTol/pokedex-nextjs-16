import { describe, expect, it } from "vitest";
import {
  battleItemsForForms,
  formForPickedItem,
} from "@/lib/pokedex/builds/battle-items";

const gengar = [
  { id: 94, name: "gengar", isDefault: true },
  { id: 10038, name: "gengar-mega", isDefault: false },
];
const arceus = [
  { id: 493, name: "arceus", isDefault: true },
  { id: 10001, name: "arceus-water", isDefault: false },
  { id: 10002, name: "arceus-fire", isDefault: false },
];
const groudon = [
  { id: 383, name: "groudon", isDefault: true },
  { id: 10078, name: "groudon-primal", isDefault: false },
];

describe("switching form with the held item", () => {
  it("turns Gengar into Mega Gengar with its stone and back with another item", () => {
    expect(formForPickedItem(gengar, "gengar", "x-y", "gengarite")?.name).toBe(
      "gengar-mega",
    );
    expect(formForPickedItem(gengar, "gengar-mega", "x-y", "leftovers")?.name).toBe(
      "gengar",
    );
    expect(formForPickedItem(gengar, "gengar-mega", "x-y", "gengarite")).toBeNull();
    expect(formForPickedItem(gengar, "gengar", "x-y", "leftovers")).toBeNull();
  });

  it("follows every Plate and returns to normal Arceus without one", () => {
    expect(formForPickedItem(arceus, "arceus", "diamond-pearl", "flame-plate")?.name).toBe("arceus-fire");
    expect(formForPickedItem(arceus, "arceus-fire", "diamond-pearl", "splash-plate")?.name).toBe("arceus-water");
    expect(formForPickedItem(arceus, "arceus-water", "diamond-pearl", null)?.name).toBe("arceus");
  });

  it("uses the Red Orb for Primal Groudon only", () => {
    expect(formForPickedItem(groudon, "groudon", "omega-ruby-alpha-sapphire", "red-orb")?.name).toBe("groudon-primal");
  });

  it("does not switch where the game has no such item", () => {
    expect(formForPickedItem(gengar, "gengar", "sword-shield", "gengarite")).toBeNull();
  });

  it("lists the items of the other forms too", () => {
    expect(battleItemsForForms("x-y", "gengar", gengar)).toContain("gengarite");
  });
});
