import { describe, expect, it } from "vitest";
import { buildPageHead } from "@/shared/lib/pageHead";

const siteHead = { title: "Raf's Portfolio", description: "Site description." };

describe("page head", () => {
  it("uses the site name alone when the page has no title of its own", () => {
    expect(buildPageHead(siteHead)).toEqual({
      title: "Raf's Portfolio",
      description: "Site description.",
      type: "website",
      publishedTime: undefined,
    });
  });

  it("puts the page title before the site name and keeps the page description", () => {
    const head = buildPageHead(siteHead, {
      title: "Breaking AI",
      description: "Notes on adversarial attacks.",
      type: "article",
      publishedTime: "2026-03-05T00:00:00.000Z",
    });

    expect(head.title).toBe("Breaking AI | Raf's Portfolio");
    expect(head.description).toBe("Notes on adversarial attacks.");
    expect(head.type).toBe("article");
    expect(head.publishedTime).toBe("2026-03-05T00:00:00.000Z");
  });

  it("falls back to the site description when the page has none", () => {
    expect(buildPageHead(siteHead, { title: "Projects" }).description).toBe("Site description.");
  });
});
