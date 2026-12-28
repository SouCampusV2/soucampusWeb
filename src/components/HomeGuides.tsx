import { FadeIn } from "@/components/FadeIn";
import { GuidePicker } from "@/components/GuidePicker";
import { getWikiArticle } from "@/lib/wiki";

// «Got the map. Now what?» на главной (29.12, лаборатория /admin/lab-home,
// вариант П1, выбор владельца). Слева вопросы, справа ответ и ссылка на
// статью. Ответ — summary статьи из wiki.ts: правка там меняет и главную.

const QUESTIONS = [
  ["How do I open the map in singleplayer?", "installing-a-map"],
  ["How do I put it on my server?", "upload-a-world-to-a-server"],
  ["I got a .schem file. What now?", "upload-a-schematic-to-a-server"],
  ["Will it work in my version?", "versions-and-compatibility"],
  ["Why are some blocks missing?", "missing-blocks"],
] as const;

const GUIDES = QUESTIONS.map(([question, slug]) => {
  const article = getWikiArticle(slug);
  // Переименовали статью — сборка падает здесь, а не ссылка у посетителя.
  if (!article) throw new Error(`Нет статьи вики: ${slug}`);
  return { question, slug, summary: article.summary };
});

export function HomeGuides() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <FadeIn>
        <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
          Got the map. Now what?
        </h2>
        <p className="mt-2 max-w-xl text-zinc-600 dark:text-zinc-400">
          Pick a question. The wiki has the full steps for each one.
        </p>
      </FadeIn>
      <FadeIn y={24} className="mt-10">
        <GuidePicker guides={GUIDES} />
      </FadeIn>
    </section>
  );
}
