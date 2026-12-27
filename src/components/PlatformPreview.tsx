import type { ReactNode } from "react";
import { ZoomImage } from "@/components/ZoomImage";
import { PLATFORMS, type Listing, type PlatformKey } from "@/lib/crosspost";

// Примерный вид поста на площадке (28.12, просьба владельца: «не понимаю,
// что куда постится»). Точны текст, порядок и картинки; шрифты и рамка —
// наши, приблизительные.
//
// ⚠️ Чужие цвета здесь намеренно, как в DiscordPreview: превью похоже на
// площадку, а не на наш сайт. Поэтому без dark:-вариантов.

const THEMES: Record<PlatformKey, { bar: string; page: string; card: string; muted: string; link: string }> = {
  pmc: { bar: "bg-[#3b6e22] text-white", page: "bg-[#ececec] text-[#333]", card: "bg-white", muted: "text-[#6b6b6b]", link: "text-[#2f6fb0]" },
  bbb: { bar: "bg-[#12161d] text-white", page: "bg-[#1b212b] text-[#d5dbe5]", card: "bg-[#232b37]", muted: "text-[#94a0b3]", link: "text-[#5fa8f5]" },
  mcmodels: { bar: "bg-[#111] text-white", page: "bg-[#191919] text-[#ddd]", card: "bg-[#242424]", muted: "text-[#9a9a9a]", link: "text-[#8ab4f8]" },
  chunkfactory: { bar: "bg-[#141414] text-white", page: "bg-[#f0f0f0] text-[#222]", card: "bg-white", muted: "text-[#707070]", link: "text-[#2b86b3]" },
};

const TAG = /(\[\/?(?:b|i|s|quote|list|url|img)(?:=[^\]]*)?\]|\[\*\])/i;

type Open = { tag: string; attr: string; raw: string; children: ReactNode[] };

/** BBCode → React. Незнакомый или незакрытый тег виден текстом, как ошибка. */
export function renderBBCode(source: string, linkClass: string): ReactNode[] {
  let key = 0;
  const root: Open = { tag: "", attr: "", raw: "", children: [] };
  const stack: Open[] = [root];
  const top = () => stack[stack.length - 1];
  let afterBlock = false;

  const close = () => {
    const node = stack.pop()!;
    const k = key++;
    const inside = node.children;
    const text = inside.filter((c) => typeof c === "string").join("");
    let made: ReactNode;
    if (node.tag === "b") made = <strong key={k}>{inside}</strong>;
    else if (node.tag === "i") made = <em key={k}>{inside}</em>;
    else if (node.tag === "s") made = <s key={k}>{inside}</s>;
    else if (node.tag === "quote") made = <blockquote key={k} className="border-l-4 border-current/30 pl-3">{inside}</blockquote>;
    else if (node.tag === "*") made = <li key={k}>{inside.map((c, i) => (i === inside.length - 1 && typeof c === "string" ? c.trimEnd() : c))}</li>;
    else if (node.tag === "list") {
      made = node.attr ? (
        <ol key={k} className="list-decimal space-y-1 pl-6">{inside}</ol>
      ) : (
        <ul key={k} className="list-disc space-y-1 pl-6">{inside}</ul>
      );
    } else if (node.tag === "img") {
      // eslint-disable-next-line @next/next/no-img-element -- картинка по адресу, как на площадке
      made = <img key={k} src={text.trim()} alt="" className="max-w-full rounded" />;
    } else {
      const href = node.attr || text.trim();
      made = /^https?:\/\//i.test(href) ? (
        <a key={k} href={href} target="_blank" rel="noopener noreferrer" className={`underline ${linkClass}`}>{inside}</a>
      ) : (
        <span key={k}>{inside}</span>
      );
    }
    top().children.push(made);
    afterBlock = node.tag === "list" || node.tag === "quote";
  };

  for (const part of source.split(TAG)) {
    if (!part) continue;
    const match = /^\[(\/?)([a-z]+|\*)(?:=([^\]]*))?\]$/i.exec(part);
    const tag = match?.[2].toLowerCase();
    if (match && tag === "*") {
      if (top().tag === "*") close();
      if (top().tag === "list") stack.push({ tag: "*", attr: "", raw: part, children: [] });
      else top().children.push(part);
    } else if (match && tag && match[1]) {
      if (tag === "list" && top().tag === "*") close();
      if (top().tag === tag) close();
      else top().children.push(part);
    } else if (match && tag) {
      stack.push({ tag, attr: match[3] ?? "", raw: part, children: [] });
    } else {
      // Перенос сразу после списка уже нарисован самим списком.
      const text: string = afterBlock ? part.replace(/^\n/, "") : part;
      afterBlock = false;
      if (top().tag === "list" && !text.trim()) continue;
      top().children.push(text);
    }
  }
  while (stack.length > 1) {
    const { raw, children } = stack.pop()!;
    top().children.push(raw, ...children);
  }
  return root.children.map((child, i) => (typeof child === "string" ? <span key={`t${i}`}>{child}</span> : child));
}

export function PlatformPreview({
  platform,
  listing,
  images,
}: {
  platform: PlatformKey;
  listing: Listing;
  images: string[];
}) {
  const theme = THEMES[platform];
  const { label, format } = PLATFORMS[platform];
  const [cover, ...rest] = images;
  return (
    <div className={`overflow-hidden rounded-2xl text-[15px] leading-relaxed ${theme.page}`}>
      <div className={`px-5 py-3 text-sm font-semibold ${theme.bar}`}>{label}</div>
      <div className="space-y-4 p-4 sm:p-5">
        <div>
          <p className="break-words text-2xl font-bold leading-tight">{listing.title}</p>
          {listing.summary && <p className={`mt-1 ${theme.muted}`}>{listing.summary}</p>}
        </div>
        {cover && (
          <div className="space-y-2">
            {/* BuiltByBit режет обложку 2:1 — показываем, что останется. */}
            <ZoomImage
              images={images}
              title={listing.title}
              className={`w-full rounded-lg ${platform === "bbb" ? "aspect-[2/1]" : "aspect-video"}`}
            />
            {rest.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {rest.map((url, i) => (
                  <ZoomImage key={url} images={images} index={i + 1} title={listing.title} className="aspect-video w-full rounded" />
                ))}
              </div>
            )}
          </div>
        )}
        <div className={`whitespace-pre-wrap break-words rounded-lg p-4 ${theme.card}`}>
          {format === "bbcode" ? renderBBCode(listing.body, theme.link) : listing.body}
        </div>
      </div>
    </div>
  );
}
