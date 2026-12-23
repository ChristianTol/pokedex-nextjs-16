import type { ExportDetail } from "@/lib/pokeapi/detail/export";
import {
  buildPokemonFile,
  type BuildResult,
  type Environment,
  type MoveRequest,
} from "./build";
import { abilityIdOf, canHatchAsEgg, giftsOf, moveIdOf, speciesData, staticsOf } from "./data";
import { pkhexGameOf } from "./games";
import { evolutionRequirement, pathTo } from "./evolution";
import { formNumberOf } from "./forms";
import { buildGiftFile } from "./gift";
import { buildStaticFile } from "./static";
import { buildZaFile } from "./za";
import { FILE_STATS } from "./stats";

/** What the page sends to get the file of a build. */
export type ExportBody = {
  speciesId: number;
  /** Id of the form the build is of. */
  formId: number;
  /** PokéAPI version group of the game. */
  game: string;
  level: number;
  nature: string;
  evs: Record<string, number>;
  ivs: Record<string, number>;
  /** PokéAPI ability slug; null is the first one. */
  ability: string | null;
  /** PokéAPI move slugs. */
  moves: string[];
  trainer?: { ot?: string; tid?: number; sid?: number };
  /** The shiny version of the Pokémon. */
  shiny?: boolean;
};

const SLUG = /^[a-z0-9-]{1,60}$/;

function statValues(value: unknown): Record<string, number> | null {
  if (typeof value !== "object" || value === null) return null;
  const result: Record<string, number> = {};
  for (const [stat, amount] of Object.entries(value)) {
    if (!(FILE_STATS as readonly string[]).includes(stat) || !Number.isInteger(amount)) return null;
    result[stat] = amount as number;
  }
  return result;
}

/** Reads the request body; anything that is not exactly what the page sends is refused. */
export function parseExportBody(raw: unknown): ExportBody | null {
  if (typeof raw !== "object" || raw === null) return null;
  const body = raw as Record<string, unknown>;
  const { speciesId, formId, game, level, nature, ability, moves, trainer, shiny } = body;
  const evs = statValues(body.evs ?? {});
  const ivs = statValues(body.ivs ?? {});
  if (
    !Number.isInteger(speciesId) || (speciesId as number) < 1 || (speciesId as number) > 10_000 ||
    !Number.isInteger(formId) || (formId as number) < 1 || (formId as number) > 100_000 ||
    typeof game !== "string" || !SLUG.test(game) ||
    !Number.isInteger(level) ||
    typeof nature !== "string" || !SLUG.test(nature) ||
    !(ability === null || (typeof ability === "string" && SLUG.test(ability))) ||
    !Array.isArray(moves) || moves.length > 4 ||
    !moves.every((move) => typeof move === "string" && SLUG.test(move)) ||
    !evs || !ivs ||
    !(shiny === undefined || typeof shiny === "boolean")
  ) {
    return null;
  }
  let parsedTrainer: ExportBody["trainer"];
  if (trainer !== undefined) {
    if (typeof trainer !== "object" || trainer === null) return null;
    const { ot, tid, sid } = trainer as Record<string, unknown>;
    if (
      (ot !== undefined && (typeof ot !== "string" || ot.length > 40)) ||
      (tid !== undefined && !Number.isInteger(tid)) ||
      (sid !== undefined && !Number.isInteger(sid))
    ) {
      return null;
    }
    parsedTrainer = { ot: ot as string | undefined, tid: tid as number | undefined, sid: sid as number | undefined };
  }
  return {
    speciesId: speciesId as number,
    formId: formId as number,
    game,
    level: level as number,
    nature,
    evs,
    ivs,
    ability: ability as string | null,
    moves: moves as string[],
    trainer: parsedTrainer,
    shiny: shiny === true ? true : undefined,
  };
}

/** What is fetched from PokéAPI; passed in so the rules can be tested without a network. */
export type ExportSources = {
  detail: (speciesId: number, formId: number) => Promise<ExportDetail>;
  /** PP of a move without PP Ups; null when PokéAPI has none. */
  movePp: (slug: string) => Promise<number | null>;
};

/**
 * Makes the file of a build, from PokéAPI for the build's own details and
 * PKHeX's data for what a file must contain. Only the normal form of a species
 * is made; the other forms have form numbers the games do not share with
 * PokéAPI.
 */
export async function exportPokemon(
  body: ExportBody,
  environment: Environment,
  sources: ExportSources,
): Promise<BuildResult> {
  const game = pkhexGameOf(body.game);
  if (!game) return { ok: false, issues: [{ code: "game-unsupported" }] };
  if (!speciesData(game, body.speciesId)) return { ok: false, issues: [{ code: "not-in-game" }] };

  // The moves must be known before anything is fetched; then the Pokémon and the PP of each move are fetched at once.
  const moveIds: number[] = [];
  for (const slug of body.moves) {
    const id = moveIdOf(slug);
    if (id === null) return { ok: false, issues: [{ code: "move-unknown", detail: slug }] };
    moveIds.push(id);
  }
  let detail: ExportDetail;
  let movePps: (number | null)[];
  try {
    [detail, movePps] = await Promise.all([
      sources.detail(body.speciesId, body.formId),
      // Legends: Z-A has the PP of its moves in the data of the file builder, so PokéAPI is not asked.
      Promise.all(body.moves.map((slug) => (game === "za" ? null : sources.movePp(slug)))),
    ]);
  } catch {
    return { ok: false, issues: [{ code: "unavailable" }] };
  }
  const isNormalForm = detail.forms.find((entry) => entry.name === detail.name)?.isDefault;
  if (detail.id !== body.speciesId || detail.pokemonId !== body.formId) {
    return { ok: false, issues: [{ code: "form-unsupported" }] };
  }
  // Mega, Primal and Gigantamax forms only exist in battle: there is no file of them to make.
  if (/-(mega|primal|gmax|eternamax|ultra)(-|$)/.test(detail.name)) {
    return { ok: false, issues: [{ code: "form-battle-only" }] };
  }
  // A form other than the normal one is made when we know the number the game gives it.
  const form = isNormalForm ? 0 : formNumberOf(detail.name, body.speciesId);
  if (form === null || (form !== 0 && game === "za")) {
    return { ok: false, issues: [{ code: "form-unsupported" }] };
  }
  if (!speciesData(game, body.speciesId, form)) return { ok: false, issues: [{ code: "not-in-game" }] };

  let ability: number | undefined;
  // Legends: Z-A has no abilities: the file gets the Pokémon's first, whatever the build says.
  if (body.ability !== null && game !== "za") {
    // Only an ability of this Pokémon counts, whatever the id of the slug is.
    const listed = detail.abilities.some((entry) => entry.name === body.ability);
    const id = abilityIdOf(body.ability);
    if (!listed || id === null) return { ok: false, issues: [{ code: "ability-not-available" }] };
    ability = id;
  }

  const moves: MoveRequest[] = moveIds.map((id, index) => ({ id, pp: movePps[index] ?? 5 }));

  const data = speciesData(game, body.speciesId, form)!;
  if (game === "za") {
    // No eggs in Legends: Z-A: the Pokémon is met in the wild, as itself or as an earlier stage of its line.
    const line = pathTo(detail.evolution, body.speciesId)?.map((node) => node.id);
    if (!line) return { ok: false, issues: [{ code: "evolution-unreachable" }] };
    return buildZaFile(
      {
        species: body.speciesId,
        level: body.level,
        nature: body.nature,
        evs: body.evs,
        ivs: body.ivs,
        ability,
        moves,
        trainer: body.trainer,
        shiny: body.shiny,
        line,
        evolutionFrom: (from, startLevel) =>
          evolutionRequirement(detail.evolution, from, body.speciesId, body.game, startLevel),
      },
      environment,
    );
  }
  // A shiny of a Pokémon that is only shiny through a Mystery Gift is that gift: its trainer, nature, ability and moves.
  const gifts = body.shiny ? giftsOf(game, body.speciesId, form) : [];
  if (gifts.length > 0) {
    const pps = new Map<number, number>();
    await Promise.all(
      [...new Set(gifts.flatMap((gift) => gift.moves))].map(async (id) => {
        const pp = await sources.movePp(String(id)).catch(() => null);
        if (pp) pps.set(id, pp);
      }),
    );
    return buildGiftFile(
      { game, species: body.speciesId, form, level: body.level, nature: body.nature, evs: body.evs, ivs: body.ivs, pp: (move) => pps.get(move) ?? 5 },
      environment,
    );
  }
  const evolution = evolutionRequirement(detail.evolution, data.hatchSpecies, body.speciesId, body.game, 1, {
    hatchForm: data.hatchForm,
    targetForm: form,
  });
  // A Pokémon whose egg cannot become it (it cannot hatch, or its line needs a trade) is met as a fixed encounter, where the game has one.
  const eggWorks = canHatchAsEgg(data.hatchSpecies) && !("blocked" in evolution) && (form === 0 || data.regional);
  const statics = eggWorks ? [] : staticsOf(game, body.speciesId, form);
  if (statics.length > 0) {
    const pps = new Map<number, number>();
    await Promise.all(
      [...new Set(statics.flatMap((encounter) => encounter.moves))].map(async (id) => {
        const pp = await sources.movePp(String(id)).catch(() => null);
        if (pp) pps.set(id, pp);
      }),
    );
    return buildStaticFile(
      {
        game,
        species: body.speciesId,
        form,
        level: body.level,
        nature: body.nature,
        evs: body.evs,
        ivs: body.ivs,
        ability,
        moves,
        trainer: body.trainer,
        shiny: body.shiny,
        pp: (move) => pps.get(move) ?? 5,
      },
      environment,
    );
  }
  return buildPokemonFile(
    {
      game,
      species: body.speciesId,
      form,
      level: body.level,
      nature: body.nature,
      evs: body.evs,
      ivs: body.ivs,
      ability,
      moves,
      trainer: body.trainer,
      shiny: body.shiny,
      evolution,
    },
    environment,
  );
}
