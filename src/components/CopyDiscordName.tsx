"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";
import { Button } from "@/components/Button";
import { DISCORD_USERNAME } from "@/lib/site";

// Ник владельца в буфер (27.12, просьба владельца): для тех, кто не хочет
// заходить на сервер, а хочет написать лично. Ссылки «открыть чат по нику»
// у Discord нет, поэтому копируем и подсказываем, куда вставить.

const RESET_MS = 5000;

export function CopyDiscordName() {
  // at — чтобы повторное нажатие заводило таймер заново.
  const [result, setResult] = useState<{ ok: boolean; at: number } | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), RESET_MS);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    let ok = true;
    try {
      await navigator.clipboard.writeText(DISCORD_USERNAME);
    } catch {
      // Буфер закрыт: показываем ник, его можно выделить руками.
      ok = false;
    }
    setResult({ ok, at: Date.now() });
  }

  const Icon = result?.ok ? Check : Copy;

  return (
    <div className="relative">
      <Button
        variant="secondary"
        size="lg"
        onClick={copy}
        colorClassName="border-2 border-blue-500 text-blue-700 hover:border-blue-600 hover:text-blue-800 dark:border-blue-400 dark:text-blue-400 dark:hover:border-blue-500 dark:hover:text-blue-500"
      >
        Copy my username
        <Icon size={20} weight="bold" aria-hidden />
      </Button>
      {/* Обёртка стоит всегда: диктор озвучивает только изменения внутри неё. */}
      <div role="status" className="absolute left-0 top-full z-20 pt-2">
        {result && (
          <div className="w-64 rounded-2xl border border-zinc-950/[0.08] bg-[#fbfbff] px-4 py-3 text-sm shadow-lg dark:border-zinc-50/[0.08] dark:bg-zinc-900">
            <p className="font-semibold text-zinc-950 dark:text-zinc-50">
              {result.ok ? "Copied: " : "Couldn't copy. It's "}
              <span className="select-all">{DISCORD_USERNAME}</span>
            </p>
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              In Discord, open Friends, then Add Friend, and enter it there.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
