import { describe, expect, it } from "vitest";
import { buildListing, defaultBlocks, findSize, type ListingSource } from "@/lib/crosspost";
import { draftProblems, siteProblems } from "@/lib/crosspost-checks";

const source: ListingSource = {
  kind: "map",
  slug: "hollow-wharf",
  title: "Hollow Wharf",
  summary: "A foggy pirate harbour.",
  descriptionHtml: "<p>Size: 50 × 50 blocks</p><p>Minecraft 26.3</p>",
  images: [],
  priceCents: 300,
  price: "€3",
  size: "50 × 50",
  otherTitles: ["Crownhill"],
  specs: {
    mcVersions: ["26.3"], mapTypes: [], gameModes: [], themes: [], mapSize: null,
    fileFormats: [], tags: [], fileSizeBytes: null, publishedAt: null,
  },
  facts: [{ label: "Minecraft versions", value: "26.3" }],
};
const text = (descriptionHtml: string) => siteProblems({ ...source, descriptionHtml }).join("\n");

describe("siteProblems", () => {
  it("is quiet when everything matches", () => expect(siteProblems(source)).toEqual([]));

  it("notices another map's name and a wrong version", () => {
    expect(text("<p>I can add it to Crownhill</p>")).toContain("Crownhill");
    expect(text("<p>Minecraft: 1.26.3</p>")).toContain("1.26.3");
  });

  it("lets the playable area be smaller than the file, but not bigger", () => {
    const file = (length: number, width: number) =>
      siteProblems({ ...source, size: "50 × 60", fileSize: { length, height: 30, width } });
    expect(file(60, 50)).toEqual([]);
    expect(file(400, 400)).toEqual([]);
    expect(file(55, 50).join()).toContain("55 × 50");
    expect(siteProblems({ ...source, size: undefined }).join()).toContain("No size");
  });
});

describe("draftProblems", () => {
  it("is quiet about every text we build", () => {
    for (const key of ["pmc", "bbb", "mcmodels", "chunkfactory"] as const) {
      const blocks = defaultBlocks(key);
      expect(draftProblems(key, source, buildListing(key, source, blocks), blocks)).toEqual([]);
    }
  });

  it("notices a made-up number and a banned mention", () => {
    const listing = { title: "Hollow Wharf", body: "Over 400 chests. Ask on Discord." };
    const found = draftProblems("chunkfactory", source, listing, []).join("\n");
    expect(found).toContain("400");
    expect(found.toLowerCase()).toContain("discord");
  });
});

it("flags paid offers where services are banned", () => {
  const listing = { title: "Hollow Wharf", body: "I can add a room for a small fee, usually 5–15€." };
  expect(draftProblems("pmc", source, listing, []).join()).toContain("5–15€");
  expect(draftProblems("bbb", source, listing, []).join()).toContain("5–15€");
  expect(draftProblems("chunkfactory", source, listing, []).join()).not.toContain("paid services");
});

describe("saved blocks", () => {
  it("adds only the ones that are on", () => {
    const make = (on: boolean) =>
      buildListing("bbb", source, [{ id: "a", title: "A", text: "Ask me anything", on }]).body;
    expect(make(true)).toContain("Ask me anything");
    expect(make(false)).not.toContain("Ask me anything");
  });
});

describe("pictures inside the description", () => {
  const url = "https://x.supabase.co/a.png";
  const body = (role: "heading" | "covered" | "picture") =>
    buildListing("pmc", {
      ...source,
      descriptionHtml: `<img src="${url}"><p>Size: 50 × 50 blocks</p>`,
      textImages: [{ url, hash: "h", role }],
    }).body;
  it("keeps a picture and drops a banner that is said in words", () => {
    expect(body("picture")).toContain(url);
    expect(body("covered")).not.toContain(url);
    expect(body("heading")).toMatch(/about the build/i);
  });
});

describe("findSize", () => {
  it("reads the size from the text", () => {
    expect(findSize("Size: 150x150 blocks")).toBe("150 × 150");
    expect(findSize("no size here")).toBeUndefined();
  });
});
