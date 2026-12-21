// Контраст ссылок и кнопок в СВЕТЛОЙ теме: как сейчас и два варианта темнее.
// Числа посчитаны от фона сайта #fbfbff; норма для обычного текста — 4.5.
// Тёмную тему не трогаем: там orange-400 даёт 8.8.

type Look = { title: string; link: string; hover: string; border: string; caption: string; lime: string };

const LOOKS: Look[] = [
  { title: "Как сейчас", link: "text-orange-500", hover: "hover:text-orange-600", border: "border-orange-500", caption: "text-zinc-500", lime: "text-lime-600" },
  { title: "А. Чуть темнее", link: "text-orange-650", hover: "hover:text-orange-700", border: "border-orange-500", caption: "text-zinc-600", lime: "text-lime-650" },
  { title: "Б. По норме", link: "text-orange-700", hover: "hover:text-orange-800", border: "border-orange-500", caption: "text-zinc-600", lime: "text-lime-700" },
];

const CONTRAST_HEX = {
  "text-orange-500": "#ff6900", "text-orange-650": "#db4700", "text-orange-700": "#ca3500",
  "text-lime-600": "#5ea500", "text-lime-650": "#579100", "text-lime-700": "#497d00",
  "text-zinc-500": "#71717b", "text-zinc-600": "#52525c",
} as const;

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (cls: string, bg = "#fbfbff") => {
  const a = lum(CONTRAST_HEX[cls as keyof typeof CONTRAST_HEX]);
  const b = lum(bg);
  return ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(1);
};

function Score({ cls, bg }: { cls: string; bg?: string }) {
  const r = ratio(cls, bg);
  return <span className={`text-xs font-semibold ${Number(r) >= 4.5 ? "text-lime-700" : "text-red-600"}`}>{r}</span>;
}

export function ContrastSamples() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {LOOKS.map((l) => (
        <div key={l.title} className="space-y-6 rounded-3xl border border-zinc-200 bg-[#fbfbff] p-6">
          <h3 className="text-lg font-bold text-zinc-950">{l.title}</h3>
          <div className="flex items-center gap-3">
            <span className={`inline-flex h-12 cursor-pointer items-center rounded-full border-2 px-6 font-semibold transition-colors ${l.border} ${l.link} ${l.hover}`}>Order a map</span>
            <Score cls={l.link} />
          </div>
          <div className="flex items-center gap-3">
            <span className={`cursor-pointer font-semibold underline decoration-2 underline-offset-4 transition-colors ${l.link} ${l.hover}`}>Read my story</span>
            <Score cls={l.link} />
          </div>
          <p className="text-sm leading-6 text-zinc-700">
            Worked with me? <span className={`font-semibold underline decoration-2 underline-offset-4 ${l.link}`}>Leave a review on Trustpilot</span>
          </p>
          <div className="flex items-center gap-3">
            <span className={`font-semibold underline decoration-2 underline-offset-4 ${l.lime}`}>Read story</span>
            <Score cls={l.lime} />
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-zinc-100 p-4">
            <span className={`text-sm ${l.caption}`}>Follow the builds</span>
            <Score cls={l.caption} bg="#f4f4f5" />
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 items-center rounded-full bg-orange-500 px-6 font-semibold text-zinc-950">See the maps</span>
            <span className="text-xs text-zinc-600">не меняется</span>
          </div>
        </div>
      ))}
    </div>
  );
}
