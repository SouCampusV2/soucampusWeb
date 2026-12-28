import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Question, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { Button, TERTIARY_UNDERLINE } from "@/components/Button";
import { FadeIn } from "@/components/FadeIn";
import { FaqAccordion } from "@/components/FaqAccordion";
import { FAQ_ITEMS } from "@/lib/faq";
import { getAllUpdates } from "@/lib/updates";
import { getWikiArticle } from "@/lib/wiki";
import { GuidePicker } from "./GuidePicker";
import { H2, LEAD, SECTION } from "./shop";

// Четыре варианта секции «помощь» (Wiki, FAQ, What's new). Тексты статей и
// ответов берутся из wiki.ts и faq.ts: правка там меняет и главную.

const BLUE_LINK = `text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 ${TERTIARY_UNDERLINE}`;

function article(slug: string) {
  const found = getWikiArticle(slug);
  if (!found) throw new Error(`Нет статьи вики: ${slug}`);
  return found;
}

const GUIDE_QUESTIONS = [
  ["How do I open the map in singleplayer?", "installing-a-map"],
  ["How do I put it on my server?", "upload-a-world-to-a-server"],
  ["I got a .schem file. What now?", "upload-a-schematic-to-a-server"],
  ["Will it work in my version?", "versions-and-compatibility"],
  ["Why are some blocks missing?", "missing-blocks"],
] as const;

// П1. Выбор вопроса: слева вопросы, справа ответ и ссылка на статью.
export function HelpPicker() {
  return (
    <section className={SECTION}>
      <FadeIn>
        <h2 className={H2}>Got the map. Now what?</h2>
        <p className={LEAD}>Pick a question. The wiki has the full steps for each one.</p>
      </FadeIn>
      <FadeIn y={24} className="mt-10">
        <GuidePicker
          guides={GUIDE_QUESTIONS.map(([question, slug]) => ({ question, slug, title: article(slug).title, summary: article(slug).summary }))}
        />
      </FadeIn>
    </section>
  );
}

const HOME_QUESTIONS = [
  "What is the difference between a shop map and a commission?",
  "How long does a build take?",
  "When do I get the map?",
  "How do I put a map on my server or hosting?",
  "Can I get a refund for a shop map?",
];

// П2. Частые вопросы раскрывашками.
export function HelpFaq() {
  const items = HOME_QUESTIONS.map((question) => {
    const item = FAQ_ITEMS.find((i) => i.question === question);
    if (!item) throw new Error(`Нет вопроса FAQ: ${question}`);
    return { question, answer: item.answer.join(" ") };
  });
  return (
    <section className={SECTION}>
      <div className="grid gap-x-16 gap-y-4 lg:grid-cols-[2fr_3fr]">
        <FadeIn>
          <h2 className={H2}>Good to know first</h2>
          <p className={LEAD}>Short answers here, step-by-step guides in the wiki.</p>
          <div className="mt-4 flex flex-wrap gap-x-8">
            <Button href="/faq" variant="tertiary" pageTransition colorClassName={BLUE_LINK}>All questions</Button>
            <Button href="/wiki" variant="tertiary" pageTransition colorClassName={BLUE_LINK}>Open the wiki</Button>
          </div>
        </FadeIn>
        <FadeIn y={24} className="[&>div]:mt-0">
          <FaqAccordion items={items} />
        </FadeIn>
      </div>
    </section>
  );
}

// П3. Плитки: всё, что ещё есть на сайте.
export function HelpBento() {
  const post = getAllUpdates()[0];
  const card = "group flex flex-col rounded-3xl p-6 transition-colors sm:p-8";
  const quiet = `${card} bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800`;
  const arrow = "shrink-0 transition-transform duration-300 group-hover:translate-x-1";
  return (
    <section className={SECTION}>
      <FadeIn>
        <h2 className={H2}>More on this site</h2>
      </FadeIn>
      <FadeIn y={24} className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-[3fr_2fr_2fr]">
        <Link href={`/updates/${post.slug}`} data-page-transition="true" className="group overflow-hidden rounded-3xl bg-zinc-100 transition-colors hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 md:col-span-2 lg:col-span-1 lg:row-span-2">
          <span className="relative block aspect-video">
            <Image src={post.cover.src} alt={post.cover.alt} fill quality={90} sizes="(min-width: 1024px) 460px, 100vw" className="object-cover" />
          </span>
          <span className="block p-6 sm:p-8">
            <span className="text-sm font-semibold text-zinc-600 dark:text-zinc-400">What&apos;s new</span>
            <span className="mt-1 block text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{post.title}</span>
            <span className="mt-2 block text-zinc-600 dark:text-zinc-400">{post.summary}</span>
          </span>
        </Link>
        <Link href="/wiki" data-page-transition="true" className={`${card} min-h-56 justify-between bg-blue-300 text-zinc-950 hover:bg-blue-400 lg:col-span-2`}>
          <BookOpen size={44} weight="fill" aria-hidden />
          <span className="flex items-end justify-between gap-6">
            <span>
              <span className="block text-2xl font-bold tracking-tight">Wiki</span>
              <span className="mt-1 block max-w-sm">Install a map, paste a schematic, fix missing blocks.</span>
            </span>
            <ArrowRight size={28} weight="bold" aria-hidden className={arrow} />
          </span>
        </Link>
        <Link href="/faq" data-page-transition="true" className={`${quiet} min-h-48 justify-between text-zinc-950 dark:text-zinc-50`}>
          <Question size={36} weight="bold" aria-hidden />
          <span>
            <span className="block text-xl font-bold tracking-tight">FAQ</span>
            <span className="mt-1 block text-sm text-zinc-600 dark:text-zinc-400">Prices, deadlines, refunds.</span>
          </span>
        </Link>
        <Link href="/resources" className={`${quiet} min-h-48 justify-between text-zinc-950 dark:text-zinc-50`}>
          <UploadSimple size={36} weight="bold" aria-hidden />
          <span>
            <span className="block text-xl font-bold tracking-tight">Share your maps</span>
            <span className="mt-1 block text-sm text-zinc-600 dark:text-zinc-400">You build too? Apply as a creator, 18+.</span>
          </span>
        </Link>
      </FadeIn>
    </section>
  );
}

const SHELVES = [
  { title: "Install", slugs: ["installing-a-map", "upload-a-world-to-a-server", "versions-and-compatibility"] },
  { title: "Paste a schematic", slugs: ["getting-worldedit", "upload-a-schematic-to-a-server", "schematic-in-singleplayer"] },
  { title: "Fix it", slugs: ["missing-blocks", "invisible-blocks", "errors-while-loading-a-map"] },
];

// П4. Оглавление: девять статей тремя столбцами, без карточек.
export function HelpIndex() {
  return (
    <section className="bg-blue-100 dark:bg-blue-950">
      <div className={SECTION}>
        <FadeIn className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h2 className={H2}>Guides for your map</h2>
            <p className="mt-2 max-w-xl text-zinc-700 dark:text-zinc-300">From the download to the first spawn, with fixes for what goes wrong.</p>
          </div>
          <Button href="/wiki" variant="tertiary" pageTransition colorClassName={BLUE_LINK}>Open the wiki</Button>
        </FadeIn>
        <FadeIn y={24} className="mt-10 grid gap-10 md:grid-cols-3">
          {SHELVES.map((shelf) => (
            <div key={shelf.title}>
              <h3 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{shelf.title}</h3>
              <ul className="mt-3 divide-y divide-blue-300 border-t-2 border-blue-500 dark:divide-blue-800">
                {shelf.slugs.map((slug) => (
                  <li key={slug}>
                    <Link href={`/wiki/${slug}`} data-page-transition="true" className="group flex items-center justify-between gap-4 py-4 font-medium text-zinc-950 hover:text-blue-700 dark:text-zinc-50 dark:hover:text-blue-300">
                      {article(slug).title}
                      <ArrowRight size={18} weight="bold" aria-hidden className="shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </FadeIn>
      </div>
    </section>
  );
}
