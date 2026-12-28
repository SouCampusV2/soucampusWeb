// Одна карта — своё описание для каждой площадки (2026-12-27).
//
// Просьба владельца: выложил постройку на сайт — и она готова для Discord,
// Planet Minecraft, BuiltByBit и остальных, у каждой свой формат и свой текст.
//
// ЧТО АВТОМАТИЧЕСКИ, А ЧТО НЕТ. Discord уходит вебхуком (discord-showcase.ts).
// У остальных API создания карточки не нашлось (сверено 27.12, разбор —
// IDEAS.md → «Публикация одной кнопкой»): здесь готовится текст, а
// вставляет и отправляет человек.
//
// Чистые функции без сети. Новая площадка = запись в PLATFORMS + ветка в
// buildListing.
//
// Описание здесь — текст владельца, код только меняет разметку и порядок.
// Текст от ИИ — отдельно, по кнопке (crosspost-ai.ts), и не для MCModels: там
// ИИ в рекламных материалах запрещён.

import type { ProductSpecs } from "@/lib/products";
import type { Patches } from "@/lib/picture-patches";
import { DISCORD_INVITE, SITE_URL } from "@/lib/site";

export type PlatformKey = "pmc" | "bbb" | "mcmodels" | "chunkfactory";
type Format = "bbcode" | "text";

/** true — любые ссылки, "discord" — только на Discord, false — никаких. */
export type OwnLinks = boolean | "discord";

export type Platform = {
  label: string;
  format: Format;
  /** Можно ли ссылаться на свой сайт и Discord. */
  ownLinks: OwnLinks;
  /** Берёт ли работы портфолио — постройки без файла на продажу. */
  takesWorks: boolean;
  openUrl: string;
  /** Самое длинное название, которое примет форма. Нет — предел не известен. */
  titleMax?: number;
  /** Самое длинное краткое описание. */
  summaryMax?: number;
  /** До какого места дойти в их форме, прежде чем нажимать расширение. */
  formHint?: string;
  /** Самая тяжёлая картинка, которую примет форма, в байтах. */
  imageMaxBytes?: number;
  /** Можно ли текст от ИИ и что о нём помнить. Нет поля — нельзя. */
  ai?: string;
  /** Что помнить, заполняя форму. */
  notes: string[];
};

export const PLATFORMS: Record<PlatformKey, Platform> = {
  pmc: {
    label: "Planet Minecraft",
    format: "bbcode",
    ownLinks: true,
    takesWorks: true,
    openUrl: "https://www.planetminecraft.com/account/manage/projects/item/new",
    ai: "Their rules: AI shouldn't replace your own work. Better to leave this text as you wrote it.",
    imageMaxBytes: 8 * 1024 * 1024,
    notes: [
      "Pasting by hand? Switch the description editor to BBCode Source first.",
      "No ads for paid services: paragraphs with a price are left out of the text. Paid maps are fine, the text says the map is paid.",
      "The gallery needs at least one in-game screenshot. No AI covers.",
      "Don't post parts of a bigger build you already posted.",
    ],
  },
  bbb: {
    label: "BuiltByBit",
    format: "bbcode",
    // Решение владельца 28.12: баннеры и ссылки на Discord, на сайт — нет.
    ownLinks: "discord",
    takesWorks: false,
    openUrl: "https://builtbybit.com/resources/creators",
    // «Must be shorter than 40 characters» — форма, 27.12.
    titleMax: 39,
    summaryMax: 100,
    formHint: "Press Publish a resource and go on until you see the tabs Basics, Media, Description.",
    imageMaxBytes: 2_000_000,
    ai: "If you post an AI text, answer Yes to “AI use in marketing”.",
    notes: [
      "Category: Minecraft, then Minecraft builds.",
      "The title can't have the price, sales, emojis, opinions or a lot of caps.",
      "Description: press [ ] in the editor toolbar before pasting, then press it again to check the look.",
      "Our web address on a cover counts as an ad: paint it over in the Pictures tab.",
      "Cover is cropped to 2:1, at least 1024x512. The carousel in Media takes up to 5 pictures.",
      "Languages: pick “This product doesn't contain text” if there are no signs or menus.",
      "Both AI questions are yours to answer. Marketing covers the pictures and the description text.",
      "Paid maps cost at least $3.99 there and need a Tebex wallet connected first.",
      "Links in the text go to Discord only, never to our site. The banners from the site stay as pictures.",
      "Their rule 5.2 bans services and ads in resources: paragraphs with a price are left out, and the “Want something custom?” banner too. You can switch it on under Pictures inside the description.",
      "Once it is live, put its address into the map's BuiltByBit field if you want to sell it there instead.",
    ],
  },
  mcmodels: {
    label: "MCModels",
    format: "text",
    ownLinks: false,
    takesWorks: false,
    openUrl: "https://mcmodels.net/apply",
    notes: [
      "Vendors only: apply first with two product files.",
      "No outside links in the description. Discord has its own box in the dashboard.",
      "AI is banned everywhere: products, pictures, texts and the answers in the application.",
      "The Usage part of the site text is left out: vendors can't set their own terms.",
      "Don't mark the map Exclusive: it is already sold elsewhere.",
    ],
  },
  chunkfactory: {
    label: "ChunkFactory",
    format: "bbcode",
    ownLinks: false,
    takesWorks: false,
    // Прямой адрес формы зависит от категории — CF_CATEGORIES ниже.
    openUrl: "https://chunkfactory.com/vendor/sales",
    titleMax: 100,
    summaryMax: 100,
    formHint: "Press New product on the left and pick the category.",
    ai: "Their public rules say nothing about AI.",
    notes: [
      "Icon: a square crop of the cover, at least 100x100. The other pictures go into Slider images.",
      "Preview takes a Sketchfab link. Leave it blank if there is none.",
      "Paste the description as is, then press Preview to check the look.",
      "Their rules on outside links weren't found, so the text has none.",
    ],
  },
};

export const PLATFORM_KEYS = Object.keys(PLATFORMS) as PlatformKey[];

export type ListingSource = {
  kind: "map" | "work";
  slug: string;
  title: string;
  summary: string;
  /** Уже очищенный HTML (sanitizeDescription) или plainToHtml. */
  descriptionHtml: string;
  images: string[];
  /** null — цены нет (работа портфолио). */
  priceCents: number | null;
  /** Характеристики парами «подпись — значение», без пустых. */
  facts: { label: string; value: string }[];
  /** Характеристики карты как есть — для ответов на поля формы. */
  specs?: ProductSpecs;
  /** Готовая строка цены: «€15». */
  price?: string;
  /** Игровая зона, как её назвал автор в тексте: «150 × 150». */
  size?: string;
  /** Размер из самого .schem, вместе с воздухом вокруг (schem-size.ts). */
  fileSize?: { length: number; height: number; width: number };
  /** Картинки ВНУТРИ описания: их узнают по отпечатку файла. */
  textImages?: { url: string; hash: string; role: ImageRole }[];
  /** Названия остальных карт: в тексте этой им делать нечего. */
  otherTitles?: string[];
};

/**
 * Что делать с картинкой из описания сайта:
 *   heading — баннер «About the build», становится заголовком;
 *   covered — баннер, чей смысл уже есть текстом (характеристики, блоки);
 *   picture — обычная картинка, остаётся там, где площадка это умеет;
 *   skip    — убрать.
 */
export type ImageRole = "heading" | "covered" | "picture" | "skip";

/** Баннеры владельца: файл один и тот же на всех картах (sha-256, начало). */
export const KNOWN_BANNERS: Record<string, ImageRole> = {
  caab19ca4a5bf4bc: "heading", // About the build
  "45800bb8193af84a": "covered", // Want something custom?
  f996470c65a68ed1: "covered", // Any problem?
};
const CUSTOM_BANNER = "45800bb8193af84a";
const SUPPORT_BANNER = "f996470c65a68ed1";
const HEADING_TEXT = "About the build";

/**
 * Роли картинок для одной площадки. BuiltByBit показывает баннеры как есть
 * (28.12, просьба владельца), кроме заказа построек: это реклама услуг,
 * правило 5.2. Выбор руками для него хранится отдельно, под `bbb:<отпечаток>`:
 * иначе включённый там баннер появился бы и на Planet Minecraft.
 */
export const roleKey = (key: PlatformKey, hash: string) => (key === "bbb" ? `bbb:${hash}` : hash);

export function withRoles(key: PlatformKey, source: ListingSource, saved: Record<string, ImageRole>): ListingSource {
  return {
    ...source,
    textImages: source.textImages?.map((image) => {
      const own = saved[roleKey(key, image.hash)];
      if (own) return { ...image, role: own };
      if (key !== "bbb" || image.role === "skip") return image;
      return { ...image, role: image.hash === CUSTOM_BANNER ? "skip" : "picture" };
    }),
  };
}

const SUPPORT_BLOCK = "support";

/** Готовый кусок текста в конце поста. Один на все карты, свой у площадки. */
export type Block = { id: string; title: string; text: string; on: boolean };

const block = (id: string, title: string, text: string, on = true): Block => ({ id, title, text, on });

/** То же, что на баннерах сайта, словами. Правки владельца — в браузере. */
export function defaultBlocks(key: PlatformKey): Block[] {
  if (key === "pmc") {
    return [
      // Выключен: правила у формы PMC запрещают рекламу платных услуг (28.12).
      block(
        "custom",
        "Want something custom?",
        `[b]Want something custom?[/b]\nArenas, spawns, lobbies or whole worlds. Tell me your idea on Discord and I'll build it for your server. €25 off your first order on builds over 250×250.\n[url=${tracked("/contact", "planetminecraft")}]Order a build[/url]`,
        false,
      ),
      block(
        "support",
        "Any problem?",
        `[b]Any problem?[/b]\nSomething doesn't paste right or a file is missing? Open a ticket and I'll sort it out within 24 hours.\n[url=${DISCORD_INVITE}]Join our Discord[/url]`,
      ),
    ];
  }
  // Наши заготовки написаны с ИИ, а MCModels его запрещает: блок владелец
  // добавит своими словами.
  if (key === "mcmodels") return [];
  if (key === "bbb") {
    return [
      // Есть баннер с тем же смыслом — buildListing этот блок не добавит.
      block(
        SUPPORT_BLOCK,
        "Any problem?",
        `[b]Any problem?[/b]\nSomething doesn't paste right or a file is missing? Open a ticket and I'll sort it out within 24 hours.\n[url=${DISCORD_INVITE}]Join our Discord[/url]`,
      ),
    ];
  }
  const heading = PLATFORMS[key].format === "bbcode" ? "[b]Any problem?[/b]" : "Any problem?";
  return [
    block(
      "support",
      "Any problem?",
      `${heading}\nSomething doesn't paste right or a file is missing? Message me here and I'll sort it out within 24 hours.`,
    ),
  ];
}

/** «Size: 150 × 150 blocks» в тексте → «150 × 150». */
export function findSize(text: string): string | undefined {
  const m = /size[^\n\d]{0,20}(\d{2,4})\s*[x×х*]\s*(\d{2,4})(?:\s*[x×х*]\s*(\d{2,4}))?/i.exec(text);
  return m ? m.slice(1).filter(Boolean).join(" × ") : undefined;
}

/** summary — только там, где у формы есть отдельное поле под него. */
export type Listing = { title: string; summary?: string; body: string };

/** Поле в одну строку: берём целые предложения, сколько влезет. */
function fitLine(text: string, max = Infinity): string {
  if (text.length <= max) return text;
  let out = "";
  for (const sentence of text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) ?? []) {
    if ((out + sentence).length > max) break;
    out += sentence;
  }
  // Не влезло и первое — отдаём как есть, об этом скажет draftProblems.
  return out.trim() || text;
}

/** Обычный текст (описание работы) → тот же HTML, что у карт. */
export function plainToHtml(text: string): string {
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escape(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

const URL_IN_TEXT = /(?:https?:\/\/|www\.)[^\s[\]]+|\b(?:soucampus\.online|discord\.gg|discord\.com)(?:\/[^\s[\]]*)?/gi;

/** Адрес на самом Discord, а не «discord.com» где-то внутри чужого. */
const DISCORD_URL = /^(?:https?:\/\/)?(?:www\.)?discord\.(?:gg|com)(?:[/?#]|$)/i;

function linkAllowed(url: string, ownLinks: OwnLinks): boolean {
  return ownLinks === "discord" ? DISCORD_URL.test(url) : ownLinks;
}

/**
 * HTML описания → разметка площадки.
 *
 * ⚠️ Вход ОБЯЗАН пройти sanitizeDescription: там тег всегда закрыт, а «<» в
 * тексте записан как &lt;. Только поэтому разбор по тегам здесь годится.
 *
 * Картинки решает image: что вернёт, то и встанет на их место. Без него они
 * выбрасываются.
 */
export function convertHtml(
  html: string,
  format: Format,
  ownLinks: OwnLinks,
  image: (url: string) => string = () => "",
): string {
  const bb = format === "bbcode";
  const inline: Record<string, [string, string]> = bb
    ? { strong: ["[b]", "[/b]"], em: ["[i]", "[/i]"], s: ["[s]", "[/s]"] }
    : {};
  let out = "";
  const lists: { ordered: boolean; n: number }[] = [];
  // Открытая ссылка: где начался её текст и куда она ведёт.
  let link: { at: number; href: string } | null = null;

  // Два списка подряд — след редактора: на сайте разрыва не видно.
  const joined = html.replace(/<\/ul>\s*(?:<p>\s*<\/p>\s*)?<ul[^>]*>/gi, "");
  for (const token of joined.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (token[0] !== "<") {
      const text = decode(token).replace(/\s+/g, " ");
      // Пробелы между блоками — форматирование HTML, а не текст.
      if (text.trim() || (out && !/\s$/.test(out))) out += text;
      continue;
    }
    const match = /^<(\/?)([a-z0-9]+)/i.exec(token);
    if (!match) continue;
    const closing = match[1] === "/";
    const tag = match[2].toLowerCase();

    if (inline[tag]) out += inline[tag][closing ? 1 : 0];
    else if (tag === "br") out += "\n";
    else if (tag === "h2" || tag === "h3") {
      if (closing) out += bb ? "[/b]\n" : "\n";
      else out += bb ? "\n\n[b]" : "\n\n";
    } else if (tag === "p") {
      // Абзац внутри пункта списка — это сам пункт, отступы ему не нужны.
      if (!lists.length) out += "\n\n";
    } else if (tag === "blockquote") {
      if (bb) out += closing ? "\n[/quote]\n\n" : "\n\n[quote]\n";
      else out += "\n\n";
    } else if (tag === "ul" || tag === "ol") {
      if (closing) {
        lists.pop();
        out += bb ? "\n[/list]\n" : "\n";
      } else {
        lists.push({ ordered: tag === "ol", n: 0 });
        if (bb) out += tag === "ol" ? "\n[list=1]" : "\n[list]";
      }
    } else if (tag === "li" && !closing) {
      const list = lists[lists.length - 1];
      if (list) list.n += 1;
      out += bb ? "\n[*]" : `\n${list?.ordered ? `${list.n}.` : "-"} `;
    } else if (tag === "img") out += image(decode(/src="([^"]*)"/i.exec(token)?.[1] ?? ""));
    else if (tag === "tr" && closing) out += "\n";
    else if ((tag === "td" || tag === "th") && closing) out += "  ";
    else if (tag === "a") {
      if (!closing) {
        const href = decode(/href="([^"]*)"/i.exec(token)?.[1] ?? "");
        link = { at: out.length, href: href.startsWith("/") ? `${SITE_URL}${href}` : href };
      } else if (link) {
        // Картинка приходит с пустыми строками вокруг: их место снаружи ссылки.
        const [, before, text, after] = /^(\s*)([^]*?)(\s*)$/.exec(out.slice(link.at))!;
        out = out.slice(0, link.at) + before;
        // Ссылка вокруг выброшенного баннера: подписи не осталось.
        if (!text) out += "";
        else if (!link.href || !linkAllowed(link.href, ownLinks)) out += text;
        else if (bb) out += `[url=${link.href}]${text}[/url]`;
        else out += text === link.href ? text : `${text} (${link.href})`;
        out += after;
        link = null;
      }
    }
  }
  if (ownLinks !== true) {
    out = out
      .split("\n")
      .map((line) => {
        // Адреса внутри тегов уже проверены выше, чистим только текст.
        const clean = line
          .split(/(\[img\].*?\[\/img\]|\[url=[^\]]*\])/)
          .map((part, i) => (i % 2 ? part : part.replace(URL_IN_TEXT, (url) => (linkAllowed(url, ownLinks) ? url : ""))))
          .join("");
        // «More information: <ссылка>» без ссылки ничего не говорит.
        return clean !== line && /:\s*$/.test(clean) ? "" : clean;
      })
      .join("\n");
    // Писать автору на площадке можно и нужно там же.
    if (!ownLinks) out = out.replace(/\bon (?:my |our )?Discord\b/gi, "here");
  }
  return out
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Что из текста площадка не пропустит. Для правок руками — предупреждение. */
export function forbiddenMentions(key: PlatformKey, text: string): string[] {
  const { ownLinks } = PLATFORMS[key];
  if (ownLinks === true) return [];
  // Картинка — не ссылка: её адрес читатель не видит.
  const visible = text.replace(/\[img\].*?\[\/img\]/gi, "");
  const urls = (visible.match(URL_IN_TEXT) ?? []).filter((url) => !linkAllowed(url, ownLinks));
  const names = ownLinks === "discord" ? [] : (visible.replace(URL_IN_TEXT, "").match(/\bdiscord\b/gi) ?? []);
  return [...new Set([...urls, ...names])];
}

// Наши словари (product-specs.ts) → варианты формы BuiltByBit, сняты с неё
// 27.12. Чего здесь нет, тому пары у них не нашлось: поле велено оставлять
// пустым, а не выбирать похожее.
const BBB_TYPES: Record<string, string> = {
  Spawn: "Spawn", "Minigame arena": "Arena", Terrain: "Terrain", "Building pack": "Asset",
};
const BBB_MODES = ["Survival", "Creative", "Hub & lobby", "Minigame", "Roleplay"];
const BBB_THEMES: Record<string, string> = {
  Modern: "Modern", Medieval: "Medieval", Fantasy: "Fantasy", City: "City", Steampunk: "Steampunk",
  Futuristic: "Sci-fi", Japanese: "Japanese", Nordic: "Viking", Pirate: "Pirate", Winter: "Winter",
};
const BBB_FORMATS = ["Schematic", "Java world", "Bedrock world", "Axiom blueprint"];
const BBB_FILE_MAX = 200_000_000;

export type FormAnswer = { label: string; value: string; warning?: string };

// Категории ChunkFactory и адреса их форм — из меню сайта, 28.12. Отдельной
// для спавнов нет, ближе всего Hubs.
type CfCategory = { name: string; path: string };
const CF_STRUCTURES: CfCategory = { name: "Structures", path: "structures.14" };
const CF_CATEGORIES: Record<string, CfCategory> = {
  Lobby: { name: "Lobbies", path: "lobbies.4" },
  Hub: { name: "Hubs", path: "hubs.5" },
  "Adventure map": { name: "Adventure Maps", path: "adventure-maps.66" },
  "Minigame arena": { name: "Arenas", path: "arenas.12" },
  Spawn: { name: "Hubs", path: "hubs.5" },
  Terrain: { name: "Terrain", path: "terrain.15" },
};
const cfCategory = (specs: ProductSpecs | undefined) =>
  specs?.mapTypes.flatMap((t) => CF_CATEGORIES[t] ?? [])[0] ?? CF_STRUCTURES;
const CF_TAGS_MIN = 6;
// Их темы и версии — из формы, 28.12. Чего у них нет, то Other.
const CF_THEMES: Record<string, string> = {
  Modern: "Modern Age", Medieval: "Medieval", Fantasy: "Fantasy", Steampunk: "Steampunk",
  Futuristic: "Science Fiction", Japanese: "Asian", Winter: "Winter",
};
const cfThemes = (specs: ProductSpecs) => {
  const known = specs.themes.flatMap((t) => CF_THEMES[t] ?? []);
  return known.length || !specs.themes.length ? known : ["Other"];
};
/** 1.21.11 у них просто 1.21. */
const cfVersions = (specs: ProductSpecs) => [...new Set(specs.mcVersions.map((v) => v.replace(/^(1\.\d+)\..*/, "$1")))];
const cfTags = (specs: ProductSpecs) => [
  ...new Set([...specs.tags, ...specs.mapTypes, ...specs.themes, ...specs.gameModes].map((t) => t.toLowerCase())),
];

/**
 * Длина, высота, ширина для полей формы: точные, из файла, вместе с водой
 * вокруг. В описании остаётся игровая зона, как её назвал автор (владелец,
 * 28.12). Файл не прочитался — берём числа из текста.
 */
function sizeNumbers({ fileSize, size }: ListingSource): (number | null)[] {
  if (fileSize) return [fileSize.length, fileSize.height, fileSize.width];
  const said = size?.split(" × ").map(Number) ?? [];
  return said.length === 3 ? said : [said[0] ?? null, null, said[1] ?? null];
}

function sizeAnswer(source: ListingSource): FormAnswer {
  const label = "Length, height, width";
  const numbers = sizeNumbers(source);
  if (numbers.every((n) => n === null)) {
    return { label, value: "Required, in blocks", warning: "Select the build in the game and run //size." };
  }
  return {
    label,
    value: numbers.map((n) => n ?? "?").join(", "),
    warning: source.fileSize
      ? "The whole .schem, with the water around. The description keeps the playable area."
      : "From the text. //size in the game shows the exact numbers.",
  };
}

function chunkfactoryAnswers(source: ListingSource, specs: ProductSpecs): FormAnswer[] {
  const tags = cfTags(specs);
  return [
    { label: "Category", value: cfCategory(specs).name, warning: "The closest one to the map type. Check it." },
    { label: "Version number", value: "1.0" },
    {
      label: "Price range",
      value: source.price ?? "Set the price",
      warning: "Two boxes, lowest and highest. How they use the range isn't explained.",
    },
    {
      label: "Theme",
      value: cfThemes(specs).join(", ") || "Required, pick by hand",
    },
    { label: "Minecraft version", value: cfVersions(specs).join(", ") || "Required, pick by hand" },
    sizeAnswer(source),
    {
      label: "Tags",
      value: tags.join(", ") || "Add at least 6",
      ...(tags.length < CF_TAGS_MIN ? { warning: `They need at least ${CF_TAGS_MIN}. Add ${CF_TAGS_MIN - tags.length} more.` } : {}),
    },
  ];
}

/** Метки карты: свои, а без них — тип и тема. */
function tagsOf(specs: ProductSpecs): string[] {
  const tags = specs.tags.length ? specs.tags : [...specs.mapTypes, ...specs.themes];
  return [...new Set(tags.map((t) => t.toLowerCase()))];
}

/** Большинство карт стоит на земле; острова и подземелья владелец поправит. */
const PMC_CATEGORY = "Land Structure";

/** Площадки, чью форму умеет заполнять расширение (tools/form-filler/fillers.js). */
export const FILLABLE: PlatformKey[] = ["pmc", "bbb", "chunkfactory"];

const mapped = (values: string[], dict: Record<string, string>) => values.flatMap((v) => dict[v] ?? []);

/** Их минимум. Решение владельца 28.12: все платные карты там стоят столько. */
const BBB_PRICE = "3.99";

/** Варианты BuiltByBit словами с их формы. Тип один, режимов до трёх, тем до двух. */
function bbbChoices(source: ListingSource, specs: ProductSpecs) {
  return {
    type: mapped(specs.mapTypes, BBB_TYPES).slice(0, 1),
    modes: specs.gameModes.filter((m) => BBB_MODES.includes(m)).slice(0, 3),
    themes: mapped(specs.themes, BBB_THEMES).slice(0, 2),
    size: specs.mapSize ? [specs.mapSize] : [],
    formats: specs.fileFormats.filter((f) => BBB_FORMATS.includes(f)),
    versions: specs.mcVersions,
    free: source.priceCents === 0,
    price: BBB_PRICE,
  };
}

/** Ответы на поля формы для расширения. */
function fillAnswers(key: PlatformKey, source: ListingSource) {
  const { specs } = source;
  if (!specs) return {};
  if (key === "bbb") return bbbChoices(source, specs);
  if (key !== "chunkfactory") return {};
  return {
    themes: cfThemes(specs),
    versions: cfVersions(specs),
    size: sizeNumbers(source),
    price: ((source.priceCents ?? 0) / 100).toFixed(2),
  };
}

/** Прямой адрес пустой формы: его открывает расширение. */
export function formUrl(key: PlatformKey, source: ListingSource): string {
  if (key === "bbb") return "https://builtbybit.com/resources/add";
  if (key === "chunkfactory") return `https://chunkfactory.com/categories/${cfCategory(source.specs).path}/add`;
  return PLATFORMS[key].openUrl;
}

/** Что расширение вставит в форму (tools/form-filler). */
export function fillData(key: PlatformKey, source: ListingSource, listing: Listing, patches: Patches = {}) {
  const link = key === "pmc" ? pmcDownload(source) : undefined;
  return {
    soucampus: 1,
    platform: key,
    slug: source.slug,
    ...listing,
    images: source.images.map((url) => new URL(url, SITE_URL).href),
    // Что закрасить, по порядку картинок: расширение красит само (2.3).
    patches: source.images.map((url) => patches[url] ?? []),
    category: key === "chunkfactory" ? cfCategory(source.specs).name : PMC_CATEGORY,
    tags: source.specs ? (key === "chunkfactory" ? cfTags(source.specs) : tagsOf(source.specs)) : [],
    answers: fillAnswers(key, source),
    ...(link && { link }),
  };
}

/**
 * Поле Alternate Download у PMC: подпись формы разрешает ссылку на свой сайт.
 * Платную карту называем покупкой сразу, чтобы цена не была сюрпризом (28.12).
 * Цены нет (null) — не знаем, что обещать, поле остаётся пустым.
 */
function pmcDownload(source: ListingSource): { url: string; title: string } | undefined {
  if (source.kind !== "map" || source.priceCents === null) return undefined;
  return {
    url: tracked(`/marketplace/${source.slug}`, "planetminecraft"),
    title: source.priceCents === 0 ? "SouCampus Builds" : "Buy on SouCampus Builds",
  };
}

/** Что выбрать в полях формы. Пусто — форму площадки мы ещё не видели. */
export function formAnswers(key: PlatformKey, source: ListingSource): FormAnswer[] {
  const { specs } = source;
  if (!specs) return [];
  if (key === "chunkfactory") return chunkfactoryAnswers(source, specs);
  if (key === "pmc") {
    const link = pmcDownload(source);
    return [
      ...(link ? [{ label: "Alternate Download title", value: link.title }] : []),
      { label: "Category", value: PMC_CATEGORY, warning: "Our guess, change it if another fits better." },
      { label: "Progress", value: "100%" },
      { label: "Tags", value: tagsOf(specs).join(", ") || "Add a few" },
    ];
  }
  if (key !== "bbb") return [];
  const blank = "Leave blank";
  const tags = tagsOf(specs);
  const choices = bbbChoices(source, specs);
  const answers: FormAnswer[] = [
    { label: "Tags", value: tags.join(", ") || "Add at least one" },
    { label: "Type", value: choices.type[0] ?? blank },
    { label: "Game mode", value: choices.modes.join(", ") || blank },
    { label: "Theme", value: choices.themes.join(", ") || blank },
    { label: "Size", value: specs.mapSize ?? "No selection" },
    { label: "File formats", value: choices.formats.join(", ") || "Required, pick by hand" },
    {
      label: "Versions",
      value: specs.mcVersions.join(", ") || "Required, pick by hand",
      warning: "Tick only the ones you tested: a wrong version can mean a refund.",
    },
    source.priceCents === 0
      ? { label: "Free or paid", value: "Allow free downloads" }
      : {
          label: "Free or paid",
          value: `Paid, $${BBB_PRICE}`,
          warning: "Their minimum. The price on our site stays as it is.",
        },
  ];
  if (specs.fileSizeBytes !== null) {
    answers.push({
      label: "Map file",
      value: `${(specs.fileSizeBytes / 1_000_000).toFixed(1)} MB`,
      ...(specs.fileSizeBytes > BBB_FILE_MAX ? { warning: "Over their 200 MB limit." } : {}),
    });
  }
  return answers;
}

/** Ссылка на наш сайт с меткой площадки: в PostHog видно, откуда пришли. */
function tracked(path: string, source: string): string {
  return `${SITE_URL}${path}?utm_source=${source}`;
}

/** Цена или предложение платной работы: на Planet Minecraft и BuiltByBit (правило 5.2) это реклама услуг. */
export const PAID_OFFER = /[€$]\s?\d+|\d+(?:[–-]\d+)?\s?[€$]|\bsmall fee\b|\bcommissions?\b/gi;

/** Убирает абзацы с платными предложениями и заголовки, под которыми пусто. */
function withoutPaidOffers(text: string): string {
  const kept = text.split("\n\n").filter((p) => p.search(PAID_OFFER) === -1);
  const heading = (p?: string) => p !== undefined && /^\[b\][^\n]*\[\/b\]$/.test(p.trim());
  return kept.filter((p, i) => !heading(p) || (i + 1 < kept.length && !heading(kept[i + 1]))).join("\n\n");
}

export function buildListing(key: PlatformKey, source: ListingSource, blocks = defaultBlocks(key)): Listing {
  const { format, ownLinks } = PLATFORMS[key];
  const description = convertHtml(source.descriptionHtml, format, ownLinks, (url) => {
    const role = source.textImages?.find((i) => i.url === url)?.role ?? "skip";
    if (format !== "bbcode") return "";
    if (role === "heading") return `\n\n[b]${HEADING_TEXT}[/b]\n\n`;
    return role === "picture" ? `\n\n[img]${new URL(url, SITE_URL).href}[/img]\n\n` : "";
  })
    // Заголовок-баннер, под которым сразу другой заголовок, ничего не открывает.
    .replace(new RegExp(`\\[b\\]${HEADING_TEXT}\\[/b\\]\\s*(?=\\[b\\]|$)`, "g"), "")
    .trim();
  // Правила продавца 6e: свои условия использования в описании запрещены.
  const allowed =
    key === "mcmodels" ? description.replace(/(^|\n\n)[^\n\w]*(?:Usage|License)[^\n\w]*\n\n[^\n]+(?=\n\n|$)/gi, "").trim() : description;
  const supportShown = source.textImages?.some((i) => i.hash === SUPPORT_BANNER && i.role === "picture");
  const extras = blocks
    .filter((b) => b.on && !(key === "bbb" && b.id === SUPPORT_BLOCK && supportShown))
    .map((b) => b.text.trim());
  const summary = convertHtml(plainToHtml(source.summary), format, ownLinks);
  const oneLine = fitLine(
    // Краткое описание — одна строка поиска, ссылке в нём не место.
    convertHtml(plainToHtml(source.summary), "text", ownLinks === true).replace(/\s+/g, " "),
    PLATFORMS[key].summaryMax,
  );
  const factLines = source.facts.map((f) => `${f.label}: ${f.value}`);
  const join = (parts: string[]) => parts.filter(Boolean).join("\n\n");
  const bbList = (title: string) =>
    factLines.length ? `[b]${title}[/b]\n[list]\n${factLines.map((l) => `[*]${l}`).join("\n")}\n[/list]` : "";

  switch (key) {
    // Игроки: сначала сама постройка, в конце — где взять и как заказать.
    case "pmc": {
      const path = source.kind === "map" ? `/marketplace/${source.slug}` : `/portfolio/${source.slug}`;
      const [note, label] =
        source.kind === "work"
          ? ["", "See it on our website"]
          : source.priceCents === 0
            ? ["This map is free. To download it, sign in on our website and join our Discord.", "Download it free"]
            : source.priceCents === null
              ? ["", "Get this map"]
              : ["This is a paid map.", "Buy it on our website"];
      return {
        title: source.title,
        body: join([
          summary,
          withoutPaidOffers(description),
          bbList("Details"),
          note,
          `[url=${tracked(path, "planetminecraft")}]${label}[/url]`,
          ...extras,
        ]),
      };
    }
    // Владельцы серверов: сначала что внутри, потом рассказ. Краткое описание —
    // отдельным полем формы и в одну строку, поэтому в тексте его нет.
    case "bbb":
      return {
        title: source.title,
        summary: oneLine,
        body: join([bbList("What you get"), withoutPaidOffers(description), ...extras]),
      };
    // Характеристики в конце: MCModels просит назвать типы файлов и версии.
    case "mcmodels":
      return { title: source.title, body: join([summary, allowed, factLines.length ? ["Details", ...factLines.map((l) => `- ${l}`)].join("\n") : "", ...extras]) };
    // Краткое описание — их поле Tag line. Рассказ первым, характеристики
    // следом: их FAQ просит размер и версию Minecraft.
    case "chunkfactory":
      return { title: source.title, summary: oneLine, body: join([description, bbList("Details"), ...extras]) };
  }
}
