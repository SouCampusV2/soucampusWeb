import Link from "next/link";
import { BUTTON_PILL, TOGGLE_PILL_COLORS } from "@/components/Button";
import type { Product } from "@/lib/products";
import type { Project } from "@/lib/projects";
import { ShopHotbar, ShopList, ShopShelf, ShopTwoWays } from "./shop";
import { HelpBento, HelpFaq, HelpIndex, HelpPicker } from "./help";

export const SHOP = [
  { name: "Полка", note: "Две свежие карты обычными карточками и оранжевый вход в магазин. Самый привычный вид.", View: ShopShelf },
  { name: "Хотбар", note: "Карта во всю ширину, снизу слоты как в игре. Нажми на слот: карта сменится. Пустые слоты заполнятся новыми картами.", View: ShopHotbar },
  { name: "Два пути", note: "Заказать свою или взять готовую: цена, срок и права рядом. Объясняет, зачем на сайте студия и магазин сразу.", View: ShopTwoWays },
  { name: "Афиши", note: "Каждая карта широкой полосой с крупным названием, под курсором фото светлеет.", View: ShopList },
];

export const HELP = [
  { name: "Выбор вопроса", note: "Нажимаешь вопрос, справа короткий ответ и ссылка на статью вики.", View: HelpPicker },
  { name: "Частые вопросы", note: "Пять вопросов из FAQ раскрывашками, ссылки на FAQ и Wiki.", View: HelpFaq },
  { name: "Плитки", note: "Не только вики: последний пост What's new, Wiki, FAQ и «стань креатором».", View: HelpBento },
  { name: "Оглавление", note: "Девять главных статей вики тремя столбцами на голубом фоне.", View: HelpIndex },
];

export function Pills({ shop, help }: { shop: number; help: number }) {
  const row = (label: string, list: { name: string }[], active: number, href: (n: number) => string) => (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 text-sm font-semibold">{label}</span>
      {list.map((v, i) => (
        <Link key={v.name} href={href(i + 1)} scroll={false} className={`${BUTTON_PILL} border ${TOGGLE_PILL_COLORS[active === i + 1 ? "on" : "off"]}`}>
          {v.name}
        </Link>
      ))}
    </div>
  );
  return (
    <div className="grid gap-2 text-zinc-950 dark:text-zinc-50">
      {row("Магазин", SHOP, shop, (n) => `?shop=${n}&help=${help || 1}`)}
      {row("Помощь", HELP, help, (n) => `?shop=${shop || 1}&help=${n}`)}
    </div>
  );
}

export function HomeLab({ maps, projects }: { maps: Product[]; projects: Project[] }) {
  const group = (letter: string, list: typeof SHOP | typeof HELP, href: (n: number) => string) =>
    list.map(({ name, note, View }, i) => (
      <div key={name} id={`${letter}${i + 1}`} className="scroll-mt-24 border-t border-zinc-200 pt-10 dark:border-zinc-800">
        <div className="mx-auto max-w-6xl px-6">
          <p className="text-xl font-bold text-zinc-950 dark:text-zinc-50">{letter}{i + 1}. {name}</p>
          <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{note}</p>
          <Link href={href(i + 1)} className="mt-2 inline-block text-sm font-semibold text-orange-650 underline underline-offset-4 dark:text-orange-400">
            Посмотреть на главной
          </Link>
        </div>
        <View maps={maps} projects={projects} />
      </div>
    ));
  return (
    <div className="pb-32">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-3xl font-bold text-zinc-950 dark:text-zinc-50">Lab: новые секции главной</p>
        <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Выбери один вариант М (магазин) и один П (помощь). Ниже они по отдельности, а кнопками можно собрать пару прямо на главной.
        </p>
        <div className="mt-6"><Pills shop={0} help={0} /></div>
      </div>
      {group("М", SHOP, (n) => `?shop=${n}&help=1`)}
      {group("П", HELP, (n) => `?shop=1&help=${n}`)}
    </div>
  );
}
