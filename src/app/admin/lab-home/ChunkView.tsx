"use client";

import { useEffect, useRef, useState } from "react";
import Image, { getImageProps } from "next/image";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { Button } from "@/components/Button";
import type { ShopMap } from "./shop";

// Новый кадр «прогружается» чанками от точки нажатия: блок сперва встаёт
// крупными пикселями, потом становится чётким. Рисует canvas поверх
// обычной картинки; без JS и при «меньше движения» остаётся просто смена.
const COLS = 20;
const SPREAD_MS = 650;
const SHARPEN_MS = 220;

const photoUrl = (src: string) => getImageProps({ src, alt: "", width: 1200, height: 675, quality: 90 }).props.src;

function load(src: string) {
  const img = new window.Image();
  img.src = photoUrl(src);
  return img.decode().then(() => img);
}

/** Рисует кадр блоками от точки from; alive() === false — начался следующий. */
function paint(
  el: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  from: { x: number; y: number },
  alive: () => boolean
) {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(el.clientWidth * scale);
  const h = Math.round(el.clientHeight * scale);
  if (el.width !== w || el.height !== h) {
    el.width = w;
    el.height = h;
  }
  // Кадр «cover», как object-fit у картинки.
  const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const full = document.createElement("canvas");
  full.width = w;
  full.height = h;
  const dw = img.naturalWidth * cover;
  const dh = img.naturalHeight * cover;
  full.getContext("2d")!.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    ctx.drawImage(full, 0, 0);
    return;
  }

  const rows = Math.max(1, Math.round((COLS * h) / w));
  const rough = document.createElement("canvas");
  rough.width = COLS * 4;
  rough.height = rows * 4;
  rough.getContext("2d")!.drawImage(full, 0, 0, rough.width, rough.height);

  const chunks = Array.from({ length: COLS * rows }, (_, i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    const away = Math.hypot(c / COLS - from.x, (r / rows - from.y) * (h / w));
    return { c, r, start: Math.min(1, away * 0.85 + Math.random() * 0.18) * SPREAD_MS, step: 0 };
  });
  const x = (c: number) => Math.round((c * w) / COLS);
  const y = (r: number) => Math.round((r * h) / rows);
  const began = performance.now();
  const tick = (now: number) => {
    if (!alive()) return;
    let left = 0;
    for (const k of chunks) {
      const age = now - began - k.start;
      const box = [x(k.c), y(k.r), x(k.c + 1) - x(k.c), y(k.r + 1) - y(k.r)] as const;
      if (k.step === 0 && age >= 0) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(rough, k.c * 4, k.r * 4, 4, 4, ...box);
        k.step = 1;
      }
      if (k.step === 1 && age >= SHARPEN_MS) {
        ctx.drawImage(full, ...box, ...box);
        k.step = 2;
      }
      if (k.step < 2) left++;
    }
    if (left) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function ChunkView({ maps }: { maps: ShopMap[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef(0);
  const [at, setAt] = useState({ map: 0, shot: 0 });
  const map = maps[at.map];

  useEffect(() => () => void run.current++, []);

  async function go(next: { map: number; shot: number }, from = { x: 0.5, y: 0.5 }) {
    if (next.map === at.map && next.shot === at.shot) return;
    setAt(next);
    const id = ++run.current;
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let img: HTMLImageElement;
    try {
      img = await load(maps[next.map].shots[next.shot]);
    } catch {
      return;
    }
    if (id !== run.current) return;

    paint(el, ctx, img, from, () => id === run.current);
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <h2 className="sr-only">Maps in the marketplace</h2>
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-1">
        {maps.slice(0, 4).map((m, i) => (
          <button
            key={m.slug}
            type="button"
            aria-pressed={i === at.map}
            onClick={() => go({ map: i, shot: 0 })}
            className={`cursor-pointer text-4xl font-extrabold tracking-tight transition-colors sm:text-6xl lg:text-7xl ${
              i === at.map ? "text-zinc-950 dark:text-zinc-50" : "text-zinc-400 hover:text-orange-500 dark:text-zinc-600 dark:hover:text-orange-400"
            }`}
          >
            {m.title}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label={`Next view of ${map.title}`}
        onPointerEnter={() => void load(map.shots[(at.shot + 1) % map.shots.length]).catch(() => {})}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const mouse = e.detail > 0;
          go(
            { map: at.map, shot: (at.shot + 1) % map.shots.length },
            mouse ? { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height } : undefined
          );
        }}
        className="group relative mt-6 block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-[2rem] bg-zinc-200 dark:bg-zinc-800 sm:mt-8 sm:aspect-[16/9]"
      >
        <Image src={maps[0].shots[0]} alt="" fill quality={90} sizes="(min-width: 1152px) 1104px, 180vw" className="object-cover" />
        <canvas ref={canvas} className="absolute inset-0 size-full" />
        <span className="absolute bottom-5 right-5 flex h-11 items-center gap-2 rounded-full bg-zinc-950/70 px-5 text-sm font-semibold text-white transition-colors group-hover:bg-zinc-950">
          <ArrowsClockwise size={18} weight="bold" aria-hidden />
          Another view
        </span>
      </button>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
        <p aria-live="polite" className="max-w-xl text-lg text-zinc-600 dark:text-zinc-400">{map.summary}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button href={`/marketplace/${map.slug}`}>{map.price === "Free" ? "Get it free" : `Get it for ${map.price}`}</Button>
          <Button href="/marketplace" variant="tertiary">All maps</Button>
        </div>
      </div>
    </section>
  );
}
