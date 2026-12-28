import { describe, expect, it } from "vitest";
import rehypeWritingEnhancements from "@/features/writing/lib/rehypeWritingEnhancements.mjs";

interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

const text = (value: string): Node => ({ type: "text", value });
const el = (tagName: string, children: Node[] = [], properties = {}): Node => ({
  type: "element",
  tagName,
  properties,
  children,
});
const term = (name: string, definition: string) =>
  el("p", [el("strong", [text(name)]), text(`: ${definition}`)]);

function transform(children: Node[]): Node[] {
  const tree: Node = { type: "root", children };
  rehypeWritingEnhancements()(tree);
  return tree.children ?? [];
}

const classOf = (node: Node) => (node.properties?.className as string[] | undefined)?.join(" ");

describe("glossary", () => {
  it("turns term paragraphs under a heading into collapsed details", () => {
    const [heading, glossary, after] = transform([
      el("h4", [text("Conceitos que importam")]),
      text("\n"),
      term("Token", "A discrete unit of text."),
      text("\n"),
      term("Mutator", "A function that rewrites prompts."),
      el("h2", [text("Next section")]),
    ]);

    expect(heading.tagName).toBe("h4");
    expect(classOf(glossary)).toBe("md-glossary");
    expect(glossary.children).toHaveLength(2);
    expect(after.tagName).toBe("h2");

    const [first] = glossary.children ?? [];
    expect(first.tagName).toBe("details");
    expect(first.properties?.open).toBeUndefined();
    expect(first.children?.[0]).toEqual(el("summary", [text("Token")]));
    expect(classOf(first.children?.[1] as Node)).toBe("md-glossary-copy");
    expect(first.children?.[1].children).toEqual([text("A discrete unit of text.")]);
  });

  it("keeps inline markup inside a definition", () => {
    const [, glossary] = transform([
      el("h4", [text("Key Concepts")]),
      el("p", [el("strong", [text("Loss")]), text(": see "), el("code", [text("loss()")])]),
      term("Token", "A unit."),
    ]);

    expect(glossary.children?.[0].children?.[1].children).toEqual([
      text("see "),
      el("code", [text("loss()")]),
    ]);
  });

  it("leaves a single bold-led paragraph alone", () => {
    const result = transform([el("h2", [text("Notes")]), term("Important", "read this first.")]);

    expect(result.map((node) => node.tagName)).toEqual(["h2", "p"]);
  });

  it("ignores bold-led prose that has no colon after the term", () => {
    const result = transform([
      el("h2", [text("Notes")]),
      el("p", [el("strong", [text("First")]), text(" we set up the lab.")]),
      el("p", [el("strong", [text("Then")]), text(" we ran the attack.")]),
    ]);

    expect(result.map((node) => node.tagName)).toEqual(["h2", "p", "p"]);
  });

  it("only looks directly under a heading", () => {
    const result = transform([
      el("h2", [text("Notes")]),
      el("p", [text("Some context first.")]),
      term("Token", "A unit."),
      term("Mutator", "A function."),
    ]);

    expect(result.map((node) => node.tagName)).toEqual(["h2", "p", "p", "p"]);
  });
});

describe("figures", () => {
  it("wraps a lone image and captions it with its alt text", () => {
    const image = el("img", [], { src: "/writing/a/diagram.png", alt: "Solution Architecture" });
    const [figure] = transform([el("p", [image])]);

    expect(figure.tagName).toBe("figure");
    expect(classOf(figure)).toBe("md-figure");
    expect(figure.children?.[0]).toBe(image);
    expect(figure.children?.[1]).toEqual(
      el("figcaption", [text("Solution Architecture")], { className: ["md-figcaption"] }),
    );
  });

  it("keeps the link around a linked image and omits an empty caption", () => {
    const link = el("a", [el("img", [], { src: "/a.png", alt: "" })], { href: "/a.png" });
    const [figure] = transform([el("p", [link])]);

    expect(figure.tagName).toBe("figure");
    expect(figure.children).toEqual([link]);
  });

  it("leaves an image that shares its paragraph with text", () => {
    const [paragraph] = transform([
      el("p", [el("img", [], { src: "/a.png", alt: "Inline" }), text(" with a sentence.")]),
    ]);

    expect(paragraph.tagName).toBe("p");
  });
});
