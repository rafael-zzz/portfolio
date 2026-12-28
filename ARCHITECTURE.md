# Architecture

## Goals

- Preserve the retro visual language.
- Keep routes stable while page modules stay thin orchestration layers.
- Favor feature ownership, predictable content models, and locale-safe growth.

## Folder Structure

- `src/pages`: route orchestration and redirects only.
- `src/features/chrome`: shell, metadata, navigation, sidebar, footer, music player.
  `model/` holds the sidebar data builder and the playlists; `scripts/` holds the
  typed music player module.
- `src/features/home`: overview page composition.
- `src/features/writing`: writing hub/detail components, the shared `WritingCard`,
  content access, preview models, the markdown plugins, and the article stylesheet.
- `src/features/projects`: projects hub components, the shared `ProjectCard`,
  content access, card models.
- `src/i18n`: locale config, route helpers, schema, glossary, and message modules.
- `src/shared/ui`: reusable presentation primitives (`SectionFrame`, `SectionHeader`, `SectionSummary`, `RetroCard`, `RetroButton`, `RetroChip`, `RetroEmptyState`, `CardMeta`, `CardMetaList`, `LocalizedFallbackNotice`).
- `src/shared/lib`: cross-feature helpers, hashing, localized-content utilities, translation provider contracts.
- `src/content`: canonical content collections.
- `scripts`: authoring and localization tooling.

## Routing

- Canonical pages:
  - `/en/`, `/pt/`, `/de/`, `/es/`
  - `/{lang}/writing/`
  - `/{lang}/writing/{slug}/`
  - `/{lang}/projects/`
- Legacy compatibility:
  - `/` -> `/en/`
  - `/blog` -> `/en/writing/`
  - `/introduction` -> `/en/writing/introduction/`
  - `/{lang}/{slug}` -> `/{lang}/writing/{slug}/` for legacy writing entry paths

## Page Data

- Each route calls one `get*PageData(locale)` function and passes the result to
  `SiteLayout` and one page component. Besides its own content, every page data
  object carries `head` (per-route title, description and Open Graph type, built by
  `buildPageHead`) and `sidebar` (the file-explorer tree, built by `buildSidebarData`).
- Components never fetch content themselves. The sidebar used to; it is now a pure
  view of `sidebar`, the current route, and, on articles, the heading outline.
- Writing entries are rendered in the model (`renderWritingEntry`), so the same
  render supplies the article body and the outline the sidebar shows.

## i18n Model

- Canonical locale type: `Locale = "en" | "pt" | "de" | "es"`.
- Locale metadata in `src/i18n/config.ts`.
- Route helpers in `src/i18n/routes.ts`.
- Message schema in `src/i18n/schema.ts`.
- Locale copy split per file under `src/i18n/messages/*.ts`.
- Runtime message loading in `src/i18n/index.ts`:
  - schema-validated via zod
  - deep fallback to English for missing locale keys
- Identifier-style decoration (`SYS://ONLINE`, `MOD_0x01`, `FILE:`, `ISS:`,
  `TOTAL:`) is not translated. Anything a visitor reads as a word is a message key,
  including the music player's labels.

## Content Model

- Astro collections are declared in `src/content.config.ts`.
- Writing:
  - canonical source entries: `src/content/writing/en/*.md`
  - localized entries: `src/content/writing/{pt,de,es}/*.md`
  - localized entries require `sourceSlug` and `sourceHash`
- Projects:
  - canonical source entries: `src/content/projects/en/*.md`
  - localized entries can later live in `src/content/projects/{pt,de,es}/*.md`
  - localized entries require `sourceSlug` and `sourceHash`
- Fallback policy:
  - English is canonical
  - missing localized writing/project content renders on the requested locale route with an explicit fallback notice

## Design System

- Tokens live in `src/styles/global.css`: an `@theme static` block for colours and
  font stacks (which is what makes the `retro-*` Tailwind utilities exist at all, and
  `static` so component styles can read them through `var()`), and a `:root` block
  for the colour channels, alpha ramp, type scale, z-index scale and shell geometry.
- Component styles hold no colour literals. A colour is a token, or a channel token
  at an alpha: `rgb(var(--color-hairline-rgb) / var(--alpha-border))`.
- Stacking uses the `--z-*` scale only, including in Tailwind classes
  (`z-[var(--z-nav)]`).
- Shared component vocabulary lives in `src/shared/styles/retro-panels.css`:
  `.section-frame`, `.section-footer`, `.retro-card` and its parts
  (`.retro-card-body`, `-title`, `-copy`, `-row`), `.retro-button`, `.retro-chip`,
  `.retro-empty`, `.section-summary`, `.card-meta`, `.retro-grid`.
- A project or writing card is always `ProjectCard` / `WritingCard`. The home page
  and the hubs differ only in the heading level they pass.
- `SectionHeader`'s `meta` is a readout about its own section (a count, a reading
  time). Uppercase is for labels; sentences such as section summaries are sentence
  case.
- Section rhythm is a single `.section-frame + .section-frame` rule. Do not add
  per-component top margins: `SectionFrame` has no `<style>`, so it carries no
  `data-astro-cid-*`, and a class passed into it can never be matched by the
  caller's scoped CSS.
- One `h1` per route, and it is the first heading in the document. `SectionHeader`
  defaults to `h2`; pass `as="h1"` where the section header is the page title (both
  hubs and the writing entry) and `as="p"` where the section already contains the
  `h1` (the home hero). Hub cards are `h2`, home page cards `h3`.

## Interactivity

- No UI framework and no client islands. Disclosures are native `<details>`; the
  shell widgets (`stereo-player`, `retro-sidebar`, `lang-dropdown`) are custom
  elements.
- Navigation is not duplicated. From 1024px the sidebar is a collapsible column and
  the top bar shows no route links; between 768px and 1023px the sidebar is a drawer
  and the top bar carries them.
- Writing entries ship one small script, the `reading-width-toggle` element. From
  1024px it switches the article between full width and a 74ch column
  (`data-reading-narrow` on `<html>`, stored and carried over like the sidebar's
  collapsed state). Figures and the glossary are built at
  render time by `rehypeWritingEnhancements`.
- Persistent shell behavior:
  - `MusicPlayer.astro` remains mounted across route transitions. Its logic is the
    typed module `src/features/chrome/scripts/stereoPlayer.ts`.
  - Because it outlives the page it was rendered for, the player reads its labels
    from `<body data-stereo-copy>`, which the swap refreshes on every navigation.
    That is how a locale switch reaches it.
  - From 1024px the player docks into the bottom of the sidebar column
    (`--stereo-dock-height`, which the sidebar reserves). Below that it floats and
    starts collapsed, so it never covers content unasked. It also floats on desktop
    while the sidebar is collapsed.
  - What the visitor asked for (`wantsPlayback`, per tab in `sessionStorage`) is kept
    apart from what is audible (`state.isPlaying`). After a full page load browsers
    block autoplay, so the player resumes at the first click or key press.
  - Tracks YouTube refuses to play are skipped, at most once round the playlist.
  - The top bar button is a folder that opens the drawer below 1024px, and the logo,
    which collapses the sidebar column, above it. The choice is `data-sidebar-collapsed` on `<html>`, stored in
    `localStorage`, set before first paint and carried over by the custom swap. Page
    chrome is positioned with `--sidebar-offset`, which it sets to zero.
  - `SiteLayout.astro` overrides Astro's swap via `astro:before-swap`. The default
    implements `transition:persist` by re-parenting the node, which re-navigates any
    `<iframe>` inside it and silences the player on every engine without
    `Node.moveBefore()`. The override swaps the body's children and leaves persisted
    nodes physically in place. Only direct children of `<body>` can persist.
  - Inline `<script is:inline>` blocks that must run on every page need
    `data-astro-rerun`; the ClientRouter otherwise registers them once and skips them.
- Hub pages stay static and low-JS.

## Quality Gates

- Linting: ESLint (`npm run lint`)
- Formatting: Prettier (`npm run format`)
- Unit tests: Vitest (`npm run test`)
- E2E smoke: Playwright (`npm run test:e2e`), across Chromium, WebKit and Firefox.
  Chromium alone cannot catch persisted-iframe regressions because it takes the
  `moveBefore()` fast path.
- Aggregate gate: `npm run check:all`
- CI: `.github/workflows/ci.yml`
