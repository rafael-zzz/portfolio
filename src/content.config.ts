import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z, type RefinementCtx, type ZodObject, type ZodRawShape } from "astro/zod";

const localeSchema = z.enum(["en", "pt", "de", "es"]);
const baseLocalizedSchema = z.object({
  locale: localeSchema,
  sourceSlug: z.string().min(1).optional(),
  sourceHash: z.string().min(1).optional(),
});

function withLocalizedSourceValidation<T extends ZodRawShape>(
  schema: ZodObject<T>,
  entryLabel: string,
) {
  return schema.superRefine((value: z.infer<typeof schema>, context: RefinementCtx) => {
    const localizedValue = value as z.infer<typeof baseLocalizedSchema>;

    if (localizedValue.locale === "en") {
      return;
    }

    if (!localizedValue.sourceSlug) {
      context.addIssue({
        code: "custom",
        path: ["sourceSlug"],
        message: `sourceSlug is required for localized ${entryLabel} entries.`,
      });
    }

    if (!localizedValue.sourceHash) {
      context.addIssue({
        code: "custom",
        path: ["sourceHash"],
        message: `sourceHash is required for localized ${entryLabel} entries.`,
      });
    }
  });
}

const writingCollection = defineCollection({
  loader: glob({ base: "./src/content/writing", pattern: "**/*.md" }),
  schema: withLocalizedSourceValidation(
    baseLocalizedSchema.extend({
      title: z.string().min(1),
      description: z.string().min(1),
      publishedAt: z.coerce.date(),
      fontScale: z.coerce.number().min(0.85).max(1.45).default(1),
      draft: z.boolean().default(false),
      featured: z.boolean().default(false),
      tags: z.array(z.string().min(1)).default([]),
    }),
    "writing",
  ),
});

const projectsCollection = defineCollection({
  loader: glob({ base: "./src/content/projects", pattern: "**/*.md" }),
  schema: withLocalizedSourceValidation(
    baseLocalizedSchema.extend({
      title: z.string().min(1),
      summary: z.string().min(1),
      role: z.string().min(1),
      status: z.string().min(1),
      stack: z.array(z.string().min(1)).min(1),
      year: z.coerce.number().int(),
      featured: z.boolean().default(false),
      sortOrder: z.coerce.number().int().default(0),
      repoUrl: z.url().optional(),
    }),
    "project",
  ),
});

export const collections = {
  writing: writingCollection,
  projects: projectsCollection,
};
