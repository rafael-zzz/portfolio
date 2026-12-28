import { describe, expect, it } from "vitest";
import { getContentSlugFromEntry, getSourceSlug } from "@/shared/lib/contentSlug";

describe("content slug helpers", () => {
  it("derives route slug from locale-prefixed content ids", () => {
    const localizedEntry = {
      id: "de/introduction.md",
      data: { locale: "de" as const },
    };

    expect(getContentSlugFromEntry(localizedEntry)).toBe("introduction");
  });

  it("keeps plain ids when no locale prefix is present", () => {
    const plainEntry = {
      id: "systems-notes.md",
      data: { locale: "en" as const },
    };

    expect(getContentSlugFromEntry(plainEntry)).toBe("systems-notes");
  });

  it("prefers sourceSlug when localized content defines one", () => {
    const localizedEntry = {
      id: "de/einleitung.md",
      data: {
        locale: "de" as const,
        sourceSlug: "introduction",
      },
    };

    expect(getSourceSlug(localizedEntry)).toBe("introduction");
  });
});
