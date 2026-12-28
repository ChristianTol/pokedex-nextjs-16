"use client";

import { useState } from "react";
import type { PokemonDetail } from "@/lib/pokeapi/detail";
import {
  makeBuildKey,
  parseBuildKey,
  type BuildValues,
  type SavedBuild,
} from "@/lib/pokedex/builds/saved-builds";
import { defaultBuildKind } from "@/lib/pokedex/builds/training-builds";

/**
 * Picking an item can switch the Pokémon to another form (a Mega Stone, an
 * orb, a plate). Nothing is copied: the form's own build is selected, and
 * going back to the normal form selects the build that was left, with the
 * newly picked item. A form can share the Pokémon of another (Arceus's
 * plates), so the key of its builds is only known once it has loaded.
 */
export function useItemFormSwitch({
  detail,
  returnKey,
  onSwitchForm,
  save,
  onFailed,
}: {
  detail: PokemonDetail;
  /** The build of the normal form that was left for another form. */
  returnKey?: string | null;
  /** Switches to the build of another form; `remember` is the build to return to, null to forget it, undefined to keep it. */
  onSwitchForm?: (
    key: string,
    formId: number,
    remember: string | null | undefined,
  ) => void;
  save: (key: string, change: SavedBuild, suggested: BuildValues | null) => void;
  /** The form could not be loaded: keep the pick on this form instead. */
  onFailed: (picked: string) => void;
}) {
  // The item shown while the form it belongs to is loading.
  const [pendingItem, setPendingItem] = useState<string | null>(null);

  const switchForm = (from: string, formId: number, picked: string) => {
    const parts = parseBuildKey(from);
    if (!parts || !onSwitchForm) return;
    const toNormal = detail.forms.find((form) => form.id === formId)?.isDefault;
    const fromNormal = detail.forms.find(
      (form) => form.name === detail.name,
    )?.isDefault;
    setPendingItem(picked);
    fetch(`/api/pokemon/${parts.speciesId}?form=${formId}`)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<PokemonDetail>;
      })
      .then((target) => {
        const back = returnKey ? parseBuildKey(returnKey) : null;
        const key =
          target.pokemonId === parts.formId
            ? from
            : back && back.formId === target.pokemonId
              ? (returnKey as string)
              : makeBuildKey(
                  parts.speciesId,
                  target.pokemonId,
                  parts.game,
                  defaultBuildKind(target.stats),
                );
        if (toNormal) save(key, { item: picked }, null);
        onSwitchForm(
          key,
          formId,
          toNormal ? null : fromNormal ? from : undefined,
        );
      })
      .catch(() => {
        setPendingItem(null);
        onFailed(picked);
      });
  };

  return { pendingItem, switchForm };
}
