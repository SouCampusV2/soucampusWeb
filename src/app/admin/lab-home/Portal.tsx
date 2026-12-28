"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { DARK_LINK, mapHref } from "./ui";
import { noise } from "./voxels";
import type { ShopMap } from "./shop";

const W = 56;
const H = 72;
const FRAME = 8;
// Свои цвета: у каждой карты портал светится по-своему.
const TONES = [["#7a1f00", "#db4700", "#ff8a08", "#ffd45c"], ["#123c8c", "#236ffe", "#72b4ff", "#dff0ff"], ["#2f5200", "#71b900", "#aced29", "#f2ffd0"]];

function draw(ctx: CanvasRenderingContext2D, t: number, tone: string[], burst: number) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (Math.min(x, y, W - 1 - x, H - 1 - y) < FRAME) {
        const [ix, iy] = [x % 8, y % 8];
        const n = noise(Math.floor(x / 8), Math.floor(y / 8));
        ctx.fillStyle = iy === 0 || ix === 0 ? "#6a5f96" : iy === 7 || ix === 7 ? "#17132b" : noise(x, y) > 0.86 ? "#4b4173" : n > 0.5 ? "#2f2850" : "#292247";
      } else {
        const dx = (x - W / 2) / 20;
        const dy = (y - H / 2) / 28;
        const d = Math.hypot(dx, dy);
        const swirl = Math.sin(Math.atan2(dy, dx) * 3 + d * 7 - t * (1.4 + burst * 7)) + Math.sin(x * 0.35 + t) * 0.35 + Math.sin(y * 0.28 - t * 1.3) * 0.35;
        const v = swirl * 0.8 + (noise(x, y) - 0.5) * 0.7 + (1 - d) * (0.9 + burst * 3);
        ctx.fillStyle = tone[v > 1.25 ? 3 : v > 0.55 ? 2 : v > -0.3 ? 1 : 0];
      }
      ctx.fillRect(x, y, 1, 1);
    }
}

export function Portal({ maps }: { maps: ShopMap[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  const jumped = useRef(-10);
  const map = maps[index];
  const tone = TONES[index % TONES.length];

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    draw(ctx, 2, tone, 0);
    if (still) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      // 12 кадров в секунду: и по-пиксельному, и не греет ноутбук.
      if (now - last > 80) {
        last = now;
        draw(ctx, now / 1000, tone, Math.max(0, 1 - (now / 1000 - jumped.current) / 0.7));
      }
      frame = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) frame = requestAnimationFrame(tick);
    });
    seen.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
    };
  }, [tone]);

  const jump = () => {
    jumped.current = performance.now() / 1000;
    setIndex((index + 1) % maps.length);
  };

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="grid items-center gap-10 overflow-hidden rounded-3xl bg-orange-400 p-8 text-zinc-950 sm:p-12 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Your next world is one step away</h2>
          <div aria-live="polite" className="mt-8 min-h-44">
            <p className="font-semibold">This portal leads to</p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{map.title}</p>
            <p className="mt-4 line-clamp-3 max-w-md">{map.summary}</p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button href={mapHref(map)} colorClassName="rounded-full bg-zinc-950 text-zinc-50 hover:bg-zinc-800">Step in, {map.price === "Free" ? "it's free" : map.price}</Button>
            <Button href="/marketplace" variant="tertiary" colorClassName={DARK_LINK}>All maps</Button>
          </div>
        </div>
        <button type="button" onClick={jump} aria-label="Retune the portal to another map" className="mx-auto w-full max-w-[22rem] cursor-pointer transition-transform active:scale-[0.98]">
          <canvas ref={ref} width={W} height={H} aria-hidden className="block w-full rounded-lg [image-rendering:pixelated]" />
          <span className="mt-4 block font-semibold underline decoration-2 underline-offset-4">Click the portal to go somewhere else</span>
        </button>
      </div>
    </section>
  );
}
