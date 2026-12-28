import { convertHtml, PLATFORMS, type ListingSource, type PlatformKey } from "@/lib/crosspost";
import { sanitizeDescription } from "@/lib/sanitize";
import { SITE_URL } from "@/lib/site";

// «Write with AI» на /admin/crosspost (27.12, просьба владельца). Только
// сервер: ключ MISTRAL_API_KEY в браузер не уходит.
//
// ИИ АДАПТИРУЕТ описание с сайта (28.12, владелец), а не сочиняет новое:
// название, краткое описание и текст. Характеристики, ссылки, сохранённые
// блоки и разметку площадки по-прежнему собирает buildListing, а числа из
// ответа сверяет crosspost-checks.ts.
//
// Mistral — на пробу, из-за бесплатного тарифа. Сменить модель — одна
// строка ниже; сменить сервис — askModel.

const ENDPOINT = "https://api.mistral.ai/v1/chat/completions";
const MODEL = "mistral-small-latest";
/** Больше картинок — дольше ответ, а рассказ от них почти не меняется. */
const MAX_IMAGES = 4;
/** Меньше maxDuration обработчика (60 с), чтобы успеть ответить самим. */
const TIMEOUT_MS = 50_000;

/** Для кого и как писать. Нет площадки в списке — ИИ на ней выключен. */
const BRIEFS: Partial<Record<PlatformKey, string>> = {
  pmc: "Readers are Minecraft players browsing builds for fun. Friendly first person, as the builder. Start with what the place is, then what you find walking through it.",
  bbb: "Readers are server owners who buy maps. Practical and calm. Say what the map is, then what is on it. No opinions in the title, no price, no sales talk.",
  chunkfactory:
    "Readers are server owners looking for a ready schematic. Short and concrete. Say what the build is, then its main parts. Cut the text to the essentials.",
};

/**
 * Правила площадок для ИИ (28.12). Только то, что мы прочитали сами: форма и
 * правила рядом с ней, для ChunkFactory — их FAQ. Запреты, которые можно
 * проверить кодом, держит buildListing: на слово модели не верим.
 */
const RULES: Partial<Record<PlatformKey, string[]>> = {
  pmc: [
    "Ads for paid services are banned: no prices, fees, discounts, commissions or offers to build something for the reader.",
    "The post is about the build itself, not about a server or a shop.",
    "If the text says the map is paid, or that a download needs an account and Discord, keep that line and the link after it.",
    "AI must not replace the builder's own words: stay close to the current text, fix and reorder it, don't rewrite it from scratch.",
  ],
  bbb: [
    "The title is the name of the build and what it is. No price, sale, emoji, opinion or words in capitals.",
    "No links and no mention of other shops, websites or Discord.",
    "Describe only what the buyer downloads. A wrong claim about versions or contents means a refund.",
  ],
  chunkfactory: [
    "Name the size and the Minecraft version if the current text has them.",
    "No links and no mention of other shops, websites or Discord.",
  ],
};

export const aiAllowed = (key: PlatformKey) => PLATFORMS[key].ai !== undefined;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "summary", "description"],
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    description: { type: "string" },
  },
};

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: string };
type Message = { role: "system" | "user"; content: string | Part[] };

export function buildMessages(key: PlatformKey, source: ListingSource, notes: string, withImages = true): Message[] {
  const { titleMax, summaryMax = 120, label } = PLATFORMS[key];
  const system = [
    `You adapt a finished description from the builder's own site for ${label}. It is about one Minecraft build by SouCampus. Write in English.`,
    BRIEFS[key],
    `Rules of ${label}. Breaking one gets the post removed:\n${(RULES[key] ?? []).map((r) => `- ${r}`).join("\n")}`,
    "Keep every section the current text has (features, what's included, how to set it up, usage rules) and every fact in it. Change the wording, the order and the length to fit the readers. Copy numbers, commands and file names exactly.",
    "Use only what the facts, the builder's notes, the current text and the pictures show. If something is not there, leave it out: never invent features, sizes, numbers, room counts, plugins or game mechanics. The notes win over everything else. They may be in Russian.",
    "Write like a person: plain words, short sentences. No hype (epic, stunning, immersive, perfect for), no emojis, no exclamation marks, no em dashes.",
    `title: ${titleMax ? `at most ${titleMax} characters` : "short"}. Keep the build's name. summary: one sentence, under ${summaryMax} characters.`,
    "description: simple HTML using only <p>, <h3>, <ul>, <ol>, <li>, <strong>. No links and no price. Leave out offers of custom work, support contacts and Discord: those are added separately.",
  ].join("\n\n");
  const text = [
    `Name: ${source.title}`,
    `Facts:\n${source.facts.map((f) => `- ${f.label}: ${f.value}`).join("\n") || "- none"}`,
    `Current summary: ${source.summary || "none"}`,
    `Current text:\n${convertHtml(source.descriptionHtml, "text", false) || "none"}`,
    `Builder's notes:\n${notes || "none"}`,
  ].join("\n\n");
  const images = withImages ? source.images.slice(0, MAX_IMAGES) : [];
  return [
    { role: "system", content: system },
    {
      role: "user",
      content: [
        { type: "text", text },
        // Картинки портфолио лежат на сайте относительным путём.
        ...images.map((url) => ({ type: "image_url" as const, image_url: new URL(url, SITE_URL).href })),
      ],
    },
  ];
}

/** Текст от ИИ в том же виде, что у карты: дальше его собирает buildListing. */
export type AiText = Pick<ListingSource, "title" | "summary" | "descriptionHtml">;

/** null — ответ не того вида. */
export function textFromAnswer(answer: unknown): AiText | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(answer));
  } catch {
    return null;
  }
  const { title, summary, description } = (parsed ?? {}) as Record<string, unknown>;
  if (typeof title !== "string" || typeof summary !== "string" || typeof description !== "string") return null;
  // Тот же фильтр, что у описаний людей: convertHtml верит только ему.
  const descriptionHtml = sanitizeDescription(description);
  if (!title.trim() || !convertHtml(descriptionHtml, "text", false)) return null;
  return { title: title.trim(), summary: summary.trim(), descriptionHtml };
}

type Asked = { ok: true; content: unknown } | { ok: false; status: number };

async function askModel(apiKey: string, messages: Message[], signal: AbortSignal): Promise<Asked> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 3000,
      messages,
      response_format: { type: "json_schema", json_schema: { name: "listing", strict: true, schema: SCHEMA } },
    }),
    cache: "no-store",
    signal,
  });
  if (!res.ok) {
    console.error(`Mistral ответил ${res.status}:`, (await res.text()).slice(0, 500));
    return { ok: false, status: res.status };
  }
  const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
  return { ok: true, content: data.choices?.[0]?.message?.content };
}

export type AiResult = { text: AiText; sawPictures: boolean } | { error: string };

export async function writeListing(
  apiKey: string,
  key: PlatformKey,
  source: ListingSource,
  notes: string
): Promise<AiResult> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let sawPictures = source.images.length > 0;
    let asked = await askModel(apiKey, buildMessages(key, source, notes), signal);
    // Картинку могли не принять (webp в их документации не назван) — тогда
    // пишем по одним фактам и говорим об этом.
    if (!asked.ok && sawPictures && (asked.status === 400 || asked.status === 422)) {
      sawPictures = false;
      asked = await askModel(apiKey, buildMessages(key, source, notes, false), signal);
    }
    if (!asked.ok) {
      if (asked.status === 401) return { error: "Mistral doesn't accept the key. Check MISTRAL_API_KEY in Vercel." };
      if (asked.status === 402) return { error: "Mistral has no free API any more: this key needs prepaid credits." };
      if (asked.status === 429) return { error: "Mistral's limit is reached. Try again in a few minutes." };
      return { error: `Mistral answered ${asked.status}. Nothing was changed.` };
    }
    const text = textFromAnswer(asked.content);
    return text ? { text, sawPictures } : { error: "The answer came back broken. Try once more." };
  } catch (err) {
    console.error("Mistral не ответил:", err);
    return { error: "Mistral didn't answer in time. Try again." };
  }
}
