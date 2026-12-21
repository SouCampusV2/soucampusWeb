"use client";

import { useState, type MouseEvent } from "react";
import { Lightbox } from "@/components/Lightbox";

// Готовый HTML описания, картинки которого открываются во весь экран
// (модерация, 22.12). Внутрь HTML кнопку не вставить, поэтому нажатие
// ловит обёртка и смотрит, попали ли в <img>.
//
// ⚠️ safeHtml — только результат sanitizeDescription. Чистит сервер, здесь
// строка вставляется как есть.
export function ZoomableHtml({
  safeHtml,
  title,
  className = "",
}: {
  safeHtml: string;
  title: string;
  className?: string;
}) {
  const [view, setView] = useState<{ images: string[]; index: number } | null>(null);

  function onClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof HTMLImageElement)) return;
    // Картинка-ссылка: и здесь важнее рассмотреть фото, а не уйти со страницы.
    event.preventDefault();
    const all = Array.from(event.currentTarget.querySelectorAll("img"));
    setView({ images: all.map((img) => img.src), index: all.indexOf(target) });
  }

  return (
    <>
      <div
        className={`${className} [&_img]:cursor-zoom-in`}
        onClick={onClick}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
      <Lightbox
        images={view?.images ?? []}
        title={title}
        index={view?.index ?? null}
        onChange={(index) => setView((v) => (v && index !== null ? { ...v, index } : null))}
      />
    </>
  );
}
