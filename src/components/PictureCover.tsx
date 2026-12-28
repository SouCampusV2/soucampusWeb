"use client";

import { useEffect, useRef, useState } from "react";
import { BUTTON_COLORS, BUTTON_PILL, TOGGLE_PILL_COLORS } from "@/components/Button";
import { borderColor, drawPicture, patchPixels, type Patch, type Patches } from "@/lib/picture-patches";

// Закраска надписей на картинках (28.12, просьба владельца): обвёл — кусок
// залит цветом вокруг. Нарисованное видно сразу, потому что это тот же
// drawPicture, что готовит файл для скачивания.

/** Адреса закрашенных копий для превью; нетронутые картинки — как были. */
export function usePatchedImages(images: string[], patches: Patches): string[] {
  const [ready, setReady] = useState<Record<string, string>>({});
  // Ключ из содержимого: сами объекты на каждом рендере новые.
  const key = JSON.stringify(images.filter((url) => patches[url]?.length).map((url) => [url, patches[url]]));

  useEffect(() => {
    let cancelled = false;
    const made: string[] = [];
    void (async () => {
      const next: Record<string, string> = {};
      for (const [url, list] of JSON.parse(key) as [string, Patch[]][]) {
        try {
          const canvas = await drawPicture(url, list);
          const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
          if (cancelled) return;
          if (blob) made.push((next[url] = URL.createObjectURL(blob)));
        } catch (err) {
          console.warn("Закрашенная копия не вышла:", url, err);
        }
      }
      if (!cancelled) setReady(next);
    })();
    return () => {
      cancelled = true;
      made.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [key]);

  return images.map((url) => (patches[url]?.length ? (ready[url] ?? url) : url));
}

export function PictureCover({
  images,
  patches,
  onChange,
}: {
  images: string[];
  patches: Patches;
  onChange: (url: string, next: Patch[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const url = images[index];
  if (!url) return null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Drag a box around our web address on a picture. It is painted over with the colour around it, on every site that
        bans links to ours. The picture on our site stays the same.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Picture">
        {images.map((image, i) => (
          <button
            key={image}
            type="button"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              i === index ? TOGGLE_PILL_COLORS.on : TOGGLE_PILL_COLORS.off
            }`}
          >
            {i === 0 ? "Cover" : `Picture ${i + 1}`}
            {patches[image]?.length ? " (edited)" : ""}
          </button>
        ))}
      </div>
      <Painter key={url} url={url} patches={patches[url] ?? []} onChange={(next) => onChange(url, next)} />
    </div>
  );
}

type Box = { x: number; y: number; w: number; h: number };

function Painter({ url, patches, onChange }: { url: string; patches: Patch[]; onChange: (next: Patch[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const key = JSON.stringify(patches);

  useEffect(() => {
    let cancelled = false;
    drawPicture(url, JSON.parse(key) as Patch[])
      .then((picture) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        canvas.width = picture.width;
        canvas.height = picture.height;
        canvas.getContext("2d")?.drawImage(picture, 0, 0);
        setState("ready");
      })
      .catch(() => !cancelled && setState("failed"));
    return () => {
      cancelled = true;
    };
  }, [url, key]);

  const point = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const part = (value: number) => Math.min(1, Math.max(0, value));
    return { x: part((event.clientX - rect.left) / rect.width), y: part((event.clientY - rect.top) / rect.height) };
  };

  function finish() {
    start.current = null;
    setBox(null);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    // Случайный щелчок — не выделение.
    if (!canvas || !ctx || !box || box.w < 0.005 || box.h < 0.005) return;
    const at = patchPixels(box, canvas.width, canvas.height);
    const { data } = ctx.getImageData(at.left, at.top, at.width, at.height);
    onChange([...patches, { ...box, color: borderColor(data, at.width, at.height) }]);
  }

  return (
    <div className="space-y-3">
      <div
        onPointerDown={(event) => {
          if (state !== "ready") return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = point(event);
        }}
        onPointerMove={(event) => {
          const from = start.current;
          if (!from) return;
          const to = point(event);
          setBox({ x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y) });
        }}
        onPointerUp={finish}
        onPointerCancel={() => {
          start.current = null;
          setBox(null);
        }}
        className="relative cursor-crosshair touch-none select-none overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900"
      >
        <canvas ref={canvasRef} role="img" aria-label="Picture to edit" className="block w-full" />
        {box && (
          <div
            aria-hidden
            className="pointer-events-none absolute border-2 border-orange-500 bg-orange-500/20"
            style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
          />
        )}
      </div>
      {state === "failed" && <p className="text-sm text-red-600 dark:text-red-400">Couldn&apos;t load this picture. Reload the page.</p>}
      {patches.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onChange(patches.slice(0, -1))} className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
            Undo
          </button>
          {patches.length > 1 && (
            <button type="button" onClick={() => onChange([])} className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
