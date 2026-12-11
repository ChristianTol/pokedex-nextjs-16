"use client";

import { useEffect, useRef, useState } from "react";
import type { PokemonDetail } from "@/lib/pokeapi/detail";

type Member = { id: number; build?: { form?: string } };

/**
 * The details of the form a team member is in (a Mega, a Primal, …), by
 * species id. Only members that are not in their normal form show up; the rest
 * keep the details of `details`.
 */
export function useTeamMemberForms(
  members: readonly Member[],
  details: Readonly<Record<number, PokemonDetail>>,
) {
  const [loaded, setLoaded] = useState<Record<string, PokemonDetail>>({});
  const requested = useRef(new Set<string>());

  const wanted = members.flatMap((member) => {
    const form = member.build?.form;
    const formId = form
      ? details[member.id]?.forms.find((candidate) => candidate.name === form)
          ?.id
      : undefined;
    return formId === undefined
      ? []
      : [{ id: member.id, formId, key: `${member.id}:${formId}` }];
  });
  const wantedKeys = wanted.map(({ key }) => key).join(",");

  useEffect(() => {
    for (const { id, formId, key } of wanted) {
      if (requested.current.has(key)) continue;
      requested.current.add(key);
      fetch(`/api/pokemon/${id}?form=${formId}`)
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.json() as Promise<PokemonDetail>;
        })
        .then((detail) => setLoaded((previous) => ({ ...previous, [key]: detail })))
        .catch(() => requested.current.delete(key));
    }
    // `wanted` is rebuilt every render; its keys say when it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedKeys]);

  return Object.fromEntries(
    wanted.flatMap(({ id, key }) => (loaded[key] ? [[id, loaded[key]]] : [])),
  ) as Record<number, PokemonDetail>;
}
