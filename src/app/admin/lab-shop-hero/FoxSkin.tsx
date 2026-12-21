"use client";

import { useEffect, useRef } from "react";
import { PixelGrid } from "@/components/brand/PixelArt";

// Лиса — скин владельца, пересобранный вектором из рендера
// public/aboutme/soucampusModel.png (276×368: крупно он мылит). Лицо снято
// с рендера клетка в клетку, 8×8. Тело ниже шеи собрано по нему же, но на
// глаз: спереди часть пикселей закрыта рукой и полами пальто. Придёт сам
// файл скина (PNG 64×64) — сетки ниже заменить на точные.

const COLORS: Record<string, string> = {
  O: "#bf6f38", R: "#ae5838", M: "#8f4540", D: "#2d1a1c", K: "#201617",
  C: "#c3b487", T: "#b59675",
  n: "#17161f", N: "#1f2030", s: "#2a2d42", // пальто, его светлая сторона, рубашка
  b: "#5a2f38", B: "#6d3a40", // пояс
  p: "#a8957d", P: "#8e7c68", // брюки
};
const color = (c: string) => COLORS[c] ?? null;

const HEAD = ["OOOOOOOO", "OOOOOOOO", "ROROOROR", "DDMRRMDD", "MDKOOKDM", "MRROORRM", "TCRKDRCT", "TCCCCCCT"];
const BODY = ["nnsCCsnn", "nNsCCsNn", "nNssssNn", "nNssssNn", "nNsssNNn", "nNssssNn", "nNssssNn", "nNsssNNn", "nNBbbBNn", "nNbBBbNn", "nNppppNn", "nNpPPpNn"];
const ARM = ["nnnn", "nNNn", "nNNn", "nnNn", "nNNn", "nNNn", "nnNn", "nNNn", "nnnn", "ROOR", "OOOO", "ROOR"];
const LEGS = ["nppPPppn", "nppPPppn", "nppPPppn", "nppPPppn", ".ppPPpp.", ".ppPPpp.", ".PpPPpP.", ".ppPPpp.", ".ppPPpp.", ".PpPPpP.", ".CCTTCC.", ".CCTTCC."];

// Моргание, взмах и дыхание — только CSS. При «уменьшить движение» стоит.
const CSS = `
@keyframes fox-blink{0%,94%,100%{opacity:0}95.5%,98%{opacity:1}}
@keyframes fox-wave{0%,60%,100%{transform:rotate(-150deg)}68%,84%{transform:rotate(-172deg)}76%,92%{transform:rotate(-136deg)}}
@keyframes fox-breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(1.5%)}}
.fox-blink{animation:fox-blink 5s steps(1) infinite}
.fox-wave{animation:fox-wave 4s ease-in-out infinite;transform-origin:30% 17%;transform:rotate(-150deg)}
.fox-breathe{animation:fox-breathe 3.2s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.fox-blink,.fox-wave,.fox-breathe{animation:none}.fox-blink{opacity:0}}`;

/** Голова. Поворачивается к курсору на пару градусов, если follow. */
export function FoxHead({ className = "", follow = false }: { className?: string; follow?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!follow || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 500));
      const dy = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 400));
      el.style.transform = `perspective(600px) rotateY(${dx * 22}deg) rotateX(${-dy * 14}deg)`;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [follow]);
  return (
    <div ref={ref} className={`relative aspect-square transition-transform duration-200 ease-out ${className}`}>
      <style>{CSS}</style>
      <PixelGrid rows={HEAD} color={color} className="block h-full w-full" />
      {/* Веки: закрывают две строки глаз цветом шерсти. */}
      <svg viewBox="0 0 8 8" aria-hidden className="fox-blink absolute inset-0 h-full w-full">
        <path d="M1 4h2v1h-2zM5 4h2v1h-2z" fill={COLORS.R} />
      </svg>
    </div>
  );
}

/**
 * Фигура целиком: 16×32 клетки, как скин спереди. crop="waist" — по пояс
 * (16×20), чтобы поставить за прилавок.
 * ⚠️ Место на странице задаёт обёртка снаружи, а не className: внутри свой
 * relative, и absolute рядом с ним не сработает.
 */
export function FoxBody({ className = "", wave = true, crop }: { className?: string; wave?: boolean; crop?: "waist" }) {
  const h = crop === "waist" ? 20 : 32;
  const box = (x: number, y: number, w: number, hh: number) => ({
    left: `${(x / 16) * 100}%`, top: `${(y / h) * 100}%`, width: `${(w / 16) * 100}%`, height: `${(hh / h) * 100}%`,
  });
  return (
    <div role="img" aria-label="SouCampus, the fox from my Minecraft skin" className={`relative ${className}`} style={{ aspectRatio: `16 / ${h}` }}>
      {!crop && (
        <div className="absolute" style={box(4, 20, 8, 12)}>
          <PixelGrid rows={LEGS} color={color} className="block h-full w-full" />
        </div>
      )}
      <div className="fox-breathe absolute inset-0">
        <div className="absolute" style={box(0, 8, 4, 12)}>
          <PixelGrid rows={ARM} color={color} className="block h-full w-full" />
        </div>
        <div className={`absolute ${wave ? "fox-wave" : ""}`} style={box(12, 8, 4, 12)}>
          <PixelGrid rows={ARM} color={color} className="block h-full w-full" />
        </div>
        <div className="absolute" style={box(4, 8, 8, 12)}>
          <PixelGrid rows={BODY} color={color} className="block h-full w-full" />
        </div>
        <div className="absolute" style={box(4, 0, 8, 8)}>
          <FoxHead className="h-full w-full" />
        </div>
      </div>
    </div>
  );
}
