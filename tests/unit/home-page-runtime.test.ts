import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LocalizedContent } from "@/shared/lib/localizedContent";

vi.mock("@/features/writing/lib/content", () => ({
  getLocalizedWritingEntries: vi.fn(),
}));

vi.mock("@/features/projects/lib/content", () => ({
  getLocalizedProjectEntries: vi.fn(),
}));

import { getHomePageData } from "@/features/home/model/getHomePageData";
import { getLocalizedWritingEntries } from "@/features/writing/lib/content";
import { getLocalizedProjectEntries } from "@/features/projects/lib/content";

type MockWritingEntry = {
  id: string;
  data: {
    locale: "en" | "pt" | "de" | "es";
    sourceSlug?: string;
    title: string;
    description: string;
    publishedAt: Date;
    draft: boolean;
    featured: boolean;
    tags: string[];
  };
};

type MockProjectEntry = {
  id: string;
  data: {
    locale: "en" | "pt" | "de" | "es";
    sourceSlug?: string;
    title: string;
    summary: string;
    role: string;
    status: string;
    stack: string[];
    year: number;
    featured: boolean;
    sortOrder: number;
    repoUrl?: string;
  };
};

const mockedGetLocalizedWritingEntries = vi.mocked(getLocalizedWritingEntries);
const mockedGetLocalizedProjectEntries = vi.mocked(getLocalizedProjectEntries);

function createWritingEntry(slug: string, featured: boolean): LocalizedContent<MockWritingEntry> {
  return {
    routeLocale: "en",
    contentLocale: "en",
    isFallback: false,
    entry: {
      id: `en/${slug}.md`,
      data: {
        locale: "en",
        title: slug,
        description: `${slug}-desc`,
        publishedAt: new Date("2026-01-01"),
        draft: false,
        featured,
        tags: ["security"],
      },
    },
  };
}

function createProjectEntry(slug: string, featured: boolean): LocalizedContent<MockProjectEntry> {
  return {
    routeLocale: "en",
    contentLocale: "en",
    isFallback: false,
    entry: {
      id: `en/${slug}.md`,
      data: {
        locale: "en",
        title: slug,
        summary: `${slug}-summary`,
        role: "builder",
        status: "shipped",
        stack: ["TypeScript"],
        year: 2026,
        featured,
        sortOrder: 0,
        repoUrl: `https://example.com/${slug}`,
      },
    },
  };
}

describe("home page data", () => {
  beforeEach(() => {
    mockedGetLocalizedWritingEntries.mockReset();
    mockedGetLocalizedProjectEntries.mockReset();
  });

  it("returns featured writing and project cards for english home", async () => {
    mockedGetLocalizedWritingEntries.mockResolvedValue([
      createWritingEntry("featured-1", true),
      createWritingEntry("featured-2", true),
      createWritingEntry("featured-3", true),
      createWritingEntry("non-featured", false),
    ]);
    mockedGetLocalizedProjectEntries.mockResolvedValue([
      createProjectEntry("project-1", true),
      createProjectEntry("project-2", true),
      createProjectEntry("project-3", false),
    ]);

    const pageData = await getHomePageData("en");

    expect(pageData.writingEntries).toHaveLength(3);
    expect(pageData.projectCards).toHaveLength(2);
    expect(pageData.writingEntries[0]?.href).toBe("/en/writing/featured-1");
    expect(pageData.projectCards[0]?.repoUrl).toBe("https://example.com/project-1");
    expect(pageData.messages.home.hero.heading.length).toBeGreaterThan(0);

    // Totals count the whole archive, not just the featured slice.
    expect(pageData.writingTotal).toBe(4);
    expect(pageData.projectTotal).toBe(3);
    // Mock entries are newest first, so the first of four is issue 4.
    expect(pageData.writingEntries.map((entry) => entry.issueNumber)).toEqual([4, 3, 2]);
    expect(pageData.projectCards[0]?.slug).toBe("project-1");

    expect(pageData.head.title).toBe(pageData.messages.head.title);
    expect(pageData.sidebar.writing.map((link) => link.href)).toEqual([
      "/en/writing/featured-1",
      "/en/writing/featured-2",
      "/en/writing/featured-3",
    ]);
    expect(pageData.sidebar.projects[0]).toMatchObject({
      label: "project-1.sh",
      href: "https://example.com/project-1",
      isExternal: true,
    });
  });
});
