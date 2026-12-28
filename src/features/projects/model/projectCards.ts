import type { Locale } from "@/i18n";
import type { LocalizedContent } from "@/shared/lib/localizedContent";
import { getSourceSlug } from "@/shared/lib/contentSlug";

interface ProjectCardEntryLike {
  id: string;
  data: {
    locale: Locale;
    sourceSlug?: string;
    title: string;
    summary: string;
    role: string;
    status: string;
    stack: string[];
    year: number;
    repoUrl?: string;
  };
}

export interface ProjectCard {
  /** Source slug. Shown as the card's file name, the same one the sidebar lists. */
  slug: string;
  title: string;
  summary: string;
  role: string;
  status: string;
  stack: string[];
  year: number;
  repoUrl?: string;
  isFallback: boolean;
}

export function buildProjectCards(
  entries: Array<LocalizedContent<ProjectCardEntryLike>>,
): ProjectCard[] {
  return entries.map((entry) => ({
    slug: getSourceSlug(entry.entry),
    title: entry.entry.data.title,
    summary: entry.entry.data.summary,
    role: entry.entry.data.role,
    status: entry.entry.data.status,
    stack: entry.entry.data.stack,
    year: entry.entry.data.year,
    repoUrl: entry.entry.data.repoUrl,
    isFallback: entry.isFallback,
  }));
}
