import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import remarkCallouts from "./src/features/writing/lib/remarkCallouts.mjs";
import rehypeWritingEnhancements from "./src/features/writing/lib/rehypeWritingEnhancements.mjs";

const site = "https://rafs-portfolio.vercel.app";
const excludedSitemapPages = new Set([`${site}/`, `${site}/blog/`, `${site}/introduction/`]);
const legacyLocalizedWritingPattern =
  /^https:\/\/rafs-portfolio\.vercel\.app\/(en|pt|de|es)\/(?!writing\/|projects\/)[^/]+\/$/;

export default defineConfig({
  redirects: {
    "/blog": "/en/writing/",
  },
  markdown: {
    gfm: true,
    remarkPlugins: [remarkCallouts],
    rehypePlugins: [rehypeWritingEnhancements],
  },
  devToolbar: {
    enabled: false,
  },
  vite: {
    // @ts-expect-error - Vite plugin typing issue
    plugins: [tailwindcss()],
    server: {
      fs: {
        // Dev-only: keep repo and build internals out of /@fs/ reads. The defaults are kept.
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.astro/**",
          "**/.github/**",
          "**/scripts/**",
          "**/package.json",
          "**/package-lock.json",
          "**/astro.config.mjs",
          "**/tsconfig*.json",
        ],
      },
    },
  },
  integrations: [
    sitemap({
      filter: (page) =>
        !excludedSitemapPages.has(page) && !legacyLocalizedWritingPattern.test(page),
    }),
  ],
  site,
  compressHTML: true,
});
