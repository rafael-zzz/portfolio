import { getMessages } from "@/i18n";
import type { Locale } from "@/i18n";
import { buildStaticRouteMeta } from "@/i18n/routes";
import { getLocalizedWritingEntries } from "@/features/writing/lib/content";
import { buildIssueNumbers } from "@/features/writing/model/issueNumbers";
import {
  buildWritingPreviews,
  type WritingPreview,
} from "@/features/writing/model/writingPreviews";
import { getLocalizedProjectEntries } from "@/features/projects/lib/content";
import { buildProjectCards, type ProjectCard } from "@/features/projects/model/projectCards";
import { buildSidebarData, type SidebarData } from "@/features/chrome/model/sidebarData";
import { buildPageHead, type PageHead } from "@/shared/lib/pageHead";

/** Featured cards shown per section on the home page. */
const FEATURED_LIMIT = 3;

export interface HomePageData {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
  routeMeta: ReturnType<typeof buildStaticRouteMeta>;
  head: PageHead;
  sidebar: SidebarData;
  writingEntries: WritingPreview[];
  /** Size of the whole archive, so the section can say "3 of N". */
  writingTotal: number;
  projectCards: ProjectCard[];
  projectTotal: number;
}

export async function getHomePageData(locale: Locale): Promise<HomePageData> {
  const messages = getMessages(locale);
  const writingEntries = await getLocalizedWritingEntries(locale);
  const projectEntries = await getLocalizedProjectEntries(locale);

  return {
    locale,
    messages,
    routeMeta: buildStaticRouteMeta(locale, "home"),
    head: buildPageHead(messages.head),
    sidebar: buildSidebarData(locale, writingEntries, projectEntries),
    writingEntries: buildWritingPreviews(
      locale,
      writingEntries.filter((entry) => entry.entry.data.featured).slice(0, FEATURED_LIMIT),
      buildIssueNumbers(writingEntries.map((entry) => entry.entry)),
    ),
    writingTotal: writingEntries.length,
    projectCards: buildProjectCards(
      projectEntries.filter((entry) => entry.entry.data.featured).slice(0, FEATURED_LIMIT),
    ),
    projectTotal: projectEntries.length,
  };
}
