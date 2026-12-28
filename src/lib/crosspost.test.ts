import { describe, expect, it } from "vitest";
import { buildListing, convertHtml, fillData, forbiddenMentions, formAnswers, formUrl, plainToHtml, PLATFORM_KEYS, withRoles, type ListingSource } from "@/lib/crosspost";

const source: ListingSource = {
  kind: "map",
  slug: "hollow-wharf",
  title: "Hollow Wharf",
  summary: "A foggy pirate harbour.",
  descriptionHtml:
    '<h2>Inside</h2><p>Ships &amp; <strong>taverns</strong>.</p><ul><li><p>Docks</p></li><li><p>Caves</p></li></ul><p>See <a href="/marketplace">our shop</a> or https://soucampus.online/contact</p>',
  images: [],
  priceCents: 300,
  facts: [
    { label: "Minecraft", value: "1.21" },
    { label: "Files", value: "Java world" },
  ],
};

describe("convertHtml", () => {
  it("turns the description into BBCode", () => {
    expect(convertHtml(source.descriptionHtml, "bbcode", true)).toBe(
      "[b]Inside[/b]\n\nShips & [b]taverns[/b].\n\n[list]\n[*]Docks\n[*]Caves\n[/list]\n\nSee [url=https://soucampus.online/marketplace]our shop[/url] or https://soucampus.online/contact",
    );
  });

  it("numbers ordered lists in plain text", () => {
    expect(convertHtml("<ol><li>One</li><li>Two</li></ol>", "text", false)).toBe("1. One\n2. Two");
  });

  it("joins a list the editor split in two", () => {
    expect(convertHtml("<ul><li>One</li></ul><ul><li>Two</li></ul>", "text", false)).toBe("- One\n- Two");
  });

  it("drops pictures and keeps escaped angle brackets", () => {
    expect(convertHtml('<p>a &lt;b&gt;</p><img src="x">', "text", false)).toBe("a <b>");
  });
});

describe("buildListing", () => {
  it("gives every platform its own text", () => {
    const bodies = PLATFORM_KEYS.map((key) => buildListing(key, source).body);
    expect(new Set(bodies).size).toBe(PLATFORM_KEYS.length);
  });

  it("never leaves our links where they are banned", () => {
    for (const key of ["mcmodels", "chunkfactory"] as const) {
      const { body } = buildListing(key, source);
      expect(body).not.toMatch(/https?:|soucampus\.online|discord/i);
      expect(body).toContain("our shop");
    }
  });

  it("sends Planet Minecraft readers to the map page and Discord", () => {
    const { body } = buildListing("pmc", source);
    expect(body).toContain("[url=https://soucampus.online/marketplace/hollow-wharf?utm_source=planetminecraft]Buy it on our website[/url]");
    expect(body).toContain("This is a paid map.");
    expect(buildListing("pmc", { ...source, priceCents: null }).body).not.toMatch(/paid map|free/i);
    expect(body).toContain("Join our Discord");
    expect(buildListing("pmc", { ...source, priceCents: 0 }).body).toMatch(/sign in on our website and join our Discord[^]*Download it free/);
    expect(buildListing("pmc", { ...source, kind: "work" }).body).toContain("/portfolio/hollow-wharf?");
  });

  it("gives BuiltByBit the banners and Discord links, but never our site", () => {
    const pic = (name: string) => `https://x.supabase.co/${name}.png`;
    const linked = (href: string, name: string) => `<a href="${href}"><img src="${pic(name)}"></a>`;
    const invite = "https://discord.com/invite/abc";
    const withBanners: ListingSource = {
      ...source,
      descriptionHtml: `<img src="${pic("about")}">${source.descriptionHtml}${linked("/contact", "facts")}${linked(invite, "custom")}${linked(invite, "support")}<p>Fake <a href="https://evil.com/discord.com/x">link</a></p>`,
      textImages: [
        { url: pic("about"), hash: "caab19ca4a5bf4bc", role: "heading" },
        { url: pic("facts"), hash: "f", role: "covered" },
        { url: pic("custom"), hash: "45800bb8193af84a", role: "covered" },
        { url: pic("support"), hash: "f996470c65a68ed1", role: "covered" },
      ],
    };
    const { body } = buildListing("bbb", withRoles("bbb", withBanners, {}));
    expect(body).toContain(`[img]${pic("about")}[/img]`);
    expect(body).toContain(`[url=${invite}][img]${pic("support")}[/img][/url]`);
    // Баннер вёл на наш сайт: картинка остаётся, ссылка — нет.
    expect(body).toContain(`\n[img]${pic("facts")}[/img]`);
    expect(body).not.toMatch(/soucampus\.online|evil\.com|custom\.png/);
    // Баннер поддержки есть — текстовый блок о том же не нужен.
    expect(body).not.toContain("Any problem?");
    expect(forbiddenMentions("bbb", body)).toEqual([]);

    // Включённый для BuiltByBit баннер услуг не попадает на Planet Minecraft.
    const saved = { "bbb:45800bb8193af84a": "picture" as const };
    expect(buildListing("bbb", withRoles("bbb", withBanners, saved)).body).toContain("custom.png");
    expect(buildListing("pmc", withRoles("pmc", withBanners, saved)).body).not.toContain("custom.png");
  });

  it("without the support banner BuiltByBit gets a text with the invite", () => {
    expect(buildListing("bbb", source).body).toMatch(/Any problem\?[^]*\[url=https:\/\/discord\.[^]*Join our Discord/);
  });

  it("leaves our terms and ready-made blocks out of MCModels", () => {
    const html = "<h2>📜 Usage</h2><p>Free to use.</p><h2>Setup</h2><p>Paste it.</p>";
    const { body } = buildListing("mcmodels", { ...source, descriptionHtml: html });
    expect(body).not.toMatch(/Usage|Free to use|Any problem/);
    expect(body).toContain("Paste it.");
    expect(buildListing("bbb", { ...source, descriptionHtml: html }).body).toContain("Free to use.");
  });

  it("puts what is inside first on BuiltByBit", () => {
    const { body } = buildListing("bbb", source);
    expect(body.indexOf("What you get")).toBeLessThan(body.indexOf("taverns"));
  });

  it("gives BuiltByBit the summary as its own one-line field", () => {
    const listing = buildListing("bbb", { ...source, summary: "A foggy\nharbour. discord.gg/abc" });
    expect(listing.summary).toBe("A foggy harbour.");
    expect(listing.body).not.toContain("foggy");
    expect(buildListing("pmc", source).summary).toBeUndefined();
  });
});

describe("formAnswers", () => {
  const specs = {
    mcVersions: ["1.21"],
    mapTypes: ["Hub", "Spawn"],
    gameModes: ["Adventure", "Survival"],
    themes: ["Desert", "Nordic", "Pirate", "Winter"],
    mapSize: "Large",
    fileFormats: ["Java world", "Litematica"],
    tags: [],
    fileSizeBytes: 250_000_000,
    publishedAt: null,
  };
  const answer = (label: string, s: ListingSource = { ...source, specs, price: "€3" }) =>
    formAnswers("bbb", s).find((a) => a.label === label);

  it("picks only options BuiltByBit has, within its limits", () => {
    expect(answer("Type")?.value).toBe("Spawn");
    expect(answer("Game mode")?.value).toBe("Survival");
    expect(answer("Theme")?.value).toBe("Viking, Pirate");
    expect(answer("File formats")?.value).toBe("Java world");
    expect(answer("Tags")?.value).toBe("hub, spawn, desert, nordic, pirate, winter");
  });

  it("shows the price and warns about a file that is too big", () => {
    expect(answer("Free or paid")?.value).toBe("Paid, $3.99");
    expect(answer("Free or paid", { ...source, specs, priceCents: 0 })?.value).toBe("Allow free downloads");
    expect(answer("Map file")?.warning).toContain("200 MB");
  });

  it("stays empty for forms we haven't seen", () => {
    expect(formAnswers("mcmodels", { ...source, specs })).toEqual([]);
  });

  it("counts the six tags ChunkFactory asks for", () => {
    const cf = (s: typeof specs) => formAnswers("chunkfactory", { ...source, specs: s });
    expect(cf(specs)[0]).toMatchObject({ label: "Category", value: "Hubs" });
    expect(cf(specs).find((a) => a.label === "Tags")?.warning).toBeUndefined();
    const few = { ...specs, mapTypes: ["Spawn"], gameModes: [], themes: ["Pirate"] };
    expect(cf(few).find((a) => a.label === "Tags")?.warning).toContain("Add 4 more");
  });
});

it("leaves paid offers out where services are banned", () => {
  const html = "<h2>Extra?</h2><p>I can add a room for a small fee, 5–15€.</p><h2>Setup</h2><p>Paste it.</p>";
  const body = (key: "pmc" | "bbb" | "chunkfactory") => buildListing(key, { ...source, descriptionHtml: html }).body;
  for (const key of ["pmc", "bbb"] as const) {
    expect(body(key)).not.toMatch(/Extra|fee/);
    expect(body(key)).toContain("[b]Setup[/b]\n\nPaste it.");
  }
  expect(body("chunkfactory")).toContain("small fee");
});

describe("fillData", () => {
  const data = (priceCents: number | null) =>
    fillData("pmc", { ...source, priceCents, images: ["/a.png"] }, buildListing("pmc", source));
  it("carries the text, full picture addresses and a link that says when the map is paid", () => {
    expect(data(0)).toMatchObject({ soucampus: 1, platform: "pmc", title: "Hollow Wharf", images: ["https://soucampus.online/a.png"] });
    expect(data(0).link?.url).toContain("/marketplace/hollow-wharf?utm_source=planetminecraft");
    expect(data(0).link?.title).not.toContain("Buy");
    expect(data(300).link).toEqual({
      url: "https://soucampus.online/marketplace/hollow-wharf?utm_source=planetminecraft",
      title: "Buy on SouCampus Builds",
    });
    expect(data(null).link).toBeUndefined();
  });
  it("answers the BuiltByBit and ChunkFactory forms in their own words", () => {
    const specs = {
      mcVersions: ["26.3", "1.21.11", "1.21.8"], mapTypes: ["Spawn", "Hub"], gameModes: ["Adventure", "Survival"],
      themes: ["Futuristic", "Desert"], mapSize: "Large", fileFormats: ["Schematic", "Litematica"], tags: [],
      fileSizeBytes: null, publishedAt: null,
    };
    const answers = (key: "bbb" | "chunkfactory", more = {}) =>
      fillData(key, { ...source, specs, size: "150 × 150", ...more }, buildListing(key, source)).answers;
    // Первый тип с известной категорией — Spawn, ближе всего Hubs.
    expect(formUrl("chunkfactory", { ...source, specs })).toBe("https://chunkfactory.com/categories/hubs.5/add");
    expect(formUrl("chunkfactory", source)).toContain("structures.14/add");
    expect(answers("bbb")).toEqual({
      type: ["Spawn"], modes: ["Survival"], themes: ["Sci-fi"], size: ["Large"], formats: ["Schematic"],
      versions: specs.mcVersions, free: false, price: "3.99",
    });
    expect(answers("chunkfactory")).toEqual({
      themes: ["Science Fiction"], versions: ["26.3", "1.21"], size: [150, null, 150], price: "3.00",
    });
    expect(answers("chunkfactory", { fileSize: { length: 400, height: 90, width: 400 } })).toMatchObject({ size: [400, 90, 400] });
  });

  it("cuts a long summary at the end of a sentence", () => {
    const summary = `Short first sentence. ${"x".repeat(100)}.`;
    expect(buildListing("bbb", { ...source, summary }).summary).toBe("Short first sentence.");
    expect(buildListing("pmc", { ...source, summary }).body).toContain("xxx");
  });

  it("offers no paid work on Planet Minecraft", () => {
    expect(data(0).body).not.toContain("€25");
  });
});

describe("forbiddenMentions", () => {
  it("finds a link typed by hand", () => {
    expect(forbiddenMentions("chunkfactory", "Join discord.gg/abc")).toEqual(["discord.gg/abc"]);
    expect(forbiddenMentions("bbb", "Join discord.gg/abc")).toEqual([]);
    expect(forbiddenMentions("bbb", "[url=https://soucampus.online/contact]Us[/url]")).toEqual(["https://soucampus.online/contact"]);
    expect(forbiddenMentions("pmc", "Join discord.gg/abc")).toEqual([]);
  });
});

it("plainToHtml escapes text and keeps paragraphs", () => {
  expect(plainToHtml("a < b\n\nc\nd")).toBe("<p>a &lt; b</p><p>c<br>d</p>");
});
