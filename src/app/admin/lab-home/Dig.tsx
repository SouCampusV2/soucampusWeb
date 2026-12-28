"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { buyLabel, mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

const COLS = 16;
const ROWS = 9;
const DIRT = ["#8a5a35", "#7c4f2d", "#94633c", "#835431"];
const STONE = ["#7b7b80", "#6f6f75", "#85858b", "#77777d"];

// Перемешивание без Math.random: сервер и браузер должны нарисовать одно и то же.
const mix = (i: number) => ((i * 7919 + 13) >> 5) % 4;
const color = (i: number) => {
  const row = Math.floor(i / COLS);
  if (row === 0) return i % 2 ? "#62a83a" : "#6fb844";
  return row < 4 + (mix(i % COLS) % 2) ? DIRT[mix(i)] : STONE[mix(i)];
};
// Начальная ямка, чтобы было видно, что внизу карта.
const HOLE = Array.from({ length: COLS * ROWS }, (_, i) => i).filter((i) => {
  const x = (i % COLS) - 8;
  const y = Math.floor(i / COLS) - 4;
  return x * x + y * y * 2 < 11 + mix(i) * 2;
});

export function Dig({ maps }: { maps: ShopMap[] }) {
  const [index, setIndex] = useState(0);
  const [dug, setDug] = useState(() => new Set(HOLE));
  const map = maps[index];
  const dig = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const cx = Math.floor(((e.clientX - box.left) / box.width) * COLS);
    const cy = Math.floor(((e.clientY - box.top) / box.height) * ROWS);
    const hit = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [cx + dx, cy + dy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < COLS && y < ROWS)
      .map(([x, y]) => y * COLS + x);
    // От прошлого состояния: мышь шлёт события чаще, чем React рисует.
    setDug((prev) => (hit.every((i) => prev.has(i)) ? prev : new Set([...prev, ...hit])));
  };
  const done = dug.size > COLS * ROWS * 0.7;
  return (
    <Shell title="Dig one up" text="Move over the blocks to break them. There's a finished map underneath.">
      <div onPointerMove={dig} onPointerDown={dig} className="relative aspect-[16/9] cursor-crosshair touch-pan-y overflow-hidden rounded-3xl bg-zinc-800">
        <Image src={map.shots[0]} alt={map.title} fill quality={90} sizes="(min-width: 1152px) 1104px, 100vw" className="object-cover" />
        <div aria-hidden className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
          {Array.from({ length: COLS * ROWS }, (_, i) => (
            <span
              key={i}
              style={{ backgroundColor: color(i) }}
              className={`-m-px shadow-[inset_3px_3px_0_rgba(255,255,255,0.14),inset_-3px_-3px_0_rgba(0,0,0,0.16)] transition-[transform,opacity] duration-300 motion-reduce:transition-none ${done || dug.has(i) ? "translate-y-3 scale-50 opacity-0" : ""}`}
            />
          ))}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{map.title}</p>
          <p className="mt-1 line-clamp-2 max-w-md text-zinc-600 dark:text-zinc-400">{map.summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button href={mapHref(map)}>{buyLabel(map)}</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setIndex((index + 1) % maps.length);
              setDug(new Set(HOLE));
            }}
          >
            Dig another
          </Button>
          <Button href="/marketplace" variant="tertiary" className="ml-2">All maps</Button>
        </div>
      </div>
    </Shell>
  );
}
