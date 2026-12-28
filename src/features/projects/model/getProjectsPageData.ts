import { getMessages } from "@/i18n";
import type { Locale } from "@/i18n";
import { buildStaticRouteMeta } from "@/i18n/routes";
import { getLocalizedProjectEntries } from "@/features/projects/lib/content";
import { buildProjectCards, type ProjectCard } from "@/features/projects/model/projectCards";
import { getSidebarData } from "@/features/chrome/model/getSidebarData";
import type { SidebarData } from "@/features/chrome/model/sidebarData";
import { hasFallbackContent } from "@/shared/lib/localizedContent";
import { buildPageHead, type PageHead } from "@/shared/lib/pageHead";

export interface ProjectsPageData {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
  routeMeta: ReturnType<typeof buildStaticRouteMeta>;
  head: PageHead;
  sidebar: SidebarData;
  cards: ProjectCard[];
  hasFallback: boolean;
}

export async function getProjectsPageData(locale: Locale): Promise<ProjectsPageData> {
  const messages = getMessages(locale);
  const entries = await getLocalizedProjectEntries(locale);

  return {
    locale,
    messages,
    routeMeta: buildStaticRouteMeta(locale, "projects"),
    head: buildPageHead(messages.head, {
      title: messages.projects.page.title,
      description: messages.projects.page.summary,
    }),
    sidebar: await getSidebarData(locale),
    cards: buildProjectCards(entries),
    hasFallback: hasFallbackContent(entries),
  };
}
