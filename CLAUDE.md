# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Statically built Astro portfolio site (no UI framework, Tailwind v4, content collections) served in four locales: `en`, `pt`, `de`, `es`. Deployed to Vercel as static output.

`ARCHITECTURE.md` (routing, i18n, design system, view-transition rules) and `CONTENT_AUTHORING.md` (frontmatter contracts, markdown extras, translation workflow) are the source of truth for their topics. Read them before touching those areas, and update them when the behaviour they describe changes.

## Commands

```bash
npm run dev            # astro dev on :4321
npm run build          # astro check (type-check) && astro build
npm run lint           # eslint over .js/.ts/.tsx/.astro
npm run format         # prettier --check (format:write to fix); not part of check:all
npm run test           # vitest, tests/unit/**/*.test.ts
npm run test:e2e       # playwright, tests/e2e, chromium + webkit + firefox
npm run check:all      # lint && test && build && test:e2e (what CI runs, Node 20)

# Single tests
npx vitest run tests/unit/i18n-routes.test.ts
npx vitest run -t "prefers sourceSlug"
npx playwright test -g "language switcher" --project=chromium

# First e2e run on a machine
npx playwright install chromium webkit firefox

# Regenerate localized content from English (writes src/content/<collection>/{pt,de,es}/)
OPENAI_API_KEY=... npm run content:translate -- writing   # or: projects
```

Playwright starts its own dev server on `127.0.0.1:4321` and reuses one that is already running locally. Type errors only surface through `npm run build` (`astro check`); `tests/` is excluded from `tsconfig.json`.

When run from an agent session, `astro dev` detaches into the background, and Playwright then fails with "Process from config.webServer exited early". Run the e2e suite as `env -u AI_AGENT -u CLAUDECODE -u CLAUDE_CODE_ENTRYPOINT npx playwright test`, and run `npx astro dev stop` afterwards if a server is left behind.

## Architecture

### Layering

Each route flows through the same four layers, and the import alias `@/` maps to `src/`:

1. `src/pages/**` validates `params.lang` with `isLocale`, calls one `get*PageData(locale)` function, and hands the result to `SiteLayout` plus one feature page component. No data logic lives here.
2. `src/features/<feature>/model/` holds the `get*PageData` aggregators and pure view-model builders (`buildWritingPreviews`, `buildProjectCards`, `buildSidebarData`, `buildTableOfContents`, `projectOrdering`). Every page data object also carries `head` (per-route title and description, from `buildPageHead`) and `sidebar`; a new route must supply both to `SiteLayout`.
3. `src/features/<feature>/lib/content.ts` is the only place that imports `astro:content`.
4. `src/shared/lib/` holds the locale-resolution primitives shared by writing and projects.

This split exists for testability. Vitest runs in plain Node and cannot resolve `astro:content`, so model builders accept structural `*EntryLike` types instead of `CollectionEntry`, and tests `vi.mock` the feature's `lib/content` module. Keep new logic in `model/` with structural types if it needs a unit test.

Messages are passed down as props (`copy={messages.home}`); components do not call `getMessages` or fetch content themselves. That includes the chrome: `Sidebar.astro` renders the `sidebar` data and article outline it is given.

Project and writing cards are single components (`ProjectCard.astro`, `WritingCard.astro`) used by both the home page and the hubs, which differ only in the `headingLevel` they pass.

### Localized content resolution

- English is canonical. The file name under `src/content/<collection>/en/` is the route slug, and `getStaticPaths` is built from English slugs only, so a localized entry with no English counterpart never gets a route.
- Localized entries are joined to their source by `sourceSlug` (`getSourceSlug` in `src/shared/lib/contentSlug.ts`), not by file name.
- `resolveLocalizedEntries` / `getLocalizedWritingEntry` return a `LocalizedContent<T>` wrapper (`routeLocale`, `contentLocale`, `isFallback`). When a translation is missing the English entry is rendered on the requested locale's route, and `isFallback` drives `LocalizedFallbackNotice`.
- `draft: true` writing entries are filtered out everywhere, including route generation.

### UI messages

`src/i18n/schema.ts` (zod) defines the shape; `en.ts` must satisfy it fully. Other locales are `DeepPartial` and are deep-merged over English at module load, with a dev-only console warning listing missing keys. Adding a message key means editing `schema.ts` and `en.ts` at minimum.

### Translation script

`scripts/translate-content.ts` uses its own minimal frontmatter parser: one `key: value` per line, inline `[a, b]` arrays only, no multi-line YAML. Keep English frontmatter in that form.

`sourceHash` is a SHA-256 of the English slug, frontmatter, and body. Any edit to an English entry changes the hash, and the next run rewrites every localized file whose stored hash differs, discarding manual edits to those translations.

### Adding or changing a locale

The locale list is not derived from one place. All of these need to change together:

- `src/i18n/config.ts` (`LOCALES`, `HTML_LANG_BY_LOCALE`, `LOCALE_LABELS`)
- `src/i18n/messages/<locale>.ts`, registered in `src/i18n/index.ts`
- `src/i18n/glossary.ts`
- `src/content.config.ts` (`localeSchema`)
- `scripts/translate-content.ts` (`Locale`, `targetLocales`, `localeSet`)
- `src/shared/lib/localization/translation.ts` (`localeDirective`)
- `astro.config.mjs` (`legacyLocalizedWritingPattern`, used to keep legacy redirect pages out of the sitemap)

### Writing entry rendering

Markdown is processed entirely at build time: GFM, `remarkCallouts` (`> [!TIP]` and similar become `.md-callout` blockquotes), and `rehypeWritingEnhancements`, which turns a lone image into a captioned `<figure>` and a heading followed by two or more `**Term**: definition` paragraphs into a `<details>` glossary. Detection is structural, so the heading's wording and language do not matter. The only script articles ship is the `reading-width-toggle` element (full width or a narrow column, `data-reading-narrow` on `<html>`).

The entry is rendered in `getWritingPageData` (via `renderWritingEntry`), not in the component: the body reaches `WritingEntrySection` through its slot, and the `##`/`###` headings become the sidebar's "on this page" outline. Article styles live in `src/features/writing/styles/writing-entry.css`, a plain stylesheet because they target renderer output that scoped styles cannot reach.

### Client-side behaviour and view transitions

The site uses Astro's `ClientRouter`, and `SiteLayout.astro` replaces the default swap so the music player's YouTube iframe is never re-parented. Consequences when editing chrome or adding scripts:

- `transition:persist` only works on direct children of `<body>`.
- An `is:inline` script that must run on every navigation needs `data-astro-rerun` and must be idempotent.
- Shell widgets (`stereo-player`, `retro-sidebar`, `lang-dropdown`) are custom elements defined behind a `customElements.get` guard. The player's logic is `src/features/chrome/scripts/stereoPlayer.ts`; its tracks are in `src/features/chrome/model/playlists.ts`.
- The player outlives the page it was rendered for, so it takes its labels from `<body data-stereo-copy>` (refreshed by the swap), not from its own markup. New player text goes in `messages.player` and is applied in `applyCopy`/`syncUI`.
- From 1024px the player docks into the bottom of the sidebar column and the sidebar reserves `--stereo-dock-height` for it; below that it floats and starts collapsed. The breakpoint is repeated in `FLOATING_MEDIA_QUERY` and in `MusicPlayer.astro`'s media query.
- From 1024px the logo in the top bar collapses the sidebar (`data-sidebar-collapsed` on `<html>`, preserved by the swap; position chrome with `--sidebar-offset`, not `--sidebar-width`). The player then floats, as it does on mobile.
- YouTube refuses to embed these videos on `127.0.0.1` (error 150). Check real playback on `localhost`.
- From 1024px the sidebar is the only route navigation; the top bar's route links show between 768px and 1023px only.
- Player and iframe-persistence regressions only show up in WebKit and Firefox, since Chromium takes the `moveBefore()` fast path. Run those projects when touching `MusicPlayer.astro`, `SiteLayout.astro`, or swap behaviour.

### Styling

Tokens live in `src/styles/global.css`: the `@theme static` block is what makes `retro-*` Tailwind utilities exist, and the `:root` type scale is kept out of `@theme` on purpose so it does not override Tailwind's `text-*` sizes. Shared classes are in `src/shared/styles/retro-panels.css`.

Component styles contain no colour literals: use a colour token, or a channel token at an alpha such as `rgb(var(--color-hairline-rgb) / var(--alpha-border))`. Stacking uses the `--z-*` scale, also in Tailwind classes (`z-[var(--z-nav)]`). Uppercase is for short labels; sentences are sentence case. A `SectionHeader` `meta` value should say something about its section. `SectionFrame` has no scoped styles, so a class passed into it cannot be targeted from the caller's scoped `<style>`; section spacing comes from the single `.section-frame + .section-frame` rule.

Prettier config: 100 columns, double quotes, trailing commas.
