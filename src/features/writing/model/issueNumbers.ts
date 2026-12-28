import { getSourceSlug } from "@/shared/lib/contentSlug";
import type { Locale } from "@/i18n";

interface IssueEntryLike {
  id: string;
  data: {
    locale: Locale;
    sourceSlug?: string;
  };
}

/**
 * Issue numbers count up from the oldest entry, so they stay stable as new
 * writing is published. Expects entries newest first, which is how the content
 * helpers return them. Keyed by source slug so translations share a number.
 */
export function buildIssueNumbers(entriesNewestFirst: IssueEntryLike[]): Map<string, number> {
  const total = entriesNewestFirst.length;

  return new Map(
    entriesNewestFirst.map((entry, index) => [getSourceSlug(entry), total - index] as const),
  );
}
