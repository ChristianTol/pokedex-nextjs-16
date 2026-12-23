import formNamesJson from "@/data/pkhex/form-names.json";

/**
 * The forms a file can be made of: PokéAPI's name of the Pokémon → [species, the number the game gives the
 * form]. These are the regional forms and the Galarian forms of the legendary birds, where PKHeX has
 * a personal entry of its own for each form; every other name is the normal form or one we cannot make.
 */
const FORM_NAMES = formNamesJson as unknown as Record<string, [number, number]>;

/** The form number of a PokéAPI Pokémon name of this species; null when the name is no form we know. */
export function formNumberOf(name: string, species: number): number | null {
  const entry = FORM_NAMES[name];
  return entry && entry[0] === species ? entry[1] : null;
}

/** The form number a Pokémon name stands for in the evolution data: the normal form when it is none we know. */
export function formNumberOrNormal(name: string, species: number): number {
  return formNumberOf(name, species) ?? 0;
}

/** PokéAPI's name of a form, e.g. "meowth-galar"; null when the form is not one we know. */
export function formNameOf(species: number, form: number): string | null {
  for (const [name, [id, number]] of Object.entries(FORM_NAMES)) {
    if (id === species && number === form) return name;
  }
  return null;
}
