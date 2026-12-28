"use client";

import { useState } from "react";
import { Button } from "@/components/Button";

type Guide = { question: string; slug: string; title: string; summary: string };

export function GuidePicker({ guides }: { guides: Guide[] }) {
  const [active, setActive] = useState(0);
  const guide = guides[active];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid content-start gap-2">
        {guides.map((g, i) => (
          <button
            key={g.slug}
            type="button"
            aria-pressed={i === active}
            onClick={() => setActive(i)}
            className={`cursor-pointer rounded-2xl px-6 py-4 text-left text-lg font-semibold transition-colors ${
              i === active
                ? "bg-blue-300 text-zinc-950"
                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            {g.question}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="flex min-h-72 flex-col justify-between gap-8 rounded-3xl bg-blue-300 p-8 text-zinc-950 sm:p-10">
        <p className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">{guide.summary}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button href={`/wiki/${guide.slug}`} pageTransition colorClassName="rounded-full bg-zinc-950 text-zinc-50 hover:bg-zinc-800">
            Read the full steps
          </Button>
          <Button href="/wiki" variant="tertiary" pageTransition colorClassName="text-zinc-950 underline decoration-2 underline-offset-4 hover:text-zinc-700">
            All guides
          </Button>
        </div>
      </div>
    </div>
  );
}
