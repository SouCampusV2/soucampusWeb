"use client";

import { useEffect, useRef } from "react";
import { noise, type Block } from "./voxels";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Рисует блоки сверху-сбоку. t — секунды от начала сборки, Infinity — готово. */
function paint(canvas: HTMLCanvasElement, blocks: Block[], t: number, night: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio);
  const width = canvas.clientWidth * dpr;
  const height = canvas.clientHeight * dpr;
  if (canvas.width !== Math.round(width)) canvas.width = Math.round(width);
  if (canvas.height !== Math.round(height)) canvas.height = Math.round(height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const taken = new Set(blocks.map((b) => `${b.x},${b.y},${b.z}`));
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y, z } of blocks) {
    x0 = Math.min(x0, x - y - 1);
    x1 = Math.max(x1, x - y + 1);
    y0 = Math.min(y0, (x + y) / 2 - z * 1.1 - 0.5);
    y1 = Math.max(y1, (x + y) / 2 - z * 1.1 + 1.7);
  }
  const s = Math.min(width / (x1 - x0), height / (y1 - y0)) * 0.92;
  const ox = width / 2 - ((x0 + x1) / 2) * s;
  const oy = height / 2 - ((y0 + y1) / 2) * s;
  const low = Math.min(...blocks.map((b) => b.z));

  for (const { x, y, z, color, glow } of blocks) {
    const local = Math.min(1, Math.max(0, (t - (z - low) * 0.07 - noise(x, y, z) * 0.35) / 0.45));
    if (local <= 0) continue;
    const drop = (1 - local) ** 3 * 5;
    const px = ox + (x - y) * s;
    const py = oy + ((x + y) / 2 - (z + drop) * 1.1) * s;
    const jitter = 0.95 + noise(x, y, z + 9) * 0.1;
    const base = rgb(color).map((c, i) => c * jitter * (night && !glow ? [0.3, 0.36, 0.62][i] : 1));
    const face = (k: number, points: number[][]) => {
      ctx.fillStyle = `rgb(${base.map((c) => Math.min(255, Math.round(c * k))).join(",")})`;
      ctx.beginPath();
      points.forEach(([a, b], i) => ctx[i ? "lineTo" : "moveTo"](px + a * s, py + b * s));
      ctx.closePath();
      ctx.fill();
      // Тонкая обводка своим цветом закрывает щели между гранями.
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = dpr * 0.5;
      ctx.stroke();
    };
    ctx.globalAlpha = Math.min(1, local * 2);
    face(glow ? 1 : 0.84, [[-1, 0], [0, 0.5], [0, 1.6], [-1, 1.1]]);
    face(glow ? 0.94 : 0.66, [[1, 0], [0, 0.5], [0, 1.6], [1, 1.1]]);
    face(1.08, [[0, -0.5], [1, 0], [0, 0.5], [-1, 0]]);
    // Светлая кромка там, где у блока открытый край.
    ctx.strokeStyle = night ? "rgba(170,190,255,0.35)" : "rgba(255,255,255,0.55)";
    ctx.lineWidth = Math.max(dpr * 0.8, s * 0.07);
    ctx.beginPath();
    if (!taken.has(`${x},${y + 1},${z}`)) {
      ctx.moveTo(px - s, py);
      ctx.lineTo(px, py + s / 2);
    }
    if (!taken.has(`${x + 1},${y},${z}`)) {
      ctx.moveTo(px, py + s / 2);
      ctx.lineTo(px + s, py);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (!night) return;
  ctx.globalCompositeOperation = "lighter";
  for (const { x, y, z } of blocks.filter((b) => b.glow)) {
    const px = ox + (x - y) * s;
    const py = oy + ((x + y) / 2 - z * 1.1 + 0.5) * s;
    const g = ctx.createRadialGradient(px, py, 0, px, py, s * 3.6);
    g.addColorStop(0, "rgba(255,176,60,0.5)");
    g.addColorStop(1, "rgba(255,140,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(px - s * 5, py - s * 5, s * 10, s * 10);
  }
  ctx.globalCompositeOperation = "source-over";
}

/** Сборка начинается, когда постройка видна; новые blocks или run — заново. */
export function IsoCanvas({ blocks, night = false, run = 0, className = "" }: { blocks: Block[]; night?: boolean; run?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ night, t: 0 });

  useEffect(() => {
    latest.current.night = night;
    if (ref.current && latest.current.t === Infinity) paint(ref.current, blocks, Infinity, night);
  }, [night, blocks]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const state = latest.current;
    state.t = 0;
    let frame = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = (now - start) / 1000;
          state.t = still || t > 3 ? Infinity : t;
          paint(canvas, blocks, state.t, state.night);
          if (state.t !== Infinity) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );
    seen.observe(canvas);
    const resize = new ResizeObserver(() => state.t === Infinity && paint(canvas, blocks, Infinity, state.night));
    resize.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      resize.disconnect();
    };
  }, [blocks, run]);

  return <canvas ref={ref} aria-hidden className={`block ${className}`} />;
}
