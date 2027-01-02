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

test("black-box user explores Hello MoonBit Stack course, bilingual toggle, style tabs, and mobile drawer", async ({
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

  // Verify single clean DOCTYPE and rendered English cover
  const rawIndex = fs.readFileSync(path.join(DOCS, "index.html"), "utf-8");
  expect((rawIndex.match(/<!DOCTYPE html>/gi) || []).length).toBe(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /Hello,\s*MoonBit Stack/,
  );
  await expect(
    page.getByRole("heading", { name: "Getting started with the MoonBit backend stack" }),
  ).toBeVisible();

  const hasKey = Boolean(process.env.MIDSCENE_MODEL_API_KEY);
  const agent = new PlaywrightAgent(page, {
    cache: {
      id: "moonhelo-course",
      cacheDir: CACHE_DIR,
      strategy: hasKey ? "read-write" : "read-only",
    },
    generateReport: false,
    autoPrintReportMsg: false,
  });

  if (hasKey) {
    await agent.aiAssert(
      "The cover shows Hello, MoonBit Stack, a stack diagram with labels T1 through T6, six learning tracks and clear navigation with no overlapping text",
    );
  }

  // Switch language to Chinese from user-visible topbar selector, verify via AI + ARIA, then restore English
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("option", { name: "zh" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /你好，\s*MoonBit Stack/,
  );
  await expect(page.getByRole("heading", { name: /MoonBit 后端与微服务/ })).toBeVisible();
  await expect(page.getByText("九个库，一次请求")).toBeVisible();
  if (hasKey) {
    await agent.aiAssert(
      "The page is now displayed in Chinese with the greeting 你好 and Chinese track names and no English duplicate paragraphs visible beside the Chinese text",
    );
  }

  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("option", { name: "en" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    /Hello,\s*MoonBit Stack/,
  );
  await expect(
    page.getByRole("heading", { name: "Getting started with the MoonBit backend stack" }),
  ).toBeVisible();

  // Scroll to the "Show code as" style picker on the cover, pick "Annotations", then enter Chapter 01 -> 02
  const styleGroup = page.getByRole("group", { name: "API style" });
  await styleGroup.scrollIntoViewIfNeeded();
  await styleGroup.getByRole("button", { name: "Annotations" }).click();
  await expect(styleGroup.getByRole("button", { name: "Annotations" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.evaluate(() => window.scrollTo(0, 0));
  if (hasKey) await agent.aiAct('Click the "Start with chapter 01" link');
  else await page.locator(".start").getByRole("link", { name: "Start with chapter 01" }).click();
  await page.waitForURL("**/ch01-service.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A service is a function");

  await page.getByRole("link", { name: /Next.*One spec, one model/i }).click();
  await page.waitForURL("**/ch02-spec.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One spec, one model");
  await expect(page.getByText("2 / 10")).toBeVisible();

  // Model selection has its own default, independent of route preferences.
  const codeTabs = page.getByRole("tablist", { name: "Data models" });
  await codeTabs.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(150);
  await expect(page.getByRole("tab", { name: "Annotations" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator("#model .pane:visible pre")).toContainText('#orm.table(name="user")');

  // Switch to the generated model via accessible ARIA tab role and verify via AI visual assertion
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

  // Navigate to Chapter 03 via sidebar link and verify progress reaches 3 / 10
  await page.evaluate(() => window.scrollTo(0, 0));
  if (hasKey) await agent.aiAct('Click the "Rows and sessions" link');
  else
    await page
      .locator(".sidebar")
      .getByRole("link", { name: /Rows and sessions/ })
      .click();
  await page.waitForURL("**/ch03-rows.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rows and sessions");
  await expect(page.getByText(/^[34] \/ 10$/)).toBeVisible();

  // 4-state theme switch (system / light / dark / scheduled + timezone) & 390px mobile responsive drawer check
  const themeBtn = page.getByRole("button", { name: "Switch theme" });
  await themeBtn.click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("menuitemradio", { name: "Scheduled" }).click();
  await expect(page.getByLabel("Timezone")).toBeVisible();
  await page.keyboard.press("Escape");

  // Six tracks strip and contextual pattern hover badge check
  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".tracks .track-card")).toHaveCount(6);
  await page.getByRole("link", { name: /T1.*Frontend & UI track/i }).click();
  await page.waitForURL("**/track-ui.html");
  await expect(page.locator("[data-sb-out]")).toContainText("count=");
  const badge = page.locator("[data-pattern='P01']").first();
  await badge.hover();
  await expect(badge.locator(".pcard")).toBeVisible();
  await page.goto(`${ORIGIN}/track-sys.html`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Systems, registers & protocols track",
  );
  await expect(page.locator("[data-sb-out]")).toContainText("state=");

  await page.goto(`${ORIGIN}/ch03-rows.html`);
  await page.waitForTimeout(150);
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

test("each lab follows its exercise and resets without reloading", async ({ page }) => {
  await mountStaticDocs(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const output = page.locator("[data-sb-out]");
  const open = async (id) => {
    await page.goto(ORIGIN + "/track-" + id + ".html");
    await expect(page.locator("[data-reset]")).toBeEnabled();
  };
  const move = async (key, press) => page.locator("[data-sb-" + key + "]").press(press);

  await open("ui");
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

  await open("ai");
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

  await open("stl");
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

  await open("game");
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

  await open("sys");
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

test("every course page fits a phone in both languages and its first step resolves", async ({
  page,
}) => {
  await mountStaticDocs(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const files = fs.readdirSync(DOCS).filter((f) => f.endsWith(".html"));
  for (const file of files) {
    await page.goto(ORIGIN + "/" + file);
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
      await page.locator("[data-lang-toggle]").click();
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
  await page.goto(ORIGIN + "/index.html");
  await page.locator('[data-plate="game"] text').hover();
  await expect(page.locator('[data-track="game"]')).toHaveClass(/active/);
  await expect(page.locator("[data-caption]")).toContainText("Game engines");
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
  await page.locator("[data-theme-toggle]").click();
  await page.locator('[data-theme-option="scheduled"]').click();
  const zone = page.getByLabel("Timezone");
  await zone.fill("Asia/Tokyo");
  await zone.blur();
  await page.goto(ORIGIN + "/ch02-spec.html");
  await expect(page.locator("html")).toHaveAttribute("data-theme-mode", "scheduled");
  await expect(page.locator("[data-theme-tz]")).toHaveValue("Asia/Tokyo");
  const tab = page.getByRole("tab", { name: "Annotations" });
  await tab.click();
  const pane = page.locator("#model .pane:visible");
  await pane.locator("[data-copy]").click();
  expect(await page.evaluate(() => window.copied)).toBe(await pane.locator("pre").innerText());
  expect(await page.evaluate(() => window.copied)).toContain("#orm.table");
});

test("route, model and query choices coexist across chapters and code copies follow the selected pane", async ({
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
  const goto = (slug) => page.goto(ORIGIN + "/" + slug);
  const group = (scope) => page.locator('[data-code][data-scope="' + scope + '"]');
  const select = (scope, style) =>
    group(scope)
      .locator('button[data-style="' + style + '"]')
      .click();
  const source = (scope) => group(scope).locator(".pane:visible pre");
  await goto("ch01-service.html#routes");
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
  const toolbar = group("routes").locator(".code-tools");
  expect(await toolbar.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(59);
  expect(await source("routes").evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(
    100,
  );
  await goto("ch02-spec.html#model");
  await expect(source("models")).toContainText("#orm.table");
  await select("models", "function");
  await goto("ch03-rows.html#query");
  await expect(source("models")).toContainText("note_by_hand");
  await expect(source("queries")).toContainText("find_note");
  await select("queries", "model");
  await expect(source("queries")).toContainText("Note::model()");
  await page.locator("[data-styles]").click();
  const panel = page.locator("#preferences");
  await expect(panel.locator('[data-scope="routes"] [aria-pressed="true"]')).toHaveAttribute(
    "data-style",
    "type",
  );
  await panel.locator('[data-scope="queries"] [data-style="manual"]').click();
  await page.keyboard.press("Escape");
  await expect(source("queries")).toContainText("note_by_hand");
  await goto("ch01-service.html#routes");
  await expect(source("routes")).toContainText("impl @moonapi.View");
  await group("routes").getByRole("tab", { name: "View type" }).press("ArrowRight");
  await expect(source("routes")).toContainText("function_app");
  await goto("ch03-rows.html#query");
  await expect(source("queries")).toContainText("note_by_hand");
  await expect(source("models")).toContainText("note_by_hand");
  await select("queries", "sql");
  await expect(source("queries")).toContainText("sess.query");

  await goto("ch04-surfaces.html#graphql");
  await expect(source("graphql")).toContainText("#gql.query");
  await select("graphql", "sdl");
  await expect(source("graphql")).toContainText("Schema::of_sdl");
  await select("graphql", "function");
  await expect(source("graphql")).toContainText("Schema::new()");

  await goto("ch05-rpc.html#handler");
  await expect(source("rpc")).toContainText("#rpc.service");
  await select("rpc", "spec");
  await expect(source("rpc")).toContainText("service Greeter");
  await select("rpc", "function");
  await expect(source("rpc")).toContainText("fn say_hello");

  await goto("ch06-assembly.html#assemble");
  await expect(source("assembly")).toContainText("Server::new");
  await select("assembly", "config");
  await expect(source("assembly")).toContainText("RestConf::from_yaml");

  await goto("ch10-map.html#outside");
  await expect(source("mcp")).toContainText("#mcp.tool");
  await select("mcp", "type");
  await expect(source("mcp")).toContainText("impl @moonmcp.Provider");
  await select("mcp", "function");
  await expect(source("mcp")).toContainText("mcp.tool");
  await expect(source("client")).toContainText("@moonfetch.Client::new");
  await select("client", "grpc");
  await expect(source("client")).toContainText("ch.unary");
});

test("switching explanations preserves every live state and highlights the matching lines", async ({
  page,
}) => {
  await mountStaticDocs(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  const open = async (key) => {
    await page.goto(ORIGIN + "/track-" + key + ".html#lab");
    await expect(page.locator("[data-reset]")).toBeEnabled();
  };
  const change = (name) => page.locator('.view-switch [data-style="' + name + '"]').click();
  const output = page.locator("[data-sb-out]");
  const state = () => output.textContent();
  await open("ui");
  await page.locator("[data-sb-a]").press("End");
  await change("tty");
  await expect(output).toContainText("count=24");
  await expect(page.locator(".focus-line").first()).toContainText("Terminal Cell");
  await page.locator('.code [data-style="canvas"]').click();
  await expect(output).toContainText("[Canvas 2D] count=24");
  await page.locator('[data-scope="renderer"][data-code] button[data-style="gpu"]').click();
  await open("game");
  await expect(page.locator('[data-scope="renderer"][data-code] .pane:visible')).toContainText(
    "gpu.render",
  );
  await page.locator("[data-save]").click();
  const frame = await state();
  await change("trace");
  await expect(output).toHaveText(frame);
  await expect(page.locator('[data-view="trace"] tbody tr').last()).toContainText(
    frame.split("hash=")[1],
  );
  await page.locator("[data-sb-b]").press("Home");
  await change("scene");
  await page.locator("[data-restore]").click();
  await expect(output).toHaveText(frame);
  await open("stl");
  await page.locator("[data-next]").click();
  await page.locator("[data-next]").click();
  await change("table");
  await expect(page.locator(".step")).toHaveText("3 / 5");
  await expect(page.locator('[data-view="table"] tbody tr').nth(3).locator("td").last()).toHaveText(
    "9",
  );
  await open("sys");
  await page.locator('[data-event="1"]').click();
  await change("states");
  await expect(output).toContainText("Open(1)");
  await page.locator('[data-event="2"]').click();
  await change("bits");
  await expect(output).toContainText("Closed(2)");
  await open("ai");
  await page.locator('[data-n="10001"]').click();
  const meter = page.locator(".cells i").first();
  expect(await meter.evaluate((el) => el.offsetWidth <= el.parentElement.clientWidth)).toBe(true);
  const samples = await state();
  await change("formula");
  await expect(output).toHaveText(samples);
  await expect(page.locator(".formula")).toContainText("10000");
  await page.locator('[data-scope="client"][data-code] button[data-style="mcp"]').click();
  await page.goto(ORIGIN + "/ch10-map.html#outside");
  await expect(page.locator('[data-code][data-scope="client"] .pane:visible')).toContainText(
    "mcp.call_tool",
  );
  await open("stl");
  await expect(page.locator('[data-view="table"]')).toBeVisible();
  await page.locator("button[data-menu]").click();
  await page.locator('.section-index a[href="#shortest-path"]').click();
  await expect(page).toHaveURL(/#shortest-path$/);
  await expect(page.locator("button[data-menu]")).toHaveAttribute("aria-expanded", "false");
  expect(errors).toEqual([]);
});

test("six-track preferences link to the chosen lesson and the Chinese menu holds position", async ({
  page,
}) => {
  await mountStaticDocs(page);
  await page.setViewportSize({ width: 774, height: 632 });
  await page.addInitScript(() => sessionStorage.setItem("moonhelo.lang", "zh"));
  await page.goto(ORIGIN + "/");
  await page.locator("[data-styles]").click();
  const dialog = page.locator("#preferences");
  const picker = dialog.locator("select");
  await expect(picker).toHaveValue("T3");
  await expect(picker.locator("option:checked")).toContainText("后端");
  for (const [num, scope] of ["ui", "ai", "routes", "stl", "game", "sys"].entries()) {
    await picker.selectOption("T" + (num + 1));
    await expect(dialog.locator('[data-scope="' + scope + '"]')).toBeVisible();
  }
  await picker.selectOption("T1");
  await dialog.locator('[data-scope="renderer"] [data-style="cpu"]').click();
  await picker.selectOption("T5");
  const renderer = dialog.locator('[data-scope="renderer"]');
  await expect(renderer.locator('[data-style="cpu"]')).toHaveAttribute("aria-pressed", "true");
  await renderer.getByRole("link").click();
  await expect(page).toHaveURL(/track-game\.html#snapshot-render$/);
  await expect(page.locator('[data-code][data-scope="renderer"] .pane:visible')).toContainText(
    "cpu.render",
  );
  await page.goto(ORIGIN + "/ch03-rows.html#query");
  await page.evaluate(() => document.fonts.ready);
  const top = () => page.locator("#query").evaluate((el) => el.getBoundingClientRect().top);
  const initial = await top();
  const menu = page.locator("button[data-menu]");
  await menu.click();
  const active = page.locator(".section-index a.on");
  await expect(active).toHaveAttribute("href", "#query");
  expect(
    await active.locator('[data-lang="zh"]').evaluate((el) => el.getBoundingClientRect().width),
  ).toBeGreaterThan(120);
  expect(Math.abs((await top()) - initial)).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  expect(Math.abs((await top()) - initial)).toBeLessThan(2);
});

test("lab and source links keep the same experiment and place when the language changes", async ({
  page,
}) => {
  await mountStaticDocs(page);
  await page.setViewportSize({ width: 390, height: 710 });
  const y = (locator) => locator.evaluate((el) => el.getBoundingClientRect().top);
  for (const track of ["ui", "ai", "stl", "game", "sys"]) {
    await page.goto(ORIGIN + "/track-" + track + ".html#lab");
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
    await page.locator('[data-lang-option="' + next + '"]').click();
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
});
