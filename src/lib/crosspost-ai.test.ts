import { afterEach, describe, expect, it, vi } from "vitest";
import { PLATFORM_KEYS, type ListingSource } from "@/lib/crosspost";
import { aiAllowed, buildMessages, listingFromAnswer, writeListing } from "@/lib/crosspost-ai";

const source: ListingSource = {
  kind: "map",
  slug: "hollow-wharf",
  title: "Hollow Wharf",
  summary: "A foggy pirate harbour.",
  descriptionHtml: "<p>Ships.</p>",
  images: ["https://x.supabase.co/a.webp", "/portfolio/b.jpeg", "/c", "/d", "/e"],
  priceCents: 300,
  facts: [{ label: "Files", value: "Java world" }],
};
const answer = JSON.stringify({
  title: "Hollow Wharf",
  summary: "A harbour in the fog.",
  description: '<p>Docks and <strong>taverns</strong>. discord.gg/abc</p><script>alert(1)</script>',
});
const reply = (status: number, content?: string) =>
  new Response(JSON.stringify(content ? { choices: [{ message: { content } }] } : { detail: "no" }), { status });

afterEach(() => vi.unstubAllGlobals());

it("is off where AI is banned", () => {
  expect(PLATFORM_KEYS.filter((key) => !aiAllowed(key))).toEqual(["mcmodels"]);
});

it("sends the notes and at most four absolute picture links", () => {
  const parts = buildMessages("bbb", source, "есть маяк")[1].content as { type: string; text?: string; image_url?: string }[];
  expect(parts[0].text).toContain("есть маяк");
  const urls = parts.slice(1).map((p) => p.image_url);
  expect(urls).toHaveLength(4);
  expect(urls[1]).toBe("https://soucampus.online/portfolio/b.jpeg");
});

describe("listingFromAnswer", () => {
  it("keeps our facts, drops scripts and banned links", () => {
    const listing = listingFromAnswer("bbb", source, answer);
    expect(listing?.summary).toBe("A harbour in the fog.");
    expect(listing?.body).toContain("Files: Java world");
    expect(listing?.body).toContain("[b]taverns[/b]");
    expect(listing?.body).not.toMatch(/alert|discord/);
  });

  it("refuses a broken or empty answer", () => {
    expect(listingFromAnswer("bbb", source, "sorry")).toBeNull();
    expect(listingFromAnswer("bbb", source, "null")).toBeNull();
    expect(listingFromAnswer("bbb", source, '{"title":"a","summary":"b","description":""}')).toBeNull();
  });
});

describe("writeListing", () => {
  it("tries again without pictures when they are refused", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(400)).mockResolvedValueOnce(reply(200, answer));
    vi.stubGlobal("fetch", fetchMock);
    const result = await writeListing("k", "pmc", source, "");
    expect(result).toMatchObject({ sawPictures: false, listing: { title: "Hollow Wharf" } });
    expect(fetchMock.mock.calls[1][1].body).not.toContain("image_url");
  });

  it("explains a bad key and a reached limit", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(429)));
    expect(await writeListing("k", "pmc", source, "")).toMatchObject({ error: expect.stringContaining("MISTRAL_API_KEY") });
    expect(await writeListing("k", "pmc", source, "")).toMatchObject({ error: expect.stringContaining("limit") });
  });
});
