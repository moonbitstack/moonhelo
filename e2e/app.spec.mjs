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
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

async function mountStaticDocs(page) {
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css; charset=utf-8", body: "" })
  );
  await page.route("https://fonts.gstatic.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: "" })
  );
  await page.route("https://cdn.jsdelivr.net/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css; charset=utf-8", body: "" })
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

test("black-box user explores Hello MoonBit Stack course, bilingual toggle, global style tabs, and mobile drawer", async ({ page }) => {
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
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Getting started with the MoonBit backend stack"
  );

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
      "The Hello MoonBit Stack cover page displays the headline Getting started with the MoonBit backend stack, an HTTP GET /users/1 request and response card, a nine-library stack list, and clear navigation with no overlapping text"
    );
  }

  // Switch language to Chinese from user-visible topbar selector, verify via AI + ARIA, then restore English
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("option", { name: "zh" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("MoonBit 后端与微服务");
  await expect(page.getByText("九个库，一次请求")).toBeVisible();
  if (hasKey) {
    await agent.aiAssert(
      "The page is now displayed in Chinese with the title MoonBit 后端与微服务 快速入门 and no English duplicate paragraphs visible beside the Chinese text"
    );
  }

  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("option", { name: "en" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Getting started with the MoonBit backend stack"
  );

  // Scroll to the "Show code as" style picker on the cover, pick "Annotations", then enter Chapter 01 -> 02
  const styleGroup = page.getByRole("group", { name: "API style" });
  await styleGroup.scrollIntoViewIfNeeded();
  await styleGroup.getByRole("button", { name: "Annotations" }).click();
  await expect(styleGroup.getByRole("button", { name: "Annotations" })).toHaveAttribute("aria-pressed", "true");

  await page.evaluate(() => window.scrollTo(0, 0));
  await agent.aiAct('Click the "Start with chapter 01" link');
  await page.waitForURL("**/ch01-service.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A service is a function");

  await page.getByRole("link", { name: /Next.*One spec, one model/i }).click();
  await page.waitForURL("**/ch02-spec.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One spec, one model");
  await expect(page.getByText("2 / 10")).toBeVisible();

  // Global style preference persisted: Annotations tab is selected showing #orm.table
  const codeTabs = page.getByRole("tablist", { name: "API style" });
  await codeTabs.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(150);
  await expect(page.getByRole("tab", { name: "Annotations" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText('#orm.table(name="user")')).toBeVisible();

  // Switch tab to Function via accessible ARIA tab role and verify via AI visual assertion
  await page.getByRole("tab", { name: "Function", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Function", exact: true })).toHaveAttribute("aria-selected", "true");
  const modelCode = page.getByText("Model::from_fields");
  await expect(modelCode).toBeVisible();
  await modelCode.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(150);

  if (hasKey) {
    await agent.aiAssert(
      'Chapter 02 displays the generated model code block with the "Function" tab active showing Model::from_fields and clean readable typography with no overlapping text'
    );
  }

  // Navigate to Chapter 03 via sidebar link and verify progress reaches 3 / 10
  await page.evaluate(() => window.scrollTo(0, 0));
  await agent.aiAct('Click the "Rows and sessions" link');
  await page.waitForURL("**/ch03-rows.html");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rows and sessions");
  await expect(page.getByText(/^[34] \/ 10$/)).toBeVisible();

  // 4-state theme switch (system / light / dark / scheduled + timezone) & 390px mobile responsive drawer check
  const themeBtn = page.getByRole("button", { name: "Switch theme" });
  await themeBtn.click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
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
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Systems, registers & protocols track");
  await expect(page.locator("[data-sb-out]")).toContainText("state=");

  await page.goto(`${ORIGIN}/ch03-rows.html`);
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(2);

  const menuBtn = page.getByRole("button", { name: "Contents" });
  await menuBtn.click();
  await expect(menuBtn).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menuBtn).toHaveAttribute("aria-expanded", "false");

  expect(errors).toEqual([]);
});

test("black-box user exercises live greet-server HTTP, GraphQL, and OpenAPI docs UI in CI", async ({ page }) => {
  test.skip(
    process.env.CI !== "true" && process.env.MOONHELO_LIVE_WIRE !== "1",
    "Live socket server leg runs in isolated CI / container environments"
  );

  const binCandidates = [
    path.join(ROOT, "_build", "native", "debug", "build", "cmd", "greet-server", "greet-server.exe"),
    path.join(ROOT, "_build", "native", "debug", "build", "cmd", "greet-server", "greet-server"),
  ];
  const bin = binCandidates.find((p) => fs.existsSync(p));
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "moonhelo-e2e-"));
  const proc = bin
    ? spawn(bin, [], { cwd: workDir, stdio: "ignore" })
    : spawn("moon", ["run", "src/cmd/greet-server", "--target", "native"], { cwd: ROOT, stdio: "ignore" });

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
    proc.kill("SIGTERM");
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});
