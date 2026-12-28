import type { Locale } from "@/i18n";

interface LocalizedSlugEntryLike {
  id: string;
  data: {
    locale: Locale;
    sourceSlug?: string;
  };
}

const CONTENT_FILE_EXTENSION_PATTERN = /\.[^./]+$/;

export function normalizeContentEntryId(entryId: string): string {
  return entryId.replace(CONTENT_FILE_EXTENSION_PATTERN, "");
}

export function getContentSlug(locale: Locale, entryId: string): string {
  const normalizedId = normalizeContentEntryId(entryId);
  const prefix = `${locale}/`;
  return normalizedId.startsWith(prefix) ? normalizedId.slice(prefix.length) : normalizedId;
}

export function getContentSlugFromEntry(entry: LocalizedSlugEntryLike): string {
  return getContentSlug(entry.data.locale, entry.id);
}

export function getSourceSlug(entry: LocalizedSlugEntryLike): string {
  return entry.data.sourceSlug ?? getContentSlugFromEntry(entry);
}
