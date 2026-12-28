import Image from "next/image";
import Link from "next/link";
import { pixel } from "./font";
import { mapHref } from "./ui";
import type { ShopMap } from "./shop";

const RIGHT = "[clip-path:polygon(0_0,calc(100%-2rem)_0,calc(100%-2rem)_12%,calc(100%-1rem)_12%,calc(100%-1rem)_32%,100%_32%,100%_68%,calc(100%-1rem)_68%,calc(100%-1rem)_88%,calc(100%-2rem)_88%,calc(100%-2rem)_100%,0_100%)] pr-12 pl-6";
const LEFT = "[clip-path:polygon(100%_0,2rem_0,2rem_12%,1rem_12%,1rem_32%,0_32%,0_68%,1rem_68%,1rem_88%,2rem_88%,2rem_100%,100%_100%)] pl-12 pr-6";
const CLOUDS = [
  { top: "12%", size: 14, time: 90, delay: -20 },
  { top: "26%", size: 9, time: 120, delay: -85 },
  { top: "7%", size: 11, time: 105, delay: -60 },
];

/** Деревянный указатель у дороги: каждая доска — ссылка. */
export function Signpost({ maps }: { maps: ShopMap[] }) {
  const planks = [
    ...maps.slice(0, 3).map((m) => ({ href: mapHref(m), title: m.title, note: m.price })),
    { href: "/marketplace", title: "All maps", note: "" },
    { href: "/contact", title: "Your own map", note: "" },
  ];
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <style>{`@keyframes lab-cloud{from{left:-30%}to{left:110%}}`}</style>
      <div className="relative isolate overflow-hidden rounded-3xl bg-[linear-gradient(#72b4ff,#cde3ff_75%)] px-6 pt-10 text-zinc-950 sm:px-12 sm:pt-12">
        {CLOUDS.map((c) => (
          <span key={c.top} aria-hidden style={{ top: c.top, animationDuration: `${c.time}s`, animationDelay: `${c.delay}s`, fontSize: c.size }} className="absolute left-[20%] -z-10 h-[2em] w-[9em] animate-[lab-cloud_linear_infinite] bg-white/80 before:absolute before:-top-[1em] before:left-[2em] before:h-[1em] before:w-[4em] before:bg-white/80 after:absolute after:-bottom-[1em] after:left-[1em] after:h-[1em] after:w-[6em] after:bg-white/60 motion-reduce:animate-none" />
        ))}
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Where to next?</h2>
        <div className="relative mt-8 flex items-end justify-center gap-4 sm:gap-20">
          <Image src="/aboutme/soucampusModel.png" alt="SouCampus, a fox in a dark coat" width={420} height={620} className="relative z-10 mb-8 h-72 w-auto object-contain max-md:hidden lg:h-[25rem]" />
          <div className="relative w-full max-w-md pb-24">
            <span aria-hidden className="absolute bottom-10 left-1/2 top-0 w-8 -translate-x-1/2 bg-[#7a4a28] shadow-[inset_6px_0_0_#94633c,inset_-6px_0_0_#5f381d]" />
            <ul className={`${pixel.className} relative grid gap-3 pt-6`}>
              {planks.map((p, i) => (
                <li key={p.href} className={`${i % 2 ? "mr-6 sm:mr-12" : "ml-6 sm:ml-12"} drop-shadow-[0_6px_0_rgba(60,35,15,0.45)]`}>
                  <Link
                    href={p.href}
                    className={`flex h-16 items-center justify-between gap-4 bg-[#c98b4f] bg-[repeating-linear-gradient(0deg,transparent_0_13px,rgba(90,50,20,0.28)_13px_16px)] text-base text-[#2c1807] shadow-[inset_0_5px_0_#e6b077,inset_0_-5px_0_#99632f] transition-[background-color,transform] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:bg-orange-400 motion-reduce:transition-none sm:text-xl ${i % 2 ? `${LEFT} origin-right hover:rotate-2` : `${RIGHT} origin-left hover:-rotate-2`}`}
                  >
                    <span>{p.title}</span>
                    <span>{p.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-20 bg-[#94633c] bg-[linear-gradient(#8fd45a_0_8px,#6fb844_8px_28px,transparent_28px)]" />
        <span aria-hidden className="absolute inset-x-0 bottom-[2.6rem] -z-10 h-2 bg-[repeating-linear-gradient(90deg,#6fb844_0_16px,transparent_16px_32px,#6fb844_32px_40px,transparent_40px_56px)]" />
      </div>
    </section>
  );
}
