import { convertHtml, forbiddenMentions, PAID_OFFER, PLATFORMS, type Block, type Listing, type ListingSource, type PlatformKey } from "@/lib/crosspost";

// Сверка текстов перед публикацией (28.12, вопрос владельца «ты уверен, что
// размеры везде правильные?»). Ловит расхождения, а не доказывает правоту:
// что на карте на самом деле, код не знает.

const VERSION = /\b(?:1\.(?:[7-9]|[1-9]\d)(?:\.\d{1,2})?|2\d\.\d)\b/g;

/** Что не сходится в описании на САЙТЕ: оттуда ошибка уйдёт на все площадки. */
export function siteProblems(source: ListingSource): string[] {
  const text = `${source.summary}\n${convertHtml(source.descriptionHtml, "text", true)}`;
  const problems: string[] = [];

  for (const title of source.otherTitles ?? []) {
    if (title.length > 3 && title !== source.title && text.toLowerCase().includes(title.toLowerCase())) {
      problems.push(`The text mentions another map: ${title}.`);
    }
  }
  const versions = source.specs?.mcVersions ?? [];
  if (versions.length) {
    const wrong = [...new Set(text.match(VERSION) ?? [])].filter(
      (v) => !versions.some((known) => known === v || known.startsWith(`${v}.`) || v.startsWith(`${known}.`)),
    );
    if (wrong.length) problems.push(`The text says Minecraft ${wrong.join(", ")}, the map card says ${versions.join(", ")}.`);
  }
  if (source.kind === "map") {
    const { size, fileSize } = source;
    if (!size) problems.push("No size in the text. Add a line like “Size: 150 × 150 blocks”.");
    else if (fileSize) {
      const said = size.split(" × ").map(Number);
      const file = said.length === 3 ? [fileSize.length, fileSize.height, fileSize.width] : [fileSize.length, fileSize.width];
      // В тексте — игровая зона, в файле ещё вода и воздух вокруг: меньше файла
      // она быть может, больше — нет.
      const sorted = (n: number[]) => [...n].sort((a, b) => a - b);
      const room = sorted(file);
      if (sorted(said).some((n, i) => n > room[i])) {
        problems.push(
          `The text says ${size}, but the whole .schem is only ${fileSize.length} × ${fileSize.width}, ${fileSize.height} high.`,
        );
      }
    }
  }
  return problems;
}

/** Что не так в тексте для одной площадки. */
export function draftProblems(key: PlatformKey, source: ListingSource, listing: Listing, blocks: Block[]): string[] {
  const { label, titleMax, summaryMax } = PLATFORMS[key];
  const text = [listing.title, listing.summary, listing.body].filter(Boolean).join("\n");
  const problems: string[] = [];
  if (titleMax !== undefined && listing.title.length > titleMax) {
    problems.push(`The title has ${listing.title.length} characters. ${label} takes up to ${titleMax}.`);
  }
  if (summaryMax !== undefined && listing.summary && listing.summary.length > summaryMax) {
    problems.push(`The summary has ${listing.summary.length} characters. ${label} takes up to ${summaryMax}.`);
  }
  const banned = forbiddenMentions(key, text);
  if (banned.length) problems.push(`Remove before posting: ${banned.join(", ")}.`);

  if (key === "pmc" || key === "bbb") {
    const paid = text.match(PAID_OFFER);
    if (paid) problems.push(`${label} bans ads for paid services. Check: ${[...new Set(paid)].join(", ")}.`);
  }

  // Число, которого нет ни в описании, ни в карточке, взялось ниоткуда:
  // так видно и выдумку ИИ, и опечатку. Адреса ссылок не в счёт.
  const numbers = (s: string) => s.replace(/\[(?:url|img)[^\]]*\]|https?:\/\/\S+/gi, " ").match(/\d+/g) ?? [];
  const known = new Set(
    numbers(
      [
        source.title,
        source.summary,
        convertHtml(source.descriptionHtml, "text", true),
        ...source.facts.map((f) => f.value),
        ...blocks.map((b) => b.text),
        source.price ?? "",
      ].join("\n"),
    ),
  );
  const unknown = [...new Set(numbers(text))].filter((n) => !known.has(n));
  if (unknown.length) problems.push(`Numbers that aren't on the site: ${unknown.join(", ")}.`);
  return problems;
}
