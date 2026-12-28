"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/Button";
import { pixel } from "./font";
import { buyLabel, mapHref, Shell } from "./ui";
import { noise } from "./voxels";
import type { ShopMap } from "./shop";

const W = 176;
const H = 88;
// Метки в долях карты: старт и до трёх крестиков.
const START = [0.1, 0.8];
const MARKS = [[0.36, 0.36], [0.66, 0.66], [0.87, 0.26]];

const smooth = (x: number, y: number) => {
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - xi, y - yi].map((t) => t * t * (3 - 2 * t));
  const top = noise(xi, yi) * (1 - fx) + noise(xi + 1, yi) * fx;
  return top * (1 - fy) + (noise(xi, yi + 1) * (1 - fx) + noise(xi + 1, yi + 1) * fx) * fy;
};

function draw(ctx: CanvasRenderingContext2D, stops: number[][]) {
  const spots = [START, ...stops];
  const land = (x: number, y: number) => {
    const near = Math.max(...spots.map(([a, b]) => 1 - Math.hypot((x - a * W) / 34, (y - b * H) / 24)));
    return near * 0.75 + smooth(x / 9, y / 9) * 0.55 + smooth(x / 4, y / 4) * 0.16;
  };
  const dot = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = land(x, y);
      const speck = noise(x, y, 5);
      const color =
        v > 0.95 ? (speck > 0.5 ? "#a5c65f" : "#9abb55")
        : v > 0.52 ? (speck > 0.5 ? "#c4d583" : "#bacc78")
        : v > 0.47 ? "#8c6a3f"
        : (x + y * 3) % 23 === 0 && speck > 0.4 ? "#c9a86d"
        : speck > 0.5 ? "#ecd3a0" : "#e8cd97";
      dot(x, y, color);
    }
  // Рамка карты потемневшая, как у старой бумаги.
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 1 + noise(x, y, 2) * 2) dot(x, y, "#b98d52");
  // Ёлочки на суше, подальше от дороги.
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(noise(i, 1) * W);
    const y = Math.floor(noise(i, 2) * H);
    if (land(x, y) < 0.7 || spots.some(([a, b]) => Math.hypot(x - a * W, y - b * H) < 13)) continue;
    dot(x, y - 3, "#4c7a3c");
    dot(x - 1, y - 2, "#4c7a3c", 3);
    dot(x - 2, y - 1, "#3d6632", 5);
    dot(x, y, "#6d4a2a");
  }
  spots.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = spots[i];
    for (let k = 0; k <= 26; k++) {
      if (k % 3 === 2 || k < 2 || k > 23) continue;
      const t = k / 26;
      const bend = Math.sin(t * Math.PI) * (i % 2 ? 9 : -9);
      dot((ax + (bx - ax) * t) * W, (ay + (by - ay) * t) * H + bend, "#b3331f", 2, 2);
    }
    for (let k = -4; k <= 4; k++) {
      dot(bx * W + k, by * H + k, "#d3301a", 2, 2);
      dot(bx * W + k, by * H - k, "#d3301a", 2, 2);
    }
  });
}

export function TreasureMap({ maps }: { maps: ShopMap[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const spots = [
    ...maps.slice(0, 2).map((m) => ({ title: m.title, note: m.summary, href: mapHref(m), action: buyLabel(m) })),
    { title: "Uncharted", note: "Nothing here yet. Tell me what you want to find, and I'll build it.", href: "/contact", action: "Order a map" },
  ];
  const [active, setActive] = useState(0);
  const count = spots.length;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) draw(ctx, MARKS.slice(0, count));
  }, [count]);
  const spot = spots[active];
  return (
    <Shell title="X marks the map" text="Pick a cross and see what's buried there.">
      <div className="relative overflow-hidden rounded-3xl bg-[#e8cd97]">
        <canvas ref={ref} width={W} height={H} aria-hidden className="block aspect-[2/1] w-full [image-rendering:pixelated]" />
        {spots.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-pressed={i === active}
            onClick={() => setActive(i)}
            style={{ left: `${MARKS[i][0] * 100}%`, top: `${MARKS[i][1] * 100}%` }}
            className="group absolute flex size-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-end justify-center sm:size-24"
          >
            <span className={`${pixel.className} translate-y-3 whitespace-nowrap px-1 py-0.5 text-[0.65rem] transition-colors sm:px-2 sm:py-1 sm:text-lg ${i === active ? "bg-[#d3301a] text-white" : "bg-[#5b3a1c] text-[#f3e2ba] group-hover:bg-[#d3301a]"}`}>{s.title}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-6 flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{spot.title}</p>
          <p className="mt-1 line-clamp-2 max-w-xl text-zinc-600 dark:text-zinc-400">{spot.note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Button href={spot.href}>{spot.action}</Button>
          <Link href="/marketplace" className="font-semibold text-orange-650 underline decoration-2 underline-offset-4 dark:text-orange-400">All maps</Link>
        </div>
      </div>
    </Shell>
  );
}
