"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Перекидное табло: буквы щёлкают, пока не встанут на место, слева направо. */
function Flaps({ text, size, step, row, className = "" }: { text: string; size: number; step: number; row: number; className?: string }) {
  const goal = text.toUpperCase().slice(0, size).padEnd(size);
  return (
    <span className={`flex gap-[2px] sm:gap-1 ${className}`}>
      <span className="sr-only">{text}</span>
      {[...goal].map((char, i) => {
        const left = 6 + i + row * 4 - step;
        const shown = left > 0 ? ABC[(i * 7 + row * 5 + step * 3) % 26] : char;
        return (
          <span key={i} aria-hidden className="relative flex h-9 w-[1.35rem] shrink-0 items-center justify-center rounded-[4px] bg-zinc-800 text-lg font-bold text-orange-300 after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-black sm:h-12 sm:w-8 sm:text-2xl">
            {shown}
          </span>
        );
      })}
    </span>
  );
}

export function Board({ maps }: { maps: ShopMap[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(99);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      let n = 0;
      timer = window.setInterval(() => {
        setStep(n++);
        if (n > 40) window.clearInterval(timer);
      }, 55);
    }, { threshold: 0.4 });
    seen.observe(ref.current);
    return () => {
      seen.disconnect();
      window.clearInterval(timer);
    };
  }, [run]);
  const rows = [
    ...maps.slice(0, 4).map((m) => ({ href: mapHref(m), title: m.title, price: m.price, gate: "Ready" })),
    { href: "/contact", title: "Your own map", price: "Ask", gate: "To order" },
  ];
  return (
    <Shell title="Departures to other worlds" text="Every map leaves the moment you're ready.">
      <div ref={ref} className="overflow-hidden rounded-3xl bg-zinc-950 p-4 sm:p-8 dark:bg-zinc-900">
        <div aria-hidden className="mb-3 flex justify-between px-1 text-sm font-semibold text-zinc-400 sm:px-3 lg:grid lg:grid-cols-[30rem_1fr_18rem]">
          <span>Destination</span>
          <span>Price</span>
          <span className="max-lg:hidden">Status</span>
        </div>
        <ul className="grid gap-1">
          {rows.map((r, i) => (
            <li key={r.href}>
              <Link href={r.href} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl p-1 transition-colors hover:bg-orange-500/30 focus-visible:bg-orange-500/30 sm:p-3 lg:grid lg:grid-cols-[30rem_1fr_18rem]">
                <Flaps text={r.title} size={13} step={step} row={i} />
                <Flaps text={r.price} size={5} step={step} row={i + 1} className="max-sm:hidden" />
                <span className="text-lg font-bold text-lime-300 sm:hidden">{r.price}</span>
                <Flaps text={r.gate} size={8} step={step} row={i + 2} className="max-lg:hidden" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-6">
        <Link href="/marketplace" className="flex h-14 items-center rounded-full bg-orange-500 px-7 font-semibold text-zinc-950 hover:bg-orange-600">See all maps</Link>
        <button type="button" onClick={() => setRun(run + 1)} className="cursor-pointer font-semibold text-orange-650 underline decoration-2 underline-offset-4 dark:text-orange-400">Flip the board again</button>
      </div>
    </Shell>
  );
}
