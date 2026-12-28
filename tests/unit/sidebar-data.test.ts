import { describe, expect, it } from "vitest";
import { buildSidebarData } from "@/features/chrome/model/sidebarData";
import { buildIssueNumbers } from "@/features/writing/model/issueNumbers";

function writing(locale: "en" | "pt", slug: string, title: string, sourceSlug?: string) {
  return {
    routeLocale: "pt" as const,
    contentLocale: locale,
    isFallback: locale !== "pt",
    entry: { id: `${locale}/${slug}.md`, data: { locale, title, sourceSlug } },
  };
}

function project(slug: string, title: string, repoUrl?: string) {
  return {
    routeLocale: "pt" as const,
    contentLocale: "en" as const,
    isFallback: true,
    entry: { id: `en/${slug}.md`, data: { locale: "en" as const, title, repoUrl } },
  };
}

describe("sidebar data", () => {
  it("links writing entries by source slug on the requested locale", () => {
    const data = buildSidebarData(
      "pt",
      [
        writing("pt", "quebrando-ia", "Quebrando IA", "breaking_ai"),
        writing("en", "intro", "Intro"),
      ],
      [],
    );

    expect(data.writing).toEqual([
      {
        id: "writing-breaking_ai",
        label: "Quebrando IA",
        href: "/pt/writing/breaking_ai",
        isExternal: false,
      },
      { id: "writing-intro", label: "Intro", href: "/pt/writing/intro", isExternal: false },
    ]);
  });

  it("sends projects with a repository there and the rest to the hub", () => {
    const data = buildSidebarData(
      "pt",
      [],
      [project("krypto", "Krypto", "https://example.com/krypto"), project("draft", "Draft")],
    );

    expect(data.projects).toEqual([
      {
        id: "project-krypto",
        label: "krypto.sh",
        href: "https://example.com/krypto",
        isExternal: true,
      },
      { id: "project-draft", label: "Draft", href: "/pt/projects", isExternal: false },
    ]);
  });

  it("lists at most three entries per folder", () => {
    const entries = ["a", "b", "c", "d"].map((slug) => writing("en", slug, slug));
    expect(buildSidebarData("pt", entries, []).writing).toHaveLength(3);
  });
});

describe("issue numbers", () => {
  it("counts up from the oldest entry and keys translations by source slug", () => {
    const numbers = buildIssueNumbers([
      { id: "pt/terceiro.md", data: { locale: "pt", sourceSlug: "third" } },
      { id: "en/second.md", data: { locale: "en" } },
      { id: "en/first.md", data: { locale: "en" } },
    ]);

    expect(Object.fromEntries(numbers)).toEqual({ third: 3, second: 2, first: 1 });
  });
});
