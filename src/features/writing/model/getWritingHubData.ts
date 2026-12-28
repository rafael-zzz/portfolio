import { getMessages } from "@/i18n";
import type { Locale } from "@/i18n";
import { buildStaticRouteMeta } from "@/i18n/routes";
import { getLocalizedWritingEntries } from "@/features/writing/lib/content";
import {
  buildWritingPreviews,
  type WritingPreview,
} from "@/features/writing/model/writingPreviews";
import { getSidebarData } from "@/features/chrome/model/getSidebarData";
import type { SidebarData } from "@/features/chrome/model/sidebarData";
import { hasFallbackContent } from "@/shared/lib/localizedContent";
import { buildPageHead, type PageHead } from "@/shared/lib/pageHead";

export interface WritingHubData {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
  routeMeta: ReturnType<typeof buildStaticRouteMeta>;
  head: PageHead;
  sidebar: SidebarData;
  entries: WritingPreview[];
  hasFallback: boolean;
}

export async function getWritingHubData(locale: Locale): Promise<WritingHubData> {
  const messages = getMessages(locale);
  const entries = await getLocalizedWritingEntries(locale);

  return {
    locale,
    messages,
    routeMeta: buildStaticRouteMeta(locale, "writing"),
    head: buildPageHead(messages.head, {
      title: messages.writing.page.title,
      description: messages.writing.page.summary,
    }),
    sidebar: await getSidebarData(locale),
    entries: buildWritingPreviews(locale, entries),
    hasFallback: hasFallbackContent(entries),
  };
}
