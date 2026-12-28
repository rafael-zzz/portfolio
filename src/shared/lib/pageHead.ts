import type { Messages } from "@/i18n/schema";

export interface PageHead {
  /** Full document title, already suffixed with the site name where relevant. */
  title: string;
  description: string;
  type: "website" | "article";
  /** ISO timestamp, set for articles only. */
  publishedTime?: string;
}

interface PageHeadInput {
  /** Omit on the home page, whose title is the site name alone. */
  title?: string;
  description?: string;
  type?: PageHead["type"];
  publishedTime?: string;
}

export function buildPageHead(siteHead: Messages["head"], page: PageHeadInput = {}): PageHead {
  return {
    title: page.title ? `${page.title} | ${siteHead.title}` : siteHead.title,
    description: page.description ?? siteHead.description,
    type: page.type ?? "website",
    publishedTime: page.publishedTime,
  };
}
