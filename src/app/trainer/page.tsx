import { Suspense } from "react";
import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { TrainerSettings } from "@/components/pokedex/TrainerSettings";

export const metadata: Metadata = {
  title: "Trainer · Pokédex",
};

export default function TrainerPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <Suspense>
        <AppHeader />
      </Suspense>
      <TrainerSettings />
    </main>
  );
}
