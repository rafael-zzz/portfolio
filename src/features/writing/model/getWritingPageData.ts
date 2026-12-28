import { getMessages } from "@/i18n";
import type { Locale } from "@/i18n";
import { buildWritingRouteMeta } from "@/i18n/routes";
import {
  getCanonicalWritingEntries,
  getLocalizedWritingEntry,
  renderWritingEntry,
} from "@/features/writing/lib/content";
import { buildIssueNumbers } from "@/features/writing/model/issueNumbers";
import {
  buildTableOfContents,
  estimateReadingMinutes,
  type TocItem,
} from "@/features/writing/model/tableOfContents";
import { getSidebarData } from "@/features/chrome/model/getSidebarData";
import type { SidebarData } from "@/features/chrome/model/sidebarData";
import { getSourceSlug } from "@/shared/lib/contentSlug";
import { buildPageHead, type PageHead } from "@/shared/lib/pageHead";

type RenderedWritingEntry = Awaited<ReturnType<typeof renderWritingEntry>>;

export interface WritingPageData {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
  routeMeta: ReturnType<typeof buildWritingRouteMeta>;
  head: PageHead;
  sidebar: SidebarData;
  entry: NonNullable<Awaited<ReturnType<typeof getLocalizedWritingEntry>>>;
  Content: RenderedWritingEntry["Content"];
  toc: TocItem[];
  issueNumber: number;
  readingMinutes: number;
}

export async function getWritingPageData(
  locale: Locale,
  slug: string,
): Promise<WritingPageData | undefined> {
  const entry = await getLocalizedWritingEntry(locale, slug);

  if (!entry) {
    return undefined;
  }

  const messages = getMessages(locale);
  const issueNumbers = buildIssueNumbers(await getCanonicalWritingEntries());
  const { Content, headings } = await renderWritingEntry(entry.entry);

  return {
    locale,
    messages,
    routeMeta: buildWritingRouteMeta(locale, slug),
    head: buildPageHead(messages.head, {
      title: entry.entry.data.title,
      description: entry.entry.data.description,
      type: "article",
      publishedTime: entry.entry.data.publishedAt.toISOString(),
    }),
    sidebar: await getSidebarData(locale),
    entry,
    Content,
    toc: buildTableOfContents(headings),
    issueNumber: issueNumbers.get(getSourceSlug(entry.entry)) ?? 0,
    readingMinutes: estimateReadingMinutes(entry.entry.body),
  };
}
