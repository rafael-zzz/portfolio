import type { Locale } from "@/i18n";
import { getLocalizedWritingEntries } from "@/features/writing/lib/content";
import { getLocalizedProjectEntries } from "@/features/projects/lib/content";
import { buildSidebarData, type SidebarData } from "@/features/chrome/model/sidebarData";

/** Every page's data function calls this so the sidebar itself stays a pure view. */
export async function getSidebarData(locale: Locale): Promise<SidebarData> {
  const [writingEntries, projectEntries] = await Promise.all([
    getLocalizedWritingEntries(locale),
    getLocalizedProjectEntries(locale),
  ]);

  return buildSidebarData(locale, writingEntries, projectEntries);
}
