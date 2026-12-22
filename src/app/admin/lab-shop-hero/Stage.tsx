"use client";

import { useEffect, useRef, useState } from "react";
import { getImageProps } from "next/image";
import localFont from "next/font/local";
import type { Product } from "@/lib/products";
import { IDENTITY, clamp, type Vec3 } from "./engine/math";
import { createRenderer } from "./engine/renderer";
import { FOX_TOP, createFox } from "./engine/fox";
import { createBrain, type Brain } from "./engine/brain";
import { hearts as createHearts, type Scene } from "./scenes/shared";
import { createMarket } from "./scenes/market";
import { createWall } from "./scenes/wall";
import { createDesk } from "./scenes/desk";

// Сцена на странице: холст, лиса с репликами и настоящие кнопки поверх карт.
// Сцена — украшение и скрыта от читалки, а кнопки доступны с клавиатуры.
// Вне экрана и в фоновой вкладке не рисуется. При «уменьшить движение» —
// один неподвижный кадр. Нет WebGL2 — ready не наступит, видно обычное фото.

export const pixelFont = localFont({ src: "./fonts/SouPixel.woff2", display: "swap" });

const SCENES = { market: createMarket, wall: createWall, desk: createDesk };
export type SceneName = keyof typeof SCENES;

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = src;
  });
/** Адрес через оптимизатор Next: свой домен, нужный размер. */
const sized = (src: string, width: number) => getImageProps({ src, alt: "", width, height: Math.round((width * 9) / 16), quality: 90 }).props.src;

const LABEL = `${pixelFont.className} block w-max max-w-[15rem] text-center leading-tight text-white`;

type Props = {
  scene: SceneName;
  maps: Product[];
  selected: number;
  onSelect: (n: number) => void;
  lines: string[];
  className?: string;
};

export function Stage({ scene: name, maps, selected, onSelect, lines, className = "" }: Props) {
  const zone = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const spots = useRef<(HTMLButtonElement | null)[]>([]);
  const [say, setSay] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const live = useRef({ selected, hover: -1, choose: null as null | ((n: number) => void) });
  const script = lines.join("\n");
  const pictures = maps.map((m) => m.image).join("\n");
  const titles = maps.map((m) => m.title).join("\n");

  useEffect(() => {
    if (live.current.selected === selected) return;
    live.current.selected = selected;
    live.current.choose?.(selected);
  }, [selected]);

  useEffect(() => {
    const box = zone.current, canvas = canvasRef.current;
    if (!box || !canvas) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const names = titles.split("\n");
    let gone = false, seen = false, started = false, frame = 0, last = 0, time = 0;
    let night = document.documentElement.classList.contains("dark") ? 1 : 0;
    let mouse: { x: number; y: number } | null = null;
    const drift: [number, number] = [0, 0];
    let quality = Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2);
    let slow = 0;
    let paint: ((dt: number) => void) | null = null;
    let brain: Brain | null = null;
    let scene: Scene | null = null;
    let said: string | null = null;
    /** Точка сцены → доли холста. Появляется вместе с рендером. */
    let project: ((p: Vec3) => [number, number]) | null = null;
    let cleanup = () => {};

    /** Панель слева: сцена сдвинута, реплики под панель не заходят. */
    const beside = window.matchMedia("(min-width: 1024px)");
    let bound = 8;
    const fit = () => {
      const panel = box.parentElement?.querySelector("[data-panel]");
      bound = beside.matches && panel ? panel.getBoundingClientRect().right - box.getBoundingClientRect().left + 8 : 8;
      canvas.width = Math.max(1, Math.round(box.clientWidth * quality));
      canvas.height = Math.max(1, Math.round(box.clientHeight * quality));
    };

    const start = async () => {
      const [skin, ...photos] = await Promise.all([
        load("/brand/fox-skin.png"),
        ...pictures.split("\n").map((src) => load(sized(src, name === "wall" ? 1920 : 828)).catch(() => null)),
      ]);
      // Стене без фото показывать нечего; лавка и стол обойдутся пустой рамкой.
      if (gone || (name === "wall" && photos.includes(null))) return;
      const r = createRenderer(canvas);
      if (!r) return;
      const fox = createFox(r, skin);
      const love = createHearts(r);
      const world = SCENES[name]({ r, photos: photos.map((p) => p && r.texture(p)), fox });
      scene = world;
      project = r.project;
      const aspect = () => canvas.width / canvas.height;
      const mind = createBrain({ lines: script.split("\n"), calm, range: () => world.range(aspect(), beside.matches) });
      brain = mind;
      live.current.choose = (n) => {
        const spot = world.standBy(n);
        mind.show(spot.x, spot.side, names[n] ? `${names[n]}!` : undefined);
        if (calm) {
          for (let i = 0; i < 40; i++) paint?.(0.05);
        }
      };
      fit();
      if (calm) mind.still(world.range(aspect(), beside.matches)[1] * 0.35);

      paint = (dt) => {
        time += dt;
        const dark = document.documentElement.classList.contains("dark") ? 1 : 0;
        night += (dark - night) * (calm ? 1 : Math.min(1, dt * 3.2));
        if (Math.abs(dark - night) < 0.002) night = dark;
        for (const [k, to] of [[0, mouse ? mouse.x * 2 - 1 : 0], [1, mouse ? mouse.y * 2 - 1 : 0]]) drift[k] += (to - drift[k]) * Math.min(1, dt * 3);

        const chest = world.foxAt(mind.x, mind.y + 20);
        const eye = r.project(chest);
        const gaze = mouse ? { yaw: clamp((mouse.x - eye[0]) * aspect() * 2.2, -1.2, 1.2), pitch: clamp((mouse.y - eye[1]) * 1.3, -0.6, 0.4) } : null;
        if (!calm) mind.step(dt, gaze);

        r.render(world.frame({
          time, dt, aspect: aspect(), wide: beside.matches, night, selected: live.current.selected, hover: live.current.hover, mouse, drift,
          foxDraws: (at, size, tilt) => {
            const p = at(mind.x, mind.y);
            return [...fox(mind.pose, mind.mood, p, size, tilt), ...love([p[0], p[1] + FOX_TOP, p[2] + 2], mind.hearts, IDENTITY)];
          },
        }));

        // Подписи и кнопки едут за точками сцены.
        const w = box.clientWidth, h = box.clientHeight;
        if (tag.current) {
          const [x, y] = r.project(world.foxAt(mind.x, mind.y + FOX_TOP * world.foxSize + 1));
          tag.current.style.transform = `translate3d(${(x * w).toFixed(1)}px, ${(y * h).toFixed(1)}px, 0)`;
          if (bubble.current) {
            // Реплика сбоку от головы: над головой она закрывала бы карты.
            const [, low] = r.project(world.foxAt(mind.x, mind.y));
            const tall = (low - y) * h, wide = bubble.current.offsetWidth, gap = tall * 0.26 + 8;
            const right = x * w + gap + wide < w - 8, left = x * w - gap - wide > bound;
            const side = mind.talkSide > 0 ? right || !left : !left && right;
            // Не влезает ни туда, ни сюда — тогда над именем, но в пределах сцены.
            const over = !right && !left;
            const dx = over ? clamp(x * w - wide / 2, bound, w - wide - 8) - x * w : side ? gap : -gap - wide;
            bubble.current.style.transform = `translate(${dx.toFixed(1)}px, ${(over ? -bubble.current.offsetHeight - 28 : tall * 0.2).toFixed(1)}px)`;
          }
        }
        spots.current.forEach((el, n) => {
          const corners = el && world.corners(n);
          if (!el || !corners?.length) return;
          const pts = corners.map((c) => r.project(c));
          const xs = pts.map((p) => p[0] * w), ys = pts.map((p) => p[1] * h);
          const x = Math.min(...xs), y = Math.min(...ys);
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          el.style.width = `${(Math.max(...xs) - x).toFixed(1)}px`;
          el.style.height = `${(Math.max(...ys) - y).toFixed(1)}px`;
        });
        if (mind.say !== said) {
          setSay((said = mind.say));
          // Стоячей сцене нужен ещё один кадр: реплика появится только теперь.
          if (calm) requestAnimationFrame(() => !gone && paint?.(0.001));
        }
      };
      cleanup = () => r.dispose();
      paint(0.001);
      setReady(true);
      sync();
    };

    const tick = (now: number) => {
      const ms = now - last;
      last = now;
      paint?.(clamp(ms / 1000, 0, 0.05));
      // Слабый компьютер: кадры долгие — рисуем мельче, а не реже.
      slow = ms > 26 && ms < 400 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && quality > 0.8) {
        quality = Math.max(0.75, quality * 0.78);
        slow = 0;
        fit();
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!paint || !seen || document.hidden) return;
      if (calm) return paint(1);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = box.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      mouse = x > -0.1 && x < 1.1 && y > -0.2 && y < 1.2 ? { x, y } : null;
    };
    // Слушаем родителя: текст лежит поверх сцены, а нажать можно и рядом с ним.
    const host = box.parentElement;
    const onClick = (e: MouseEvent) => {
      if (!brain || !scene || calm || (e.target as Element).closest("a, button, input, [data-panel]")) return;
      const b = box.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      const r = project;
      if (!r) return;
      const feet = r(scene.foxAt(brain.x, brain.y)), head = r(scene.foxAt(brain.x, brain.y + FOX_TOP));
      const tall = Math.abs(feet[1] - head[1]);
      if (Math.abs(x - head[0]) * b.width < tall * b.height * 0.42 && y > Math.min(head[1], feet[1]) && y < Math.max(head[1], feet[1])) brain.pet();
      else {
        // Линия, по которой бегает лиса, на экране прямая — обратный ход по двум точкам.
        const a = r(scene.foxAt(-100, 0))[0], c = r(scene.foxAt(100, 0))[0];
        brain.run(-100 + ((x - a) / (c - a)) * 200);
      }
    };
    const size = new ResizeObserver(() => {
      if (!paint) return;
      fit();
      paint(calm ? 1 : 0.001);
    });
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen && !started) {
        started = true;
        // Не загрузилась картинка — остаётся обычное фото под холстом.
        start().catch(() => {});
      }
      sync();
    }, { rootMargin: "120px" });
    watch.observe(box);
    size.observe(box);
    const theme = new MutationObserver(() => calm && paint?.(1));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", sync);
    if (!calm) window.addEventListener("pointermove", onMove, { passive: true });
    host?.addEventListener("click", onClick);
    const state = live.current;
    return () => {
      gone = true;
      state.choose = null;
      cancelAnimationFrame(frame);
      watch.disconnect();
      size.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
      host?.removeEventListener("click", onClick);
      cleanup();
    };
  }, [name, script, pictures, titles]);

  return (
    <div ref={zone} className={`absolute inset-0 select-none overflow-hidden ${className}`}>
      <canvas ref={canvasRef} aria-hidden className={`block size-full transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
      {ready && name !== "wall" && maps.map((m, n) => (
        <button
          key={m.id} type="button" aria-label={`Show ${m.title}`} aria-pressed={n === selected}
          ref={(el) => { spots.current[n] = el; }}
          onClick={() => onSelect(n)}
          onPointerEnter={() => { live.current.hover = n; }} onPointerLeave={() => { live.current.hover = -1; }}
          onFocus={() => { live.current.hover = n; }} onBlur={() => { live.current.hover = -1; }}
          className="absolute left-0 top-0 cursor-pointer rounded-sm outline-offset-4 focus-visible:outline-3 focus-visible:outline-orange-500"
        />
      ))}
      <div ref={tag} aria-hidden className={`pointer-events-none absolute left-0 top-0 ${ready ? "" : "invisible"}`}>
        <span className={`${LABEL} absolute bottom-0 left-0 -translate-x-1/2 bg-zinc-950/45 px-1.5 py-1 text-sm`}>SouCampus</span>
        {say && <span ref={bubble} className={`${LABEL} absolute left-0 top-0 bg-zinc-950/80 px-3 py-2 text-base max-sm:max-w-[7.5rem] max-sm:px-2 max-sm:text-sm`}>{say}</span>}
      </div>
    </div>
  );
}
