"use client";

import { useState, type ReactNode } from "react";
import { Lightbox } from "@/components/Lightbox";

// Миниатюра, которая по нажатию открывается во весь экран (22.12, просьба
// владельца: в админке — все фото). Сам разворот — общий Lightbox; здесь
// только кнопка и состояние «открыто», чтобы серверная страница могла
// поставить такую картинку, не становясь клиентской.
export function ZoomImage({
  images,
  index = 0,
  title,
  className = "",
  children,
}: {
  /** Все кадры, между которыми можно листать. */
  images: string[];
  /** Какой из них показан на миниатюре. */
  index?: number;
  title: string;
  /** Размер и скругление миниатюры. */
  className?: string;
  /** Своя картинка вместо обычной <img> — например next/image с fill. */
  children?: ReactNode;
}) {
  const [openAt, setOpenAt] = useState<number | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenAt(index)}
        aria-label={`Open ${title} full screen`}
        className={`relative block shrink-0 cursor-zoom-in overflow-hidden ${className}`}
      >
        {children ?? (
          // eslint-disable-next-line @next/next/no-img-element -- адрес бывает внешним
          <img src={images[index]} alt="" className="h-full w-full object-cover" />
        )}
      </button>
      <Lightbox images={images} title={title} index={openAt} onChange={setOpenAt} />
    </>
  );
}
