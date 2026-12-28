import type { Locale } from "@/i18n";
import { getLocalizedPath, getLocalizedWritingEntryPath } from "@/i18n/routes";
import { getSourceSlug } from "@/shared/lib/contentSlug";
import type { LocalizedContent } from "@/shared/lib/localizedContent";

interface SidebarWritingEntryLike {
  id: string;
  data: {
    locale: Locale;
    sourceSlug?: string;
    title: string;
  };
}

interface SidebarProjectEntryLike {
  id: string;
  data: {
    locale: Locale;
    sourceSlug?: string;
    title: string;
    repoUrl?: string;
  };
}

export interface SidebarLink {
  id: string;
  label: string;
  href: string;
  isExternal: boolean;
}

export interface SidebarData {
  writing: SidebarLink[];
  projects: SidebarLink[];
}

/** How many entries each folder lists before the hub page takes over. */
const FOLDER_LIMIT = 3;

export function buildSidebarData(
  locale: Locale,
  writingEntries: Array<LocalizedContent<SidebarWritingEntryLike>>,
  projectEntries: Array<LocalizedContent<SidebarProjectEntryLike>>,
): SidebarData {
  return {
    writing: writingEntries.slice(0, FOLDER_LIMIT).map(({ entry }) => {
      const slug = getSourceSlug(entry);

      return {
        id: `writing-${slug}`,
        label: entry.data.title,
        href: getLocalizedWritingEntryPath(locale, slug),
        isExternal: false,
      };
    }),
    projects: projectEntries.slice(0, FOLDER_LIMIT).map(({ entry }) => {
      const slug = getSourceSlug(entry);
      const repoUrl = entry.data.repoUrl;

      return {
        id: `project-${slug}`,
        label: repoUrl ? `${slug}.sh` : entry.data.title,
        href: repoUrl ?? getLocalizedPath(locale, "projects"),
        isExternal: Boolean(repoUrl),
      };
    }),
  };
}
