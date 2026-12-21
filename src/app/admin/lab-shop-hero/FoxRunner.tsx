"use client";

import { useEffect, useRef, useState } from "react";
import { Jersey_10 } from "next/font/google";
import { REST, TOP_SHARE, VIEW, createFox, type FoxRenderer, type Pose } from "./fox-engine";

// Лиса, которая живёт на нижней кромке блока: гуляет, бегает, прыгает, машет,
// приседает, говорит. Голова следит за курсором, по клику на пол она бежит
// туда, по клику на неё — отвечает.
//
// Украшение: для читалки скрыта, фокус не забирает. При «уменьшить движение»
// стоит на месте. Вне экрана и в фоновой вкладке не рисуется вовсе.

const pixelFont = Jersey_10({ weight: "400", subsets: ["latin"] });

type Act = "idle" | "walk" | "run" | "jump" | "wave" | "sneak" | "sit" | "party" | "hurt";
const LABEL = `${pixelFont.className} block w-max max-w-[15rem] bg-black/55 px-2 text-center leading-tight text-white`;
const OUCH = ["Ouch!", "Hey, that tickles!", "Careful, I'm fragile!"];
const WALK = 60;
const RUN = 210;
const GRAVITY = 1150;

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Props = {
  /** Что лиса говорит сама, по очереди. */
  lines: string[];
  /** Высота самой лисы в пикселях. */
  size?: number;
  /** Экскурсия: через сколько секунд убегать за край. Вернувшись с другой
   *  стороны, лиса говорит lines[новый номер]. */
  tourEvery?: number;
  onTour?: (next: number) => void;
  className?: string;
};

export function FoxRunner({ lines, size = 112, tourEvery, onTour, className = "" }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const [say, setSay] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const tourRef = useRef(onTour);
  useEffect(() => {
    tourRef.current = onTour;
  });

  const unit = size / (TOP_SHARE * VIEW.h - VIEW.ground);
  const width = Math.round(VIEW.w * unit);
  const height = Math.round(VIEW.h * unit);
  const script = lines.join("\n");

  useEffect(() => {
    const zone = area.current;
    const el = body.current;
    const canvas = canvasRef.current;
    if (!zone || !el || !canvas) return;
    const texts = script.split("\n");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let fox: FoxRenderer | null = null;
    let frame = 0;
    let last = 0;
    let seen = false;
    let gone = false;

    let x = calm ? zone.clientWidth * 0.5 : -width;
    let y = 0;
    let vy = 0;
    let act: Act = calm ? "idle" : "run";
    let left = 2; // сколько секунд осталось текущему действию
    let goal = zone.clientWidth * 0.35;
    let time = 0;
    let stride = 0;
    let dir = 1;
    let hurt = 0;
    let line = 0;
    let quiet = calm ? 0 : 1.6; // пауза до следующей реплики
    let talk = 0;
    let tour = tourEvery ?? Infinity;
    let leaving = false;
    let mouse: { x: number; y: number } | null = null;
    const pose: Pose = { ...REST };

    const speak = (text: string, seconds = 3.6) => {
      setSay(text);
      talk = seconds;
      quiet = seconds + 5 + Math.random() * 4;
    };
    const goTo = (target: number, how: "walk" | "run") => {
      const edge = Math.min(width / 2, zone.clientWidth / 2);
      goal = clamp(target, edge, zone.clientWidth - edge);
      act = how;
    };
    const next = () => {
      const roll = Math.random();
      if (roll < 0.42) return goTo(Math.random() * zone.clientWidth, roll < 0.16 ? "run" : "walk");
      act = roll < 0.62 ? "idle" : pick(["wave", "jump", "sneak", "sit", "party"] as const);
      left = { idle: 2.2, wave: 1.7, jump: 0.7, sneak: 1.5, sit: 3.5, party: 2 }[act as "idle"];
      if (act === "jump") vy = 380;
    };

    const target = (): Pose => {
      const p: Pose = { ...REST };
      const breath = Math.sin(time * 2.2) * 0.035;
      p.armRz += breath + 0.03;
      p.armLz += breath + 0.03;
      p.yaw = dir * 0.42;
      if (act === "walk" || act === "run") {
        const power = act === "run" ? 1.05 : 0.6;
        const swing = Math.sin(stride) * power;
        Object.assign(p, { yaw: dir * 1.02, legR: swing, legL: -swing, armR: -swing, armL: swing });
        p.lean = act === "run" ? 0.16 : 0.02;
      }
      if (act === "wave") {
        p.yaw = 0.1;
        p.armRz = 2.5 + Math.sin(time * 13) * 0.32;
      }
      if (act === "sneak") p.crouch = Math.sin(time * 15) > 0 ? 1 : 0;
      if (act === "sit") p.sit = 1;
      if (act === "party") {
        p.yaw = Math.sin(time * 5) * 0.7;
        p.armRz = p.armLz = 2.6 + Math.sin(time * 14) * 0.25;
      }
      if (act === "hurt") p.armRz = p.armLz = 0.9;
      if (y > 0 && act !== "party" && act !== "hurt") {
        p.legR = -0.55;
        p.legL = 0.45;
        p.armRz = p.armLz = 0.7;
      }
      if (mouse) {
        // Смотрит на курсор, но шею не сворачивает.
        p.headYaw = clamp(Math.atan2(mouse.x - x, 190) - p.yaw, -1.1, 1.1);
        p.headPitch = clamp(-Math.atan2(mouse.y - y - size * 0.75, 260), -0.6, 0.45);
      } else if (act === "idle" || act === "sit") {
        p.headYaw = Math.sin(time * 0.9) * 0.45;
      }
      return p;
    };

    const step = (dt: number) => {
      time += dt;
      const w = zone.clientWidth;
      if (act === "walk" || act === "run") {
        const speed = act === "run" ? RUN : WALK;
        stride += dt * (act === "run" ? 15 : 8.5);
        dir = goal >= x ? 1 : -1;
        x += dir * speed * dt;
        // На бегу иногда подпрыгивает, как в игре.
        if (act === "run" && y === 0 && Math.random() < dt * 0.9) vy = 330;
        if (Math.abs(goal - x) < speed * dt * 1.5) {
          if (leaving) {
            // Скрылась за правым краем: сменить кадр и вбежать слева.
            leaving = false;
            line = (line + 1) % texts.length;
            tourRef.current?.(line);
            x = -width * 0.6;
            goal = w * (0.25 + Math.random() * 0.4);
            tour = tourEvery ?? Infinity;
            quiet = 1.3;
          } else {
            act = "idle";
            left = 0.9;
          }
        }
      } else {
        left -= dt;
        if (act === "party" && y === 0) vy = 260;
        if (left <= 0) {
          if (act === "hurt") goTo(x < w / 2 ? w * 0.8 : w * 0.2, "run");
          else if (tour <= 0) {
            leaving = true;
            act = "run";
            goal = w + width * 0.6;
          } else next();
        }
      }
      tour -= dt;
      if (vy !== 0 || y > 0) {
        y += vy * dt;
        vy -= GRAVITY * dt;
        if (y <= 0) y = vy = 0;
      }
      hurt = Math.max(0, hurt - dt * 2.6);

      if (talk > 0 && (talk -= dt) <= 0) setSay(null);
      if (!leaving && (quiet -= dt) <= 0) {
        // В экскурсии реплика привязана к кадру, без неё — по кругу.
        speak(texts[line % texts.length]);
        if (tourEvery) quiet = Infinity;
        else line++;
      }
    };

    const paint = (dt: number) => {
      const to = target();
      const ease = calm ? 1 : 1 - Math.exp(-dt * (act === "sneak" ? 34 : 16));
      for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (to[key] - pose[key]) * ease;
      fox?.draw(pose, hurt);
      el.style.transform = `translate3d(${(x - width / 2).toFixed(1)}px, ${(-y).toFixed(1)}px, 0)`;
      if (bubble.current) {
        // Реплика не вылезает за край блока, даже когда лиса у самого края.
        const half = bubble.current.offsetWidth / 2 + 8;
        const safe = zone.clientWidth > half * 2 ? clamp(x, half, zone.clientWidth - half) : x;
        bubble.current.style.transform = `translateX(${(safe - x).toFixed(1)}px)`;
      }
    };

    const tick = (now: number) => {
      // Не меньше нуля: время первого кадра бывает раньше performance.now(),
      // и отрицательный шаг «красил» лису без удара.
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      step(dt);
      paint(dt);
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!fox || !seen || document.hidden) return;
      if (calm) {
        speak(texts[0]);
        paint(1);
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const at = (e: PointerEvent) => {
      const box = zone.getBoundingClientRect();
      return { x: e.clientX - box.left, y: box.bottom - e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouse = at(e);
    };
    const onLeave = () => {
      mouse = null;
    };
    // Клик слушаем на родителе: лиса лежит поверх него слоем, который сам
    // нажатия не ловит, иначе перекрыл бы кнопки.
    const host = zone.parentElement;
    const onClick = (e: MouseEvent) => {
      if (leaving || (e.target as Element).closest("a, button, input")) return;
      const p = at(e as PointerEvent);
      if (Math.abs(p.x - x) < size * 0.4 && p.y > y && p.y < y + size * 1.05) {
        act = "hurt";
        left = 0.55;
        hurt = 1;
        vy = 250;
        speak(pick(OUCH), 1.8);
        if (tourEvery) quiet = Infinity;
      } else goTo(p.x, "run");
    };

    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      sync();
    });
    const skin = new Image();
    skin.onload = () => {
      if (gone) return;
      fox = createFox(canvas, skin);
      if (!fox) return;
      setReady(true);
      watch.observe(zone);
    };
    skin.src = "/brand/fox-skin.png";
    document.addEventListener("visibilitychange", sync);
    if (!calm) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      host?.addEventListener("click", onClick);
    }
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      host?.removeEventListener("click", onClick);
      fox?.dispose();
    };
  }, [script, size, width, tourEvery]);

  return (
    <div ref={area} aria-hidden className={`pointer-events-none absolute inset-0 select-none overflow-x-clip ${className}`}>
      <div ref={body} className={`absolute left-0 will-change-transform ${ready ? "" : "invisible"}`} style={{ width, bottom: -(VIEW.ground * unit) + 2 }}>
        <div className="absolute inset-x-0 flex flex-col items-center gap-1" style={{ bottom: Math.round(height * TOP_SHARE) + 8 }}>
          {say && <span ref={bubble} className={`${LABEL} text-xl`}>{say}</span>}
          <span className={`${LABEL} text-lg`}>SouCampus</span>
        </div>
        <canvas ref={canvasRef} width={width * 2} height={height * 2} style={{ width, height }} className="block" />
      </div>
    </div>
  );
}
