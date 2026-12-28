interface MarkdownHeadingLike {
  depth: number;
  slug: string;
  text: string;
}

export interface TocItem {
  id: string;
  label: string;
  depth: 2 | 3;
  /** Matches the counters the article prints before its h2 and h3 headings. */
  number: string;
}

/**
 * Only h2 and h3 are numbered in the article body, so only they are listed.
 * An h3 that appears before any h2 is numbered under section 0, as CSS counters do.
 */
export function buildTableOfContents(headings: MarkdownHeadingLike[]): TocItem[] {
  let section = 0;
  let subsection = 0;
  const items: TocItem[] = [];

  for (const heading of headings) {
    if (heading.depth === 2) {
      section += 1;
      subsection = 0;
      items.push({ id: heading.slug, label: heading.text, depth: 2, number: String(section) });
    } else if (heading.depth === 3) {
      subsection += 1;
      items.push({
        id: heading.slug,
        label: heading.text,
        depth: 3,
        number: `${section}.${subsection}`,
      });
    }
  }

  return items;
}

const WORDS_PER_MINUTE = 200;

/** Rough reading time from the raw markdown body. Never less than one minute. */
export function estimateReadingMinutes(markdownBody: string | undefined): number {
  const words = (markdownBody ?? "").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
