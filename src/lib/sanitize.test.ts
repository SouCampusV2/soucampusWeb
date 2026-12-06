import { describe, it, expect } from "vitest";
import { descriptionImageSources, sanitizeDescription } from "./sanitize";
import { disallowedDescriptionLinks } from "./description-links";

// Адрес базы передаётся явно: в тестах переменной окружения нет, а без
// неё «нашего Storage» не существует и отказ получила бы любая картинка.
const SUPABASE = "https://abc.supabase.co";
const OWN_IMAGE = `${SUPABASE}/storage/v1/object/public/product-images/a.png`;
const clean = (html: string) => sanitizeDescription(html, SUPABASE);

// Санитайзер — единственное, что стоит между креаторским HTML и
// браузером покупателя, поэтому проверяем обе стороны: что опасное
// вырезано И что легальная вёрстка выжила. Второе не менее важно —
// слишком жадный санитайзер молча съедает описания, и это заметят
// нескоро.

describe("sanitizeDescription — что должно быть вырезано", () => {
  it("выбрасывает script вместе с содержимым", () => {
    const out = sanitizeDescription('<p>ok</p><script>alert("xss")</script>');
    expect(out).not.toContain("script");
    expect(out).not.toContain("alert");
    expect(out).toContain("<p>ok</p>");
  });

  it("снимает обработчики событий, оставляя сам тег", () => {
    // Адрес НАШ намеренно: с чужим тег ушёл бы целиком, и тест зеленел бы
    // не потому, что снят onerror, а потому, что снято всё.
    const out = clean(`<img src="${OWN_IMAGE}" onerror="steal()">`);
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("steal");
    expect(out).toContain("src=");
  });

  it("выбрасывает картинку с чужого сервера целиком — иначе автор собирал бы IP посетителей", () => {
    const out = clean('<p>before</p><img src="https://tracker.test/pixel.png" alt="x"><p>after</p>');
    expect(out).not.toContain("<img");
    expect(out).not.toContain("tracker.test");
    // Вырезается картинка, а не описание вокруг неё.
    expect(out).toBe("<p>before</p><p>after</p>");
  });

  it("не пускает протокол-относительный адрес «//evil.test» — он ведёт наружу", () => {
    expect(clean('<img src="//evil.test/a.png">')).not.toContain("<img");
  });

  it("не пускает хост, лишь похожий на наш", () => {
    const lookalike = "https://abc.supabase.co.evil.test/storage/v1/object/public/product-images/a.png";
    expect(clean(`<img src="${lookalike}">`)).not.toContain("<img");
  });

  it("не пускает чужой бакет нашего же проекта — картинке описания место в product-images", () => {
    expect(clean(`<img src="${SUPABASE}/storage/v1/object/public/avatars/a.png">`)).not.toContain("<img");
  });

  it("без адреса базы не пускает ни одну внешнюю картинку — отказ, а не «пропустить всё»", () => {
    expect(sanitizeDescription(`<img src="${OWN_IMAGE}">`, "")).not.toContain("<img");
  });

  it("не пропускает javascript: в ссылке", () => {
    const out = sanitizeDescription('<a href="javascript:alert(1)">click</a>');
    expect(out).not.toContain("javascript:");
    // Текст ссылки остаётся — вырезается адрес, а не абзац.
    expect(out).toContain("click");
  });

  it("выбрасывает iframe и style — их наш редактор не вставляет", () => {
    const out = sanitizeDescription('<iframe src="https://evil.test"></iframe><style>*{}</style>');
    expect(out).not.toContain("iframe");
    expect(out).not.toContain("style");
  });

  it("не даёт задать произвольный класс или id", () => {
    const out = sanitizeDescription('<p class="fixed inset-0 z-50" id="x">text</p>');
    expect(out).toBe("<p>text</p>");
  });
});

describe("sanitizeDescription — что должно выжить", () => {
  it("оставляет форматирование текста", () => {
    const html = "<h2>Title</h2><p><strong>bold</strong> <em>italic</em> <s>gone</s></p>";
    expect(sanitizeDescription(html)).toBe(html);
  });

  it("оставляет списки и цитаты", () => {
    const html = "<ul><li>one</li><li>two</li></ul><blockquote>quote</blockquote>";
    expect(sanitizeDescription(html)).toBe(html);
  });

  it("оставляет таблицу целиком, вместе с colspan", () => {
    const html =
      '<table><thead><tr><th colspan="2">Versions</th></tr></thead>' +
      "<tbody><tr><td>1.20</td><td>yes</td></tr></tbody></table>";
    expect(sanitizeDescription(html)).toBe(html);
  });

  it("оставляет картинку из нашего Storage", () => {
    const out = clean(`<img src="${OWN_IMAGE}" alt="screenshot">`);
    expect(out).toContain(OWN_IMAGE);
    expect(out).toContain('alt="screenshot"');
  });

  it("оставляет свой статический файл — на таких стоит засеянный каталог", () => {
    expect(clean('<img src="/portfolio/a.png">')).toContain('src="/portfolio/a.png"');
  });

  it("оставляет ссылку на разрешённую площадку и сам дописывает rel", () => {
    const out = sanitizeDescription('<a href="https://discord.gg/abc" target="_blank">link</a>');
    expect(out).toContain('href="https://discord.gg/abc"');
    // noopener обязателен: без него открытая вкладка получает доступ к
    // window.opener нашей страницы.
    expect(out).toContain("noopener");
    expect(out).toContain("nofollow");
  });

  it("оставляет ссылку внутрь сайта", () => {
    expect(clean('<a href="/@someone">my profile</a>')).toContain('href="/@someone"');
    expect(clean('<a href="https://soucampus.online/marketplace">shop</a>')).toContain(
      'href="https://soucampus.online/marketplace"'
    );
  });
});

// Аудит 2026-11, S-18: описание правится без модерации, поэтому вести
// оно может только на сайт и три площадки.
describe("sanitizeDescription — ссылки наружу", () => {
  it("чужую ссылку превращает в текст, слова остаются", () => {
    const out = clean('<p>Get it <a href="https://evil.test/file.exe">here</a>!</p>');
    expect(out).not.toContain("evil.test");
    expect(out).not.toContain("<a");
    expect(out).toContain("Get it here!");
  });

  it("пускает три площадки вместе с поддоменами", () => {
    for (const href of [
      "https://discord.com/invite/abc",
      "https://www.planetminecraft.com/member/x",
      "https://builtbybit.com/creators/x",
    ]) {
      expect(clean(`<a href="${href}">x</a>`), href).toContain(`href="${href}"`);
    }
  });

  it("не пускает хост, лишь похожий на площадку", () => {
    for (const href of [
      "https://discord.com.evil.test/x",
      "https://notdiscord.com/x",
      "https://discord.com@evil.test/x",
      "https://evil.test/discord.com",
      "http://discord.com/x",
      "//discord.com/x",
      "/\\evil.test",
      "mailto:someone@discord.com",
    ]) {
      expect(clean(`<a href="${href}">x</a>`), href).not.toContain("<a");
    }
  });

  it("ловит адрес, записанный сущностями HTML", () => {
    const out = clean('<a href="https&#58;//evil.test">x</a>');
    expect(out).not.toContain("<a");
  });
});

// S-18, 03.12: data: обходил антивирус, пересборку и очередь.
describe("sanitizeDescription — картинка data:", () => {
  it("вырезает data:, в том числе SVG", () => {
    expect(clean('<img src="data:image/png;base64,iVBORw0KGgo=">')).not.toContain("<img");
    expect(clean('<img src="data:image/svg+xml,%3Csvg%3E">')).not.toContain("<img");
  });
});

describe("descriptionImageSources — разбор как у браузера", () => {
  it("находит картинку, которую пропустила бы регулярка", () => {
    expect(descriptionImageSources('<p><img alt=">" src="https://x/a.png"></p>')).toEqual([
      "https://x/a.png",
    ]);
  });

  it("находит картинку без кавычек, в верхнем регистре и внутри чужого тега", () => {
    expect(descriptionImageSources("<div><IMG SRC=https://x/b.png></div>")).toEqual([
      "https://x/b.png",
    ]);
  });

  it("берёт сырой адрес, до фильтров", () => {
    expect(descriptionImageSources('<img src="https://evil.com/c.png">')).toEqual([
      "https://evil.com/c.png",
    ]);
  });

  it("пустое описание — пустой список", () => {
    expect(descriptionImageSources("<p>text</p>")).toEqual([]);
  });
});

describe("sanitizeDescription — размер картинки (04.12)", () => {
  it("оставляет ширину-число, которую автор вытянул в редакторе", () => {
    expect(clean(`<img src="${OWN_IMAGE}" width="320" height="180">`)).toBe(
      `<img src="${OWN_IMAGE}" width="320" />`
    );
  });

  it("снимает ширину, если это не число", () => {
    expect(clean(`<img src="${OWN_IMAGE}" width="100%;background:url(x)">`)).toBe(
      `<img src="${OWN_IMAGE}" />`
    );
  });
});

// 07.12: ссылка на картинке. Редактор пишет её обёрткой <a href><img></a>
// (LinkedImage в RichTextEditor.tsx) — проверяем, что шлюз и показ видят
// её как любую другую ссылку.
describe("картинка со ссылкой (07.12)", () => {
  const img = `<img src="${OWN_IMAGE}" class="rounded-xl">`;

  it("ссылка на Discord: шлюз пропускает, на витрине остаётся ссылкой", () => {
    const html = `<a href="https://discord.gg/abc">${img}</a>`;
    expect(disallowedDescriptionLinks(html)).toEqual([]);
    const out = clean(html);
    expect(out).toContain('<a href="https://discord.gg/abc"');
    expect(out).toContain("<img");
  });

  it("ссылка на чужой сайт: шлюз отказывает, на витрине — просто картинка", () => {
    const html = `<a href="https://evil.example/x">${img}</a>`;
    expect(disallowedDescriptionLinks(html)).toEqual(["https://evil.example/x"]);
    const out = clean(html);
    expect(out).not.toContain("evil.example");
    expect(out).not.toContain("<a");
    expect(out).toContain("<img");
  });
});
