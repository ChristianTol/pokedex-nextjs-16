"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainers } from "@/hooks/useTrainers";
import type { ExportBody } from "@/lib/pkhex/export";
import { pkhexGameOf } from "@/lib/pkhex/games";
import { trainerForGame } from "@/lib/pokedex/builds/trainer";

export type Issue = { code: string; detail?: string | number };

/** How long a build has to stay as it is before it is checked, so a slider does not send a request per step. */
const CHECK_DELAY_MS = 150;

/** Answers so far by build, so a build that was seen before (a slider back to where it was) is answered at once. */
const ANSWERS = new Map<string, PkhexCheck>();
const MAX_ANSWERS = 300;

export type PkhexCheck =
  /** The game has no files, or the moves are still loading: nothing to say. */
  | { status: "none" }
  | { status: "checking" }
  | { status: "legal"; notes: string[] }
  /** The file cannot be made of this build. */
  | { status: "illegal"; issues: Issue[] }
  /** The server could not say (PokéAPI or the network is down); the build may be fine. */
  | { status: "unavailable" };

type Answer = { key: string; result: PkhexCheck };

function remember(key: string, result: PkhexCheck) {
  // "Could not say" is no answer to keep: the next try may work.
  if (result.status === "unavailable") return;
  if (ANSWERS.size >= MAX_ANSWERS) ANSWERS.delete(ANSWERS.keys().next().value!);
  ANSWERS.set(key, result);
}

/**
 * Asks the server whether the file for PKHeX can be made of a build, with the
 * rules the download uses, so a legal answer means the download works.
 */
export function usePkhexCheck(
  build: Omit<ExportBody, "trainer" | "moves">,
  /** The moves of the build; null while they are loading. */
  moves: string[] | null,
): PkhexCheck {
  const { trainers } = useTrainers();
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** Whether this page has asked before: the first question needs no wait. */
  const answered = useRef(false);
  const supported = pkhexGameOf(build.game) !== null;
  const trainer = trainerForGame(trainers, build.game);
  const body =
    supported && moves
      ? JSON.stringify({
          ...build,
          moves,
          trainer: Object.keys(trainer).length > 0 ? trainer : undefined,
        })
      : null;

  useEffect(() => {
    if (!body || ANSWERS.has(body)) return;
    const controller = new AbortController();
    // The first check of a build is not held back; only the ones that follow a change wait for it to settle.
    const timer = setTimeout(async () => {
      let result: PkhexCheck;
      try {
        const response = await fetch("/api/pkhex?check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => null)) as {
          notes?: string[];
          issues?: Issue[];
        } | null;
        if (response.ok) {
          result = { status: "legal", notes: data?.notes ?? [] };
        } else if (response.status === 502 || !data?.issues?.length) {
          result = { status: "unavailable" };
        } else {
          result = { status: "illegal", issues: data.issues };
        }
      } catch {
        if (controller.signal.aborted) return;
        result = { status: "unavailable" };
      }
      remember(body, result);
      setAnswer({ key: body, result });
    }, answered.current ? CHECK_DELAY_MS : 0);
    answered.current = true;
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body]);

  if (!body) return { status: "none" };
  // The answer of an earlier build is no answer for this one.
  return ANSWERS.get(body) ?? (answer?.key === body ? answer.result : { status: "checking" });
}
