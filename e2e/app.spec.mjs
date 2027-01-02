import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { PlaywrightAgent } from "@midscene/web/playwright";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const DOCS = path.join(ROOT, "docs");
const CACHE_DIR = path.join(HERE, "cache");
const ORIGIN = "http://moonstack.local";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

function listHtmlFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "assets" || entry.name === "content" || entry.name === "engine") continue;
      out.push(...listHtmlFiles(full, base));
    } else if (entry.name.endsWith(".html")) {
      out.push(path.relative(base, full).replace(/\\/g, "/"));
    }
  }
  return out.sort();
}

async function mountStaticDocs(page) {
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css; charset=utf-8", body: "" }),
  );
  await page.route("https://fonts.gstatic.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
  );
  await page.route("https://cdn.jsdelivr.net/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css; charset=utf-8", body: "" }),
  );
  await page.route(`${ORIGIN}/**`, async (route) => {
    const u = new URL(route.request().url());
    let rel = decodeURIComponent(u.pathname);
    if (rel === "/") rel = "/index.html";
    const full = path.resolve(DOCS, "." + rel);
    if (!full.startsWith(DOCS) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      await route.fulfill({ status: 404, body: "Not found" });
      return;
    }
    const ext = path.extname(full).toLowerCase();
    await route.fulfill({
      status: 200,
      contentType: MIME[ext] || "application/octet-stream",
      body: fs.readFileSync(full),
    });
  });
}

test("black-box user explores Hello MoonBit Stack cover, bilingual toggle, backend chapters, and mobile drawer", async ({
  page,
}) => {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  await mountStaticDocs(page);

  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
  });

  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForLoadState("networkidle");

  const rawIndex = fs.readFileSync(path.join(DOCS, "index.html"), "utf-8");
  expect((rawIndex.match(/<!DOCTYPE html>/gi) || []).length).toBe(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /Hello,\s*MoonBit Stack/,
  );
  await expect(
    page.getByRole("heading", { name: "Getting started with the MoonBit backend stack" }),
  ).toBeVisible();
  await expect(page.locator("[data-styles]")).toHaveCount(0);
  await expect(page.locator("#preferences")).toHaveCount(0);

  // Verify the 7 books appear in Leo's exact order
  const bookOrder = await page
    .locator(".tracks .track-card")
    .evaluateAll((els) => els.map((el) => el.dataset.track));
  expect(bookOrder).toEqual(["algo", "backend", "ui", "sci", "ai", "game", "sys"]);

  const hasKey = Boolean(process.env.MIDSCENE_MODEL_API_KEY);
  const agent = new PlaywrightAgent(page, {
    cache: {
      id: "moonhelo-course-v2",
      cacheDir: CACHE_DIR,
      strategy: hasKey ? "read-write" : "read-only",
    },
    generateReport: false,
    autoPrintReportMsg: false,
  });

  if (hasKey) {
    await agent.aiAssert(
      "The cover shows Hello, MoonBit Stack, a stack diagram with labels 01 through 07, seven tutorials and clear navigation with no overlapping text",
    );
  }

  // Left-click toggles en -> zh directly; right-click opens the language listbox
  const langBtn = page.getByRole("button", { name: "Language" });
  await langBtn.click();
  await expect(page.locator(".lang__list")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /你好，\s*MoonBit Stack/,
  );
  await expect(page.getByRole("heading", { name: /MoonBit 后端与微服务/ })).toBeVisible();
  await expect(page.getByText("九个库，一次请求")).toBeVisible();
  if (hasKey) {
    await agent.aiAssert(
      "The page is now displayed in Chinese with the greeting 你好 and Chinese tutorial names and no English duplicate paragraphs visible beside the Chinese text",
    );
  }

  await langBtn.click({ button: "right" });
  await expect(page.locator(".lang__list")).toBeVisible();
  await page.getByRole("option", { name: "en" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /Hello,\s*MoonBit Stack/,
  );

  // Enter Backend Chapter 01 -> 02 -> 03
  await page.evaluate(() => window.scrollTo(0, 0));
  if (hasKey) await agent.aiAct('Click the "Start with chapter 01" link');
  else await page.locator(".start").getByRole("link", { name: "Start with chapter 01" }).click();
  await page.waitForURL("**/backend/ch01-service.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A service is a function");

  await page.getByRole("link", { name: /Next.*One spec, one model/i }).click();
  await page.waitForURL("**/backend/ch02-spec.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One spec, one model");
  await expect(page.getByText("2 / 10")).toBeVisible();

  const codeTabs = page.getByRole("tablist", { name: "Data models" });
  await codeTabs.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(150);
  await expect(page.getByRole("tab", { name: "Annotations" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator("#model .pane:visible pre")).toContainText('#orm.table(name="user")');

  await page.getByRole("tab", { name: "Explicit model", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Explicit model", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const modelCode = page
    .locator("#model .pane:visible pre")
    .filter({ hasText: "Model::from_fields" });
  await expect(modelCode).toBeVisible();
  await modelCode.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(150);

  if (hasKey) {
    await agent.aiAssert(
      'Chapter 02 displays the generated model code block with the "Explicit model" tab active showing Model::from_fields and clean readable typography with no overlapping text',
    );
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  if (hasKey) await agent.aiAct('Click the "Rows and sessions" link');
  else
    await page
      .locator(".sidebar")
      .getByRole("link", { name: /Rows and sessions/ })
      .click();
  await page.waitForURL("**/backend/ch03-rows.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rows and sessions");
  await expect(page.getByText(/^[34] \/ 10$/)).toBeVisible();

  // Left-click quick light/dark toggle; right-click 4-state theme menu
  const themeBtn = page.getByRole("button", { name: "Switch theme" });
  await themeBtn.click();
  await expect(page.locator(".theme-pop")).toBeHidden();
  const afterFirstClick = await page.locator("html").getAttribute("data-theme");
  expect(["light", "dark"]).toContain(afterFirstClick);
  await themeBtn.click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    afterFirstClick === "dark" ? "light" : "dark",
  );
  await themeBtn.click({ button: "right" });
  await expect(page.locator(".theme-pop")).toBeVisible();
  await page.getByRole("menuitemradio", { name: "System" }).click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("menuitemradio", { name: "Scheduled" }).click();
  await expect(page.getByLabel("Timezone")).toBeVisible();
  await page.keyboard.press("Escape");

  // Narrow viewport + mobile contents drawer
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(2);

  const menuBtn = page.getByRole("button", { name: "Contents" });
  await menuBtn.click();
  await expect(menuBtn).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menuBtn).toHaveAttribute("aria-expanded", "false");

  expect(errors).toEqual([]);
});

test("black-box user exercises live greet-server HTTP, GraphQL, and OpenAPI docs UI in CI", async ({
  page,
}) => {
  test.skip(
    process.env.CI !== "true" && process.env.MOONHELO_LIVE_WIRE !== "1",
    "Live socket server leg runs in isolated CI / container environments",
  );

  const binCandidates = [
    path.join(
      ROOT,
      "_build",
      "native",
      "debug",
      "build",
      "cmd",
      "greet-server",
      "greet-server.exe",
    ),
    path.join(ROOT, "_build", "native", "debug", "build", "cmd", "greet-server", "greet-server"),
  ];
  const bin = binCandidates.find((p) => fs.existsSync(p));
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "moonhelo-e2e-"));
  const proc = bin
    ? spawn(bin, [], { cwd: workDir, stdio: "ignore" })
    : spawn("moon", ["run", "src/cmd/greet-server", "--target", "native"], {
        cwd: ROOT,
        stdio: "ignore",
      });

  try {
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try {
        const r = await fetch("http://127.0.0.1:12000/ping");
        if (r.ok && (await r.text()) === "pong") {
          ready = true;
          break;
        }
      } catch {
        // wait for listener
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    expect(ready).toBe(true);

    const createdResp = await fetch("http://127.0.0.1:12000/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Ada" }),
    });
    expect(createdResp.status).toBe(201);
    const created = await createdResp.json();
    expect(created.name).toBe("Ada");

    const fetched = await (await fetch(`http://127.0.0.1:12000/users/${created.id}`)).json();
    expect(fetched).toEqual({ id: created.id, name: "Ada" });

    const gql = await (
      await fetch("http://127.0.0.1:12000/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: '{ greeting(name: "Ada") }' }),
      })
    ).json();
    expect(gql).toEqual({ data: { greeting: "Hello, Ada" } });

    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    await page.goto("http://127.0.0.1:12000/openapi.json");
    const specText = await page.locator("body").innerText();
    expect(specText).toContain('"/ping"');
    expect(specText).toContain('"/users"');
    expect(errors).toEqual([]);
  } finally {
    if (proc.exitCode === null && proc.signalCode === null) {
      const closed = new Promise((resolve) => proc.once("close", resolve));
      proc.kill("SIGTERM");
      await closed;
    }
    fs.rmSync(workDir, { recursive: true, force: true, maxRetries: 4 });
  }
});

test("each book sidebar is isolated and tracks reading progress independently", async ({ page }) => {
  await mountStaticDocs(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(`${ORIGIN}/ui/ch01-surfaces.html`);
  const uiHrefs = await page
    .locator(".sidebar nav a")
    .evaluateAll((els) => els.map((a) => a.getAttribute("href")));
  expect(uiHrefs).toEqual([
    "ch01-surfaces.html",
    "ch02-mwcz.html",
    "ch03-dbmux.html",
    "ch04-workbench.html",
  ]);
  await expect(page.locator("[data-read-count]")).toHaveText("1 / 4");
  const badge = page.locator("[data-pattern='P01']").first();
  await badge.hover();
  await expect(badge.locator(".pcard")).toBeVisible();

  await page.locator(".sidebar").getByRole("link", { name: /Dual CPU\/GPU/ }).click();
  await page.waitForURL("**/ui/ch02-mwcz.html");
  await expect(page.locator("[data-read-count]")).toHaveText("2 / 4");

  await page.goto(`${ORIGIN}/algo/ch01-handles.html`);
  const algoHrefs = await page
    .locator(".sidebar nav a")
    .evaluateAll((els) => els.map((a) => a.getAttribute("href")));
  expect(algoHrefs).toEqual([
    "ch01-handles.html",
    "ch02-shortest-path.html",
    "ch03-semirings.html",
    "ch04-proofs.html",
  ]);
  await expect(page.locator("[data-read-count]")).toHaveText("1 / 4");

  await page.goto(`${ORIGIN}/index.html`);
  await page.locator('.track-card[data-track="sys"]').click();
  await page.waitForURL("**/sys/ch01-registers.html");
  const sysHrefs = await page
    .locator(".sidebar nav a")
    .evaluateAll((els) => els.map((a) => a.getAttribute("href")));
  expect(sysHrefs).toEqual([
    "ch01-registers.html",
    "ch02-svd-pac.html",
    "ch03-simbus.html",
    "ch04-dma.html",
    "ch05-bare-qemu.html",
  ]);
  await expect(page.locator("[data-read-count]")).toHaveText("1 / 5");
  expect(errors).toEqual([]);
});

test("each of the six compiled labs follows its exercise and resets without reloading", async ({
  page,
}) => {
  await mountStaticDocs(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const output = page.locator("[data-sb-out]");
  const open = async (rel) => {
    await page.goto(`${ORIGIN}/${rel}`);
    await expect(page.locator("[data-reset]")).toBeEnabled();
  };
  const move = async (key, press) => page.locator("[data-sb-" + key + "]").press(press);

  await open("ui/ch01-surfaces.html");
  await move("a", "End");
  await page.locator(".lab").getByRole("button", { name: "Canvas" }).click();
  await expect(page.locator(".surface canvas")).toBeVisible();
  await expect(output).toContainText("[Canvas 2D] count=24");
  await page.locator(".lab").getByRole("button", { name: "TTY" }).click();
  await expect(page.locator(".surface")).toContainText("████████████");
  await page.locator("[data-reset]").click();
  await expect(output).toContainText("[Terminal Cell] count=4");
  await page.locator('.lab [data-style="dom"]').click();
  await expect(output).toContainText("[HTML DOM] count=4");

  await open("sci/ch04-plot.html");
  await expect(output).toContainText("rows=24 win=3 ");
  await expect(page.locator(".plot-chart svg polyline.ma-line")).toBeVisible();
  await move("b", "End");
  await expect(output).toContainText("rows=24 win=8 ");
  await page.locator('[data-rows="2"]').click();
  await expect(output).toContainText("rows=4 win=8 ");
  await page.locator('[data-rows="99"]').click();
  await expect(output).toContainText("rows=64 win=8 ");
  await page.locator('.view-switch [data-style="frame"]').click();
  await expect(page.locator('[data-view="frame"] tbody td').first()).toHaveText("64");
  await page.locator("[data-reset]").click();
  await expect(output).toContainText("rows=24 win=3 ");

  await open("ai/ch04-infer-dag.html");
  const mean = page.locator(".cells strong").nth(1);
  const previous = await mean.textContent();
  const before = await output.textContent();
  await move("b", "End");
  await expect(mean).toHaveText(previous);
  await expect(output).not.toHaveText(before);
  await page.locator('[data-n="0"]').click();
  await expect(output).toContainText("cell[n]=1 ");
  await page.locator('[data-n="10001"]').click();
  await expect(output).toContainText("cell[n]=10000 ");
  await move("a", "Home");
  await expect(output).toContainText("cell[n]=10 ");

  await open("algo/ch02-shortest-path.html");
  const lastDistance = page.locator(".dist span").last();
  for (const expected of ["∞", "9", "6", "6"]) {
    await page.locator("[data-next]").click();
    await expect(lastDistance).toHaveText("4 → " + expected);
  }
  await expect(page.locator("[data-next]")).toBeDisabled();
  await expect(page.locator(".route-status code")).toHaveText("0 → 1 → 2 → 3 → 4 · 6");
  await expect(output).toContainText("dist(0 -> 4) = 6");
  await page.locator("[data-back]").click();
  await page.locator("[data-back]").click();
  await expect(lastDistance).toHaveText("4 → 9");
  await expect(page.locator(".route-status code")).toHaveText("0 → 1 → 2 → 4 · 9");
  await move("a", "Home");
  await expect(output).toContainText("dist(0 -> 0) = 0");
  await move("a", "End");
  await expect(output).toContainText("dist(0 -> 4) = 6");

  await open("game/ch05-rollback.html");
  await page.locator("[data-save]").click();
  const saved = await output.textContent();
  await move("b", "Home");
  await expect(output).not.toHaveText(saved);
  await page.locator("[data-restore]").click();
  await expect(output).toHaveText(saved);
  await expect(page.locator(".snapshot")).toContainText("✓");
  await page.locator("[data-limit]").click();
  await expect(output).toContainText("frame=240 ");
  await page.locator("[data-play]").click();
  await expect(output).not.toContainText("frame=240 ");
  await page.locator("[data-reset]").click();
  await expect(output).toHaveText(saved);

  await open("sys/ch03-simbus.html");
  const send = (ev) => page.locator('[data-event="' + ev + '"]').click();
  await send(1);
  await expect(output).toContainText("state=Open(1) reg[0x04]=2");
  await send(9);
  await expect(output).toContainText("state=Open(1) reg[0x04]=2 | RO write refused");
  await send(2);
  await expect(output).toContainText("state=Closed(2) reg[0x04]=4");
  await send(0);
  await expect(output).toHaveText("state=Idle(0) reg[0x04]=0");
  expect(errors).toEqual([]);
});

test("every generated page fits a phone in both languages and its anchors resolve", async ({
  page,
}) => {
  await mountStaticDocs(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const files = listHtmlFiles(DOCS);
  expect(files.length).toBe(39);
  for (const file of files) {
    await page.goto(`${ORIGIN}/${file}`);
    await expect(page.locator("#preferences")).toHaveCount(0);
    if (file !== "index.html") {
      await expect(page.locator(".first-step a").last()).toBeVisible();
      const targets = await page
        .locator('a[href^="#"]')
        .evaluateAll((links) =>
          links.filter((a) => !document.getElementById(a.hash.slice(1))).map((a) => a.hash),
        );
      expect(targets, file).toEqual([]);
    }
    if (await page.locator("[data-reset]").count())
      await expect(page.locator("[data-reset]")).toBeEnabled();
    for (const language of ["en", "zh"]) {
      await page.locator("[data-lang-toggle]").click({ button: "right" });
      await page.locator('[data-lang-option="' + language + '"]').click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        file + " " + language,
      ).toBeLessThanOrEqual(0);
    }
  }
  expect(errors).toEqual([]);
});

test("the diagram, setup, code clipboard and theme follow the reader", async ({ page }) => {
  await mountStaticDocs(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  await page.goto(`${ORIGIN}/index.html`);
  await page.locator('[data-plate="game"]').focus();
  expect(
    await page.locator('[data-plate="game"]').evaluate((el) => getComputedStyle(el).outlineStyle),
  ).toBe("none");
  await page.locator('[data-plate="game"] text').hover();
  await expect(page.locator('[data-track="game"]')).toHaveClass(/active/);
  await expect(page.locator("[data-caption]")).toContainText("Game Engines");
  await page.locator('.start a[href="#tracks"]').click();
  const tracksTop = await page.locator("#tracks").evaluate((el) => el.getBoundingClientRect().top);
  const headerBottom = await page
    .locator(".topbar")
    .evaluate((el) => el.getBoundingClientRect().bottom);
  expect(tracksTop).toBeGreaterThanOrEqual(headerBottom);
  await page.getByRole("link", { name: "Setup", exact: true }).click();
  const copies = page.locator("#setup [data-copy]");
  await copies.nth(1).click();
  expect(await page.evaluate(() => window.copied)).toMatch(/^irm .*powershell\.ps1 \| iex$/);
  await copies.last().click();
  expect(await page.evaluate(() => window.copied)).toBe("curl -s localhost:12000/ping");
  await page.locator("[data-theme-toggle]").click({ button: "right" });
  await page.locator('[data-theme-option="scheduled"]').click();
  const zone = page.getByLabel("Timezone");
  await zone.fill("Asia/Tokyo");
  await zone.blur();
  await page.goto(`${ORIGIN}/backend/ch02-spec.html`);
  await expect(page.locator("html")).toHaveAttribute("data-theme-mode", "scheduled");
  await expect(page.locator("[data-theme-tz]")).toHaveValue("Asia/Tokyo");
  const tab = page.getByRole("tab", { name: "Annotations" });
  await tab.click();
  const pane = page.locator("#model .pane:visible");
  await pane.locator("[data-copy]").click();
  expect(await page.evaluate(() => window.copied)).toBe(await pane.locator("pre").innerText());
  expect(await page.evaluate(() => window.copied)).toContain("#orm.table");
});

test("chapter-local paradigm switchers work across books and stay independent across chapters", async ({
  page,
}) => {
  await mountStaticDocs(page);
  await page.setViewportSize({ width: 774, height: 632 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  const goto = (rel) => page.goto(`${ORIGIN}/${rel}`);
  const group = (scope) => page.locator('[data-code][data-scope="' + scope + '"]');
  const select = (scope, style) =>
    group(scope)
      .locator('button[data-style="' + style + '"]')
      .click();
  const source = (scope) => group(scope).locator(".pane:visible pre");

  await goto("backend/ch01-service.html#routes");
  await expect(source("routes")).toContainText("#app.get");
  await select("routes", "type");
  await expect(source("routes")).toContainText("impl @moonapi.View");
  await group("routes").locator("[data-compare]").click();
  await expect(source("routes")).toHaveCount(3);
  const fn = group("routes").locator('.pane[data-style="function"]');
  await fn.locator("[data-copy]").click();
  expect(await page.evaluate(() => window.copied)).toContain("function_app");
  await group("routes").locator("[data-compare]").click();
  await expect(source("routes")).toHaveCount(1);
  await group("routes").getByRole("tab", { name: "View type" }).press("ArrowRight");
  await expect(source("routes")).toContainText("function_app");

  await goto("backend/ch03-rows.html#query");
  await expect(source("models")).toContainText("#orm.table");
  await expect(source("queries")).toContainText("find_note");
  await select("queries", "model");
  await expect(source("queries")).toContainText("Note::model()");
  await select("queries", "sql");
  await expect(source("queries")).toContainText("sess.query");

  await goto("backend/ch04-surfaces.html#graphql");
  await expect(source("graphql")).toContainText("#gql.query");
  await select("graphql", "sdl");
  await expect(source("graphql")).toContainText("Schema::of_sdl");
  await select("graphql", "function");
  await expect(source("graphql")).toContainText("Schema::new()");

  await goto("backend/ch05-rpc.html#handler");
  await expect(source("rpc")).toContainText("#rpc.service");
  await select("rpc", "spec");
  await expect(source("rpc")).toContainText("service Greeter");
  await select("rpc", "function");
  await expect(source("rpc")).toContainText("fn say_hello");

  await goto("backend/ch06-assembly.html#assemble");
  await expect(source("assembly")).toContainText("Server::new");
  await select("assembly", "config");
  await expect(source("assembly")).toContainText("RestConf::from_yaml");

  await goto("backend/ch10-map.html#outside");
  await expect(source("mcp")).toContainText("#mcp.tool");
  await select("mcp", "type");
  await expect(source("mcp")).toContainText("impl @moonmcp.Provider");
  await select("mcp", "function");
  await expect(source("mcp")).toContainText("mcp.tool");
  await expect(source("client")).toContainText("@moonfetch.Client::new");
  await select("client", "grpc");
  await expect(source("client")).toContainText("ch.unary");

  await goto("algo/ch03-semirings.html#kernels");
  await expect(source("semiring")).toContainText("dist_u + weight");
  await select("semiring", "reach");
  await expect(source("semiring")).toContainText("reach_u && edge_open");
  await select("semiring", "widest");
  await expect(source("semiring")).toContainText("cap_u < edge_cap");

  await goto("sci/ch02-frames.html#agg");
  await expect(source("dataframe")).toContainText("for v in revenue");
  await select("dataframe", "lazy");
  await expect(source("dataframe")).toContainText(".filter(v => v > 0.0)");

  await goto("sys/ch05-bare-qemu.html#bare-qemu");
  await expect(source("board")).toContainText("RingConsoleSink");
  await select("board", "qemu");
  await expect(source("board")).toContainText("MmioUartSink");

  // Switching renderer in UI chapter 02 must NOT bleed into Game chapter 06
  await goto("ui/ch02-mwcz.html#mwcz-dual");
  await select("renderer", "gpu");
  await expect(source("renderer")).toContainText("self.gpu.render");
  await expect(source("renderer")).not.toContainText("self.cpu.render");
  await goto("game/ch06-render.html#snapshot-render");
  await expect(source("renderer")).toContainText("self.cpu.render");
  await expect(source("renderer")).toContainText("self.gpu.render");
});

test("lab and source links keep the same experiment and place when the language changes", async ({
  page,
}) => {
  await mountStaticDocs(page);
  await page.setViewportSize({ width: 390, height: 710 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const y = (locator) => locator.evaluate((el) => el.getBoundingClientRect().top);
  const labPages = [
    "algo/ch02-shortest-path.html",
    "ui/ch01-surfaces.html",
    "sci/ch04-plot.html",
    "ai/ch04-infer-dag.html",
    "game/ch05-rollback.html",
    "sys/ch03-simbus.html",
  ];
  for (const rel of labPages) {
    await page.goto(`${ORIGIN}/${rel}#lab`);
    await expect(page.locator("[data-reset]")).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".view-switch button").last().click();
    const state = await page.locator("[data-sb-out]").textContent();
    await page.locator(".source-link").click();
    const block = page.locator("#lab-source");
    await expect(block.locator(".focus-line").first()).toBeVisible();
    const top = await y(block);
    expect(top).toBeGreaterThanOrEqual(60);
    expect(top).toBeLessThan(130);
    const next = (await page.locator("html").getAttribute("lang")) === "en" ? "zh" : "en";
    await page.locator("[data-lang-toggle]").click();
    await expect(page.locator("html")).toHaveAttribute("lang", next);
    expect(Math.abs((await y(block)) - top)).toBeLessThan(2);
    await block.locator(".lab-link").click();
    await expect(page.locator("[data-sb-out]")).toHaveText(state);
    await expect(page.locator(".view-switch button").last()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator('.section-index a[aria-current="location"]')).toHaveAttribute(
      "href",
      "#lab",
    );
  }
  expect(errors).toEqual([]);
});
