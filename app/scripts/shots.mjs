import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT_DIR = path.resolve(process.cwd(), "..");
const OUT_DIR = path.join(ROOT_DIR, "docs/screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function main() {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch (err) {
    console.error("Playwright is not installed. Run: npm --prefix app i -D playwright && npx playwright install chromium");
    process.exit(1);
  }

  const preview = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { stdio: "pipe" }
  );

  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({ headless: true });

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    // Landing hero
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, "01-landing-hero.png") });

    // Landing scenario grid
    await page.locator("#scenarios").scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, "02-landing-scenarios.png") });

    // Comparison table
    await page.locator(".comp-table-wrap").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "03-landing-comparison.png") });

    // Proof + run it
    await page.locator("#proof").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "04-landing-proof.png") });

    // Oracle tab
    await page.goto(`${BASE_URL}/#/app?tab=oracle`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(OUT_DIR, "05-dashboard-oracle.png"), fullPage: true });

    // Replay tab
    await page.goto(`${BASE_URL}/#/app?tab=replay`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(OUT_DIR, "06-dashboard-replay.png"), fullPage: true });

    // Shield tab
    await page.goto(`${BASE_URL}/#/app?tab=shield`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(OUT_DIR, "07-dashboard-shield.png"), fullPage: true });

    // Reduced-motion check
    const rmCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await rmPage.waitForTimeout(400);
    await rmPage.screenshot({ path: path.join(OUT_DIR, "08-reduced-motion-landing.png") });
    await rmCtx.close();

    // Mobile 400px landing & oracle
    const mobCtx = await browser.newContext({ viewport: { width: 400, height: 844 } });
    const mobPage = await mobCtx.newPage();
    await mobPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await mobPage.waitForTimeout(800);
    await mobPage.screenshot({ path: path.join(OUT_DIR, "09-mobile-landing.png") });

    await mobPage.goto(`${BASE_URL}/#/app?tab=oracle`, { waitUntil: "domcontentloaded" });
    await mobPage.waitForTimeout(3000);
    await mobPage.screenshot({ path: path.join(OUT_DIR, "10-mobile-oracle.png") });
    await mobCtx.close();

    await ctx.close();
    console.log(`Saved screenshots to ${OUT_DIR}`);
  } finally {
    if (browser) await browser.close();
    preview.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
