import { visit, SKIP } from "unist-util-visit";

/**
 * Build-time replacement for the script that used to rebuild every article in
 * the browser. Two transformations, both described in CONTENT_AUTHORING.md:
 *
 * 1. A paragraph holding nothing but an image (optionally wrapped in a link)
 *    becomes <figure class="md-figure"> with the alt text as its caption.
 * 2. A heading followed directly by two or more `**Term**: definition`
 *    paragraphs becomes a glossary of <details> items.
 *
 * The glossary is detected by structure, not by the heading's text, so a
 * translated or reworded heading keeps its accordion.
 */

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const MIN_GLOSSARY_ITEMS = 2;

const isElement = (node, tagName) =>
  node?.type === "element" && (tagName === undefined || node.tagName === tagName);

const isWhitespace = (node) => node?.type === "text" && node.value.trim() === "";

const meaningfulChildren = (node) => (node.children ?? []).filter((child) => !isWhitespace(child));

function textContent(node) {
  if (node.type === "text") {
    return node.value;
  }

  return (node.children ?? []).map(textContent).join("");
}

function findLoneImage(node) {
  if (isElement(node, "img")) {
    return node;
  }

  if (isElement(node, "a")) {
    const children = meaningfulChildren(node);
    return children.length === 1 ? findLoneImage(children[0]) : null;
  }

  return null;
}

function toFigure(paragraph) {
  const children = meaningfulChildren(paragraph);

  if (children.length !== 1) {
    return null;
  }

  const image = findLoneImage(children[0]);

  if (!image) {
    return null;
  }

  const alt = String(image.properties?.alt ?? "").trim();
  const figureChildren = [children[0]];

  if (alt) {
    figureChildren.push({
      type: "element",
      tagName: "figcaption",
      properties: { className: ["md-figcaption"] },
      children: [{ type: "text", value: alt }],
    });
  }

  return {
    type: "element",
    tagName: "figure",
    properties: { className: ["md-figure"] },
    children: figureChildren,
  };
}

function toGlossaryItem(paragraph) {
  if (!isElement(paragraph, "p")) {
    return null;
  }

  const [termNode, separatorNode, ...rest] = meaningfulChildren(paragraph);

  if (!isElement(termNode, "strong") || separatorNode?.type !== "text") {
    return null;
  }

  const term = textContent(termNode).trim();
  const firstDefinitionText = separatorNode.value.replace(/^\s*:\s*/, "");

  // No colon after the term means this is ordinary prose that opens in bold.
  if (!term || firstDefinitionText === separatorNode.value) {
    return null;
  }

  const definition = firstDefinitionText
    ? [{ type: "text", value: firstDefinitionText }, ...rest]
    : rest;

  if (definition.length === 0) {
    return null;
  }

  return {
    type: "element",
    tagName: "details",
    properties: { className: ["md-glossary-item"] },
    children: [
      {
        type: "element",
        tagName: "summary",
        properties: {},
        children: [{ type: "text", value: term }],
      },
      {
        type: "element",
        tagName: "p",
        properties: { className: ["md-glossary-copy"] },
        children: definition,
      },
    ],
  };
}

function wrapGlossaries(parent) {
  const children = parent.children ?? [];

  for (let index = 0; index < children.length; index += 1) {
    if (!isElement(children[index]) || !HEADING_TAGS.has(children[index].tagName)) {
      continue;
    }

    const items = [];
    let cursor = index + 1;

    while (cursor < children.length) {
      if (isWhitespace(children[cursor])) {
        cursor += 1;
        continue;
      }

      const item = toGlossaryItem(children[cursor]);

      if (!item) {
        break;
      }

      items.push(item);
      cursor += 1;
    }

    if (items.length < MIN_GLOSSARY_ITEMS) {
      continue;
    }

    children.splice(index + 1, cursor - (index + 1), {
      type: "element",
      tagName: "div",
      properties: { className: ["md-glossary"] },
      children: items,
    });
  }
}

export default function rehypeWritingEnhancements() {
  return (tree) => {
    visit(tree, "element", (node, index, parent) => {
      if (node.tagName !== "p" || !parent || index === undefined) {
        return undefined;
      }

      const figure = toFigure(node);

      if (!figure) {
        return undefined;
      }

      parent.children[index] = figure;
      return SKIP;
    });

    wrapGlossaries(tree);
  };
}
