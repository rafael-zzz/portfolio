import { expect, test } from "@playwright/test";

const locales = ["en", "pt", "de", "es"] as const;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Opens whichever entry the home page features first, so publishing a post breaks no test. */
async function openFirstFeaturedEntry(page) {
  const link = page.getByRole("link", { name: "Open Entry" }).first();
  const href = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}/?$`));
}

test("root redirects to english home", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en\/$/);
});

test("legacy blog route redirects to the writing hub", async ({ page }) => {
  await page.goto("/blog");
  await expect(page).toHaveURL(/\/en\/writing\/$/);
});

test("legacy introduction route redirects to the canonical writing path", async ({ page }) => {
  await page.goto("/introduction");
  await expect(page).toHaveURL(/\/en\/writing\/introduction\/?$/);
});

for (const locale of locales) {
  test(`${locale} home route renders`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/$`));
    const label = locale.toUpperCase();
    await expect(page.locator(".lang-dropdown summary")).toContainText(label);
  });

  test(`${locale} writing hub route renders`, async ({ page }) => {
    await page.goto(`/${locale}/writing`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/writing/?$`));
  });

  test(`${locale} projects route renders`, async ({ page }) => {
    await page.goto(`/${locale}/projects`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/projects/?$`));
  });
}

test("legacy flat localized writing route redirects to the namespaced route", async ({ page }) => {
  await page.goto("/de/introduction");
  await expect(page).toHaveURL(/\/de\/writing\/introduction\/?$/);
});

test("language switcher preserves the writing slug", async ({ page }) => {
  await page.goto("/de/writing/introduction");
  await page.locator(".lang-dropdown summary").click();
  await page.locator(".lang-menu").getByRole("link", { name: "ES", exact: true }).click();
  await expect(page).toHaveURL(/\/es\/writing\/introduction\/?$/);
  await expect(page.locator(".lang-dropdown summary")).toContainText("ES");
});

test("homepage featured writing cards link to the namespaced writing route", async ({ page }) => {
  await page.goto("/en/");
  const entryLink = page.getByRole("link", { name: "Open Entry" }).first();
  await expect(entryLink).toHaveAttribute("href", /^\/en\/writing\/[\w-]+\/?$/);
  const href = await entryLink.getAttribute("href");
  await entryLink.click();
  await expect(page).toHaveURL(new RegExp(`${href}/?$`));
});

test("english fallback notice appears for untranslated writing entries", async ({ page }) => {
  await page.goto("/de/writing/valdoria_ctf");
  await expect(page.getByText("EN FALLBACK")).toBeVisible();
  await expect(page.getByText("Englischer Inhalt geladen")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Valdoria CTF" })).toBeVisible();
});

test("english breaking_ai glossary renders as a collapsible accordion", async ({ page }) => {
  await page.goto("/en/writing/breaking_ai");

  const glossary = page.locator(".md-glossary");
  const firstItem = glossary.locator(".md-glossary-item").first();
  const firstSummary = firstItem.locator("summary");
  const firstDefinition = firstItem.locator(".md-glossary-copy");

  await expect(glossary).toHaveCount(1);
  await expect(firstSummary).toHaveText("Adversarial Attacks");
  await expect(firstItem).toHaveJSProperty("open", false);
  await expect(firstDefinition).not.toBeVisible();

  await firstSummary.click();

  await expect(firstItem).toHaveJSProperty("open", true);
  await expect(firstDefinition).toBeVisible();
  await expect(firstDefinition).toContainText(
    "Optimization techniques used to find modified inputs",
  );
});

test("portuguese breaking_ai glossary renders as a collapsible accordion", async ({ page }) => {
  await page.goto("/pt/writing/breaking_ai");

  const glossary = page.locator(".md-glossary");
  const firstItem = glossary.locator(".md-glossary-item").first();
  const firstSummary = firstItem.locator("summary");
  const firstDefinition = firstItem.locator(".md-glossary-copy");

  await expect(glossary).toHaveCount(1);
  await expect(firstSummary).toHaveText("Ataques Adversariais");
  await expect(firstItem).toHaveJSProperty("open", false);

  await firstSummary.click();

  await expect(firstItem).toHaveJSProperty("open", true);
  await expect(firstDefinition).toBeVisible();
  await expect(firstDefinition).toContainText("Técnicas de otimização utilizadas");
});

test("non-glossary writing entries are not transformed into glossary accordions", async ({
  page,
}) => {
  await page.goto("/en/writing/introduction");
  await expect(page.locator(".md-glossary")).toHaveCount(0);
  await expect(page.locator(".md-glossary-item")).toHaveCount(0);
});

test("projects hub exposes fallback content and external links", async ({ page }) => {
  await page.goto("/pt/projects");
  await expect(page.getByText(/Conteúdo em inglês carregado/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Repositório/i }).first()).toHaveAttribute(
    "href",
    /github\.com/,
  );
});

test("music player switches between electronic and nu metal modes", async ({ page }) => {
  await page.goto("/en/");

  await page.waitForFunction(() => {
    const select = document.getElementById("stereo-genre");
    return Boolean(select && select.querySelectorAll("option").length > 0);
  });

  const genreSelect = page.locator("#stereo-genre");
  await genreSelect.selectOption("nuMetal");

  await expect
    .poll(async () => page.locator("#stereo-track").textContent())
    .toContain("Tool - Lateralus");

  await genreSelect.selectOption("electronic");

  await expect
    .poll(async () => page.locator("#stereo-track").textContent())
    .toContain("Daft Punk - Get Lucky");
});

test("player remains mounted when navigating from home to a writing entry", async ({ page }) => {
  await page.goto("/en/");
  await page.waitForSelector(".stereo-player");

  await page.evaluate(() => {
    window.__persistedStereoNode = document.querySelector(".stereo-player");
  });

  await openFirstFeaturedEntry(page);

  const sameNode = await page.evaluate(
    () => window.__persistedStereoNode === document.querySelector(".stereo-player"),
  );

  expect(sameNode).toBe(true);
});

test("music player defaults to a collapsed state on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/");

  await expect(page.locator(".stereo-player")).toHaveAttribute("data-stereo-closed", "true");
  await expect(page.getByRole("button", { name: "Open music player" })).toBeVisible();
});

test("music playback position survives client-side navigation", async ({ page }) => {
  await page.addInitScript(() => {
    class FakePlayer {
      constructor(node, config) {
        this.node = node;
        this.events = config.events;
        this.state = 5;
        this.currentTime = 0;
        this.volume = 30;
        this.videoId = config.videoId;

        const iframe = document.createElement("iframe");
        iframe.setAttribute("title", "fake-youtube-player");
        node.replaceChildren(iframe);

        window.__ytPlayerCreations = (window.__ytPlayerCreations ?? 0) + 1;
        window.__ytLoadCalls = window.__ytLoadCalls ?? [];
        window.__ytCueCalls = window.__ytCueCalls ?? [];

        setTimeout(() => {
          this.events?.onReady?.({ target: this });
        }, 0);
      }

      loadVideoById(request) {
        this.videoId = typeof request === "string" ? request : request.videoId;
        this.currentTime = typeof request === "string" ? 0 : (request.startSeconds ?? 0);
        this.state = 1;
        window.__ytLoadCalls.push(request);
      }

      cueVideoById(request) {
        this.videoId = typeof request === "string" ? request : request.videoId;
        this.currentTime = typeof request === "string" ? 0 : (request.startSeconds ?? 0);
        this.state = 5;
        window.__ytCueCalls.push(request);
      }

      playVideo() {
        this.state = 1;
      }

      pauseVideo() {
        this.state = 2;
      }

      seekTo(seconds) {
        this.currentTime = seconds;
      }

      setVolume(volume) {
        this.volume = volume;
      }

      getVolume() {
        return this.volume;
      }

      getCurrentTime() {
        return this.currentTime;
      }

      getPlayerState() {
        return this.state;
      }
    }

    window.YT = {
      Player: FakePlayer,
      PlayerState: {
        ENDED: 0,
        PLAYING: 1,
        PAUSED: 2,
        CUED: 5,
      },
    };
  });

  await page.goto("/en/");
  await page.waitForFunction(() => {
    const hasPlayer = Boolean(window.__stereoPlayer?.player);
    const hasCalls =
      (window.__ytLoadCalls?.length ?? 0) > 0 || (window.__ytCueCalls?.length ?? 0) > 0;
    return hasPlayer && hasCalls;
  });

  await page.evaluate(() => {
    const store = window.__stereoPlayer;
    store.player.currentTime = 137;
    store.state.isPlaying = true;
  });

  await openFirstFeaturedEntry(page);

  const continuity = await page.evaluate(() => ({
    currentTime: window.__stereoPlayer?.player?.getCurrentTime?.(),
    playerCreations: window.__ytPlayerCreations ?? 0,
    lastLoad: window.__ytLoadCalls?.at(-1) ?? window.__ytCueCalls?.at(-1) ?? null,
  }));

  expect(continuity.currentTime).toBe(137);

  if (continuity.playerCreations > 1) {
    expect(continuity.lastLoad).toMatchObject({ startSeconds: 137 });
  }
});

test("muted volume preference survives reload and prevents autoplay", async ({ page }) => {
  await page.addInitScript(() => {
    class FakePlayer {
      constructor(node, config) {
        this.node = node;
        this.events = config.events;
        this.state = 5;
        this.currentTime = 0;
        this.volume = 30;
        this.videoId = config.videoId;

        const iframe = document.createElement("iframe");
        iframe.setAttribute("title", "fake-youtube-player");
        node.replaceChildren(iframe);

        window.__ytLoadCalls = [];
        window.__ytCueCalls = [];

        setTimeout(() => {
          this.events?.onReady?.({ target: this });
        }, 0);
      }

      loadVideoById(request) {
        this.videoId = typeof request === "string" ? request : request.videoId;
        this.currentTime = typeof request === "string" ? 0 : (request.startSeconds ?? 0);
        this.state = 1;
        window.__ytLoadCalls.push(request);
      }

      cueVideoById(request) {
        this.videoId = typeof request === "string" ? request : request.videoId;
        this.currentTime = typeof request === "string" ? 0 : (request.startSeconds ?? 0);
        this.state = 5;
        window.__ytCueCalls.push(request);
      }

      playVideo() {
        this.state = 1;
      }

      pauseVideo() {
        this.state = 2;
      }

      setVolume(volume) {
        this.volume = volume;
      }

      getVolume() {
        return this.volume;
      }

      getCurrentTime() {
        return this.currentTime;
      }

      getPlayerState() {
        return this.state;
      }
    }

    window.YT = {
      Player: FakePlayer,
      PlayerState: {
        ENDED: 0,
        PLAYING: 1,
        PAUSED: 2,
        CUED: 5,
      },
    };
  });

  await page.goto("/en/");
  await page.waitForFunction(() => Boolean(window.__stereoPlayer?.player));

  await page.locator("#stereo-volume").evaluate((node) => {
    node.value = "0";
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });

  await page.waitForFunction(() => {
    const rawPreference = window.localStorage.getItem("stereoPlayerState");
    if (!rawPreference) {
      return false;
    }

    const parsedPreference = JSON.parse(rawPreference);
    return parsedPreference.volume === 0;
  });

  await page.reload();
  await page.waitForFunction(() => Boolean(window.__stereoPlayer?.player));

  const playbackState = await page.evaluate(() => ({
    sliderValue: document.getElementById("stereo-volume")?.value,
    isPlaying: window.__stereoPlayer?.state.isPlaying,
    volumeLevel: window.__stereoPlayer?.state.volume,
    loadCalls: window.__ytLoadCalls?.length ?? 0,
    cueCalls: window.__ytCueCalls?.length ?? 0,
  }));

  expect(playbackState.sliderValue).toBe("0");
  expect(playbackState.isPlaying).toBe(false);
  expect(playbackState.volumeLevel).toBe(0);
  expect(playbackState.loadCalls).toBe(0);
  expect(playbackState.cueCalls).toBeGreaterThan(0);
});

test("a persisted iframe survives client-side navigation without reloading", async ({ page }) => {
  // Keep the real YouTube API out of it so nothing replaces the probe mid-test.
  await page.route("https://www.youtube.com/**", (route) => route.abort());

  await page.goto("/en/");
  await page.waitForSelector("#stereo-youtube-player");

  // Put a real iframe exactly where YT.Player mounts its embed, inside the
  // persisted player, then start counting reloads.
  await page.evaluate(async () => {
    const host = document.querySelector("#stereo-youtube-player");
    const frame = document.createElement("iframe");
    frame.dataset.probe = "1";
    frame.src = "/logos/logo.png";

    await new Promise((resolve) => {
      frame.addEventListener("load", resolve, { once: true });
      host.replaceChildren(frame);
    });

    window.__frameLoads = 0;
    frame.addEventListener("load", () => {
      window.__frameLoads += 1;
    });
  });

  await openFirstFeaturedEntry(page);

  const continuity = await page.evaluate(() => ({
    stillMounted: Boolean(document.querySelector('#stereo-player-root iframe[data-probe="1"]')),
    reloads: window.__frameLoads ?? 0,
  }));

  expect(continuity.stillMounted).toBe(true);
  // Re-parenting an iframe re-navigates it. Any reload here means the swap moved the
  // persisted node, which is what silences the music on WebKit and Gecko.
  expect(continuity.reloads).toBe(0);
});

test("glossary accordions still render on a second writing entry", async ({ page }) => {
  await page.goto("/en/writing/breaking_ai");
  await expect(page.locator(".md-glossary-item").first()).toBeVisible();

  // The accordion is built at render time, so it has to be there after a
  // client-side swap too, with nothing to re-run.
  await page.locator(".lang-dropdown summary").click();
  await page.locator(".lang-menu").getByRole("link", { name: "PT", exact: true }).click();
  await expect(page).toHaveURL(/\/pt\/writing\/breaking_ai\/?$/);

  await expect(page.locator(".md-glossary-item").first()).toBeVisible();
  await expect(page.locator(".md-glossary-item summary").first()).toHaveText(
    "Ataques Adversariais",
  );
});

test("a persisted iframe survives even without the moveBefore fast path", async ({ page }) => {
  // Astro's default swap re-parents persisted nodes and only avoids reloading them
  // where Node.moveBefore() exists, which today is Chromium alone. Removing it here
  // forces the same fallback branch Safari and Firefox take, so this reproduces the
  // silenced-music bug on any engine.
  await page.addInitScript(() => {
    delete Element.prototype.moveBefore;
    delete Document.prototype.moveBefore;
    delete DocumentFragment.prototype.moveBefore;
  });
  await page.route("https://www.youtube.com/**", (route) => route.abort());

  await page.goto("/en/");
  expect(await page.evaluate(() => typeof document.documentElement.moveBefore)).toBe("undefined");
  await page.waitForSelector("#stereo-youtube-player");

  await page.evaluate(async () => {
    const host = document.querySelector("#stereo-youtube-player");
    const frame = document.createElement("iframe");
    frame.dataset.probe = "1";
    frame.src = "/logos/logo.png";

    await new Promise((resolve) => {
      frame.addEventListener("load", resolve, { once: true });
      host.replaceChildren(frame);
    });

    window.__frameLoads = 0;
    frame.addEventListener("load", () => {
      window.__frameLoads += 1;
    });
  });

  await openFirstFeaturedEntry(page);

  const continuity = await page.evaluate(() => ({
    stillMounted: Boolean(document.querySelector('#stereo-player-root iframe[data-probe="1"]')),
    reloads: window.__frameLoads ?? 0,
  }));

  expect(continuity.stillMounted).toBe(true);
  expect(continuity.reloads).toBe(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("glossary and figures are built at render time", async ({ page }) => {
    await page.goto("/en/writing/breaking_ai");

    await expect(page.locator(".md-glossary .md-glossary-item")).toHaveCount(13);
    await expect(page.locator("figure.md-figure figcaption").first()).toHaveText(
      "By Henrique Arcoverde",
    );
  });

  test("the learning skills disclosure is native and open by default", async ({ page }) => {
    await page.goto("/en/");

    const panel = page.locator("details.learning-panel");
    await expect(panel).toHaveJSProperty("open", true);
    await expect(panel.getByText("Machine Learning")).toBeVisible();
  });
});

test("each route has its own title and description", async ({ page }) => {
  await page.goto("/en/");
  await expect(page).toHaveTitle("Raf's Portfolio");

  await page.goto("/en/writing");
  await expect(page).toHaveTitle("Writing | Raf's Portfolio");

  await page.goto("/pt/projects");
  await expect(page).toHaveTitle("Projetos | Portfólio do Raf");

  await page.goto("/en/writing/breaking_ai");
  await expect(page).toHaveTitle("Breaking AI | Raf's Portfolio");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /adversarial attacks against open-weight AI models/,
  );
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
});

test("the title follows client-side navigation", async ({ page }) => {
  await page.goto("/en/");
  const homeTitle = await page.title();
  await openFirstFeaturedEntry(page);

  const entryTitle = await page.locator("main h1").innerText();
  await expect(page).not.toHaveTitle(homeTitle);
  await expect(page).toHaveTitle(
    new RegExp(`^${escapeRegExp(entryTitle)} \\| Raf's Portfolio$`, "i"),
  );
});

test("pages have one h1 and it is the first heading", async ({ page }) => {
  for (const path of ["/en/", "/en/writing", "/en/projects", "/en/writing/breaking_ai"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toHaveCount(1);
    // Queried in the page so the dev toolbar's shadow DOM is not counted.
    const headings = await page.evaluate(() =>
      [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((node) => node.tagName),
    );
    expect(headings[0]).toBe("H1");
    expect(headings.filter((tagName) => tagName === "H1")).toHaveLength(1);
  }

  // Hub cards sit directly under the page title, so they are h2, not h3.
  await page.goto("/en/projects");
  await expect(page.locator("main h2")).toHaveCount(3);
  await expect(page.locator("main h3")).toHaveCount(0);
});

test("desktop navigation is not duplicated between the top bar and the sidebar", async ({
  page,
}) => {
  await page.goto("/en/writing");

  await expect(page.locator("body > header nav")).toBeHidden();
  const sidebarLink = page.locator("[data-sidebar-nav]").getByRole("link", { name: "writing" });
  await expect(sidebarLink).toBeVisible();
  await expect(sidebarLink).toHaveAttribute("aria-current", "page");
});

test("tablet keeps the top bar links because the sidebar is a drawer there", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/en/writing");

  await expect(
    page.locator("body > header nav").getByRole("link", { name: "Writing" }),
  ).toBeVisible();
  await expect(page.locator("[data-sidebar-drawer]")).not.toBeInViewport();
});

test("the sidebar outlines the article being read", async ({ page }) => {
  await page.goto("/en/writing/breaking_ai");

  const outline = page.locator(".sidebar-toc");
  await expect(outline.getByText("On this page")).toBeVisible();

  const link = outline.getByRole("link", { name: /Threat Modeling/ });
  await expect(link).toContainText("2");
  await link.click();
  await expect(page).toHaveURL(/#threat-modeling$/);

  // The heading lands below the fixed top bar, not underneath it.
  const heading = page.getByRole("heading", { name: "Threat Modeling" });
  await expect(heading).toBeInViewport();
  const top = await heading.evaluate((node) => node.getBoundingClientRect().top);
  const barBottom = await page
    .locator("body > header")
    .evaluate((node) => node.getBoundingClientRect().bottom);
  expect(top).toBeGreaterThanOrEqual(barBottom);

  await page.goto("/en/writing");
  await expect(page.locator(".sidebar-toc")).toHaveCount(0);
});

test("the sidebar marks the current entry in its tree", async ({ page }) => {
  // The tree lists only the latest entries, so take whichever one is first.
  await page.goto("/en/");
  const entry = page.locator('[data-sidebar-nav] a[href^="/en/writing/"]').first();
  const href = await entry.getAttribute("href");
  expect(href).toMatch(/^\/en\/writing\/[\w-]+\/?$/);

  await page.goto(href);
  const current = page.locator('[data-sidebar-nav] a[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveAttribute("href", href);
});

test("on desktop the music player docks in the sidebar and covers no content", async ({ page }) => {
  for (const path of ["/en/", "/en/writing/breaking_ai"]) {
    await page.goto(path);

    const player = page.locator(".stereo-player");
    await expect(player).not.toHaveAttribute("data-stereo-closed", "true");
    await expect(page.locator("#stereo-genre")).toBeVisible();

    const boxes = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      return {
        player: rect(".stereo-player"),
        main: rect("main"),
        sidebar: rect("[data-sidebar-drawer]"),
        nav: rect("[data-sidebar-nav]"),
      };
    });

    expect(boxes.player.right).toBeLessThanOrEqual(boxes.main.left);
    expect(boxes.player.right).toBeLessThanOrEqual(boxes.sidebar.right);
    // The sidebar reserves the dock's height, so its links are never under the player.
    expect(boxes.nav.bottom).toBeLessThanOrEqual(boxes.player.top);
  }
});

test("between mobile and desktop the player floats but starts collapsed", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/en/");

  await expect(page.locator(".stereo-player")).toHaveAttribute("data-stereo-closed", "true");
  await page.getByRole("button", { name: "Open music player" }).click();
  await expect(page.locator("#stereo-genre")).toBeVisible();
  await page.getByRole("button", { name: "Close music player" }).click();
  await expect(page.locator("#stereo-genre")).toBeHidden();
});

test("the persisted player picks up the new locale's labels", async ({ page }) => {
  await page.route("https://www.youtube.com/**", (route) => route.abort());
  await page.goto("/en/");

  await expect(page.locator("#stereo-rewind")).toHaveText("Rewind");
  await expect(page.locator("#stereo-status")).toHaveText("Ready: Daft Punk - Get Lucky");

  await page.evaluate(() => {
    window.__persistedStereoNode = document.querySelector(".stereo-player");
  });

  await page.locator(".lang-dropdown summary").click();
  await page.locator(".lang-menu").getByRole("link", { name: "PT", exact: true }).click();
  await expect(page).toHaveURL(/\/pt\/$/);

  await expect(page.locator("#stereo-rewind")).toHaveText("Voltar");
  await expect(page.locator("#stereo-rewind")).toHaveAttribute(
    "aria-label",
    "Tocar faixa anterior",
  );
  await expect(page.locator("#stereo-status")).toHaveText("Pronto: Daft Punk - Get Lucky");
  await expect(page.locator(".stereo-player")).toHaveAttribute(
    "aria-label",
    "Reprodutor de música",
  );

  // Same element as before the switch: it was relabelled, not re-rendered.
  expect(
    await page.evaluate(
      () => window.__persistedStereoNode === document.querySelector(".stereo-player"),
    ),
  ).toBe(true);
});

test("profile cards never let the title run into the address", async ({ page }) => {
  for (const width of [1440, 1280, 1100, 1024, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/en/");

    const overlaps = await page.evaluate(() =>
      [...document.querySelectorAll(".cta-panel")].map((panel) => {
        const title = panel.querySelector(".cta-title").getBoundingClientRect();
        const address = panel.querySelector(".cta-destination").getBoundingClientRect();
        const sideBySide = title.bottom > address.top && address.bottom > title.top;
        return sideBySide && title.right > address.left;
      }),
    );

    expect(overlaps, `at ${width}px`).toEqual([false, false]);
  }
});

/** A YouTube API stand-in whose state changes, blocked autoplay and errors the test controls. */
async function installControllablePlayer(page) {
  await page.route("https://www.youtube.com/**", (route) => route.abort());
  await page.addInitScript(() => {
    const states = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
    window.__yt = { calls: [], unavailable: false };

    class FakePlayer {
      constructor(_node, config) {
        this.events = config.events;
        this.state = -1;
        setTimeout(() => this.events.onReady({ target: this }), 0);
      }
      emit(state) {
        this.state = state;
        this.events.onStateChange({ data: state });
      }
      start(name) {
        window.__yt.calls.push(name);
        if (window.__yt.unavailable) this.events.onError({ data: 150 });
        // Like a browser: no sound before the visitor has interacted.
        else if (navigator.userActivation?.hasBeenActive ?? window.__interacted)
          this.emit(states.PLAYING);
      }
      loadVideoById() {
        this.state = -1;
        this.start("load");
      }
      cueVideoById() {
        window.__yt.calls.push("cue");
        this.emit(states.CUED);
      }
      playVideo() {
        this.start("play");
      }
      pauseVideo() {
        this.emit(states.PAUSED);
      }
      setVolume() {}
      getCurrentTime() {
        return 42;
      }
      getPlayerState() {
        return this.state;
      }
    }

    addEventListener("click", () => (window.__interacted = true), { capture: true });
    window.YT = { Player: FakePlayer, PlayerState: states };
  });
}

test("music resumes at the first click after a full page load", async ({ page }) => {
  await installControllablePlayer(page);
  await page.goto("/en/");
  const toggle = page.locator("#stereo-toggle");

  await toggle.click();
  await expect(toggle).toHaveText("Pause");

  await page.reload();
  // Autoplay is blocked, so the player must not claim to be playing.
  await expect.poll(() => page.evaluate(() => window.__yt.calls)).toContain("load");
  await expect(toggle).toHaveText("Play");

  // The player waits a moment before concluding that autoplay was blocked.
  await page.waitForTimeout(1800);
  await page.locator("main h1").click();
  await expect(toggle).toHaveText("Pause");

  // Paused on purpose stays paused.
  await toggle.click();
  await expect(toggle).toHaveText("Play");
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.__yt.calls)).toEqual(["cue"]);
});

test("the next track starts when one ends, even if a pause is reported first", async ({ page }) => {
  await installControllablePlayer(page);
  await page.goto("/en/");
  await page.locator("#stereo-toggle").click();
  await expect(page.locator("#stereo-status")).toHaveText("Playing: Daft Punk - Get Lucky");

  await page.evaluate(() => {
    window.__stereoPlayer.player.emit(2);
    window.__stereoPlayer.player.emit(0);
  });
  await expect(page.locator("#stereo-status")).toHaveText("Playing: Gorillaz - Feel Good Inc.");
});

test("unavailable tracks are skipped once round the playlist, then reported", async ({ page }) => {
  await installControllablePlayer(page);
  await page.goto("/en/");
  await page.evaluate(() => (window.__yt.unavailable = true));
  await page.locator("#stereo-toggle").click();
  await expect(page.locator("#stereo-status")).toHaveText("Music unavailable");

  await page.evaluate(() => (window.__yt.unavailable = false));
  await page.locator("#stereo-toggle").click();
  await expect(page.locator("#stereo-toggle")).toHaveText("Pause");
});

test("the desktop sidebar collapses, stays collapsed, and keeps the music playing", async ({
  page,
}) => {
  await installControllablePlayer(page);
  await page.goto("/en/");
  await page.locator("#stereo-toggle").click();

  const drawer = page.locator("[data-sidebar-drawer]");
  const button = page.getByRole("button", { name: "Toggle navigation" });
  await expect(button).toHaveAttribute("aria-expanded", "true");
  // On desktop the logo is the control.
  await button.locator("img").click();

  await expect(drawer).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Open music player" })).toBeVisible();
  expect(await page.locator("body > header").evaluate((n) => n.getBoundingClientRect().left)).toBe(
    0,
  );

  await openFirstFeaturedEntry(page);
  await expect(drawer).toBeHidden();
  await expect(page.locator("#stereo-player-root")).toHaveAttribute("data-stereo-playing", "");

  await page.reload();
  await expect(drawer).toBeHidden();

  await button.click();
  await expect(drawer).toBeVisible();
  await expect(page.locator("#stereo-genre")).toBeVisible();
});

test("the article shares its side edges with the masthead", async ({ page }) => {
  for (const width of [1440, 1100, 900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/en/writing/breaking_ai");

    const [masthead, article] = await page.evaluate(() =>
      [".writing-zine-masthead", ".writing-post-content"].map((selector) => {
        const { left, right } = document.querySelector(selector).getBoundingClientRect();
        return { left, right };
      }),
    );
    expect(article, `at ${width}px`).toEqual(masthead);
  }
});

test("the reading width toggle switches the article and is remembered", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en/writing/breaking_ai");
  const widths = () =>
    page.evaluate(() =>
      [".writing-zine-masthead", ".writing-post-content"].map(
        (selector) => document.querySelector(selector).getBoundingClientRect().width,
      ),
    );

  await page.getByRole("button", { name: "Narrow column" }).click();
  await expect(page.getByRole("button", { name: "Full width" })).toBeVisible();
  let [masthead, article] = await widths();
  expect(article).toBeLessThan(masthead - 200);

  // Through a client-side swap, then a full load.
  await page.locator(".lang-dropdown summary").click();
  await page.locator(".lang-menu").getByRole("link", { name: "PT", exact: true }).click();
  await expect(page.getByRole("button", { name: "Largura total" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Largura total" }).click();
  await expect(page.getByRole("button", { name: "Coluna estreita" })).toBeVisible();
  [masthead, article] = await widths();
  expect(article).toBe(masthead);
});

test("the top bar title links to the current locale's home page", async ({ page }) => {
  for (const locale of locales) {
    await page.goto(`/${locale}/writing/introduction`);
    await page.locator("[data-home-link]").click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/$`));
  }
});
