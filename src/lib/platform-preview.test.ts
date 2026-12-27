import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderBBCode } from "@/components/PlatformPreview";

const html = (s: string) => renderToStaticMarkup(createElement(Fragment, null, ...renderBBCode(s, "")));

describe("renderBBCode", () => {
  it("draws bold, lists and links", () => {
    const out = html("[b]Hi[/b]\n[list]\n[*]One\n[*]Two\n[/list]\n[url=https://a.b]x[/url]");
    expect(out).toContain("<strong>Hi</strong>");
    expect(out.match(/<li>/g)).toHaveLength(2);
    expect(out).toContain('href="https://a.b"');
  });
  it("shows a broken tag as text and never links to scripts", () => {
    expect(html("[b]Hi")).toContain("[b]");
    expect(html("[url=javascript:alert(1)]x[/url]")).not.toContain("href");
  });
});
