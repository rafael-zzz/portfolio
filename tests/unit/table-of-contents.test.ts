import { describe, expect, it } from "vitest";
import {
  buildTableOfContents,
  estimateReadingMinutes,
} from "@/features/writing/model/tableOfContents";

describe("table of contents", () => {
  it("lists h2 and h3 only and numbers them like the article counters", () => {
    const toc = buildTableOfContents([
      { depth: 4, slug: "introduction", text: "Introduction" },
      { depth: 2, slug: "starting-out", text: "Starting out" },
      { depth: 2, slug: "modeling", text: "Modeling the Model" },
      { depth: 3, slug: "training", text: "The Training Process" },
      { depth: 3, slug: "inference", text: "The Inference Process" },
      { depth: 5, slug: "aside", text: "Aside" },
      { depth: 2, slug: "defenses", text: "Modern Defenses" },
      { depth: 3, slug: "guardrails", text: "Guardrails" },
    ]);

    expect(toc.map((item) => `${item.number} ${item.id}`)).toEqual([
      "1 starting-out",
      "2 modeling",
      "2.1 training",
      "2.2 inference",
      "3 defenses",
      "3.1 guardrails",
    ]);
    expect(toc[2]).toEqual({
      id: "training",
      label: "The Training Process",
      depth: 3,
      number: "2.1",
    });
  });

  it("returns nothing for an entry without sections", () => {
    expect(buildTableOfContents([{ depth: 4, slug: "note", text: "Note" }])).toEqual([]);
  });
});

describe("reading time", () => {
  it("rounds to whole minutes at 200 words per minute", () => {
    expect(estimateReadingMinutes(Array(900).fill("word").join(" "))).toBe(5);
  });

  it("never reports less than a minute", () => {
    expect(estimateReadingMinutes("short note")).toBe(1);
    expect(estimateReadingMinutes(undefined)).toBe(1);
  });
});
