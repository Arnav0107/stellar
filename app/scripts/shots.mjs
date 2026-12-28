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

async function checkOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  const ok = overflow.scrollW <= overflow.clientW + 1;
  console.log(`OVERFLOW ${label}: scrollW=${overflow.scrollW} clientW=${overflow.clientW} ok=${ok}`);
  return ok;
}

async function main() {
  const { chromium } = await import("playwright");
  const preview = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { stdio: "pipe" }
  );

  const consoleErrors = [];
  const pageErrors = [];
  let browser;

  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({ headless: true });

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });

    // 0. Black fluid start animation frames + 1. Landing hero (1440px)
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(420);
    await page.screenshot({ path: path.join(OUT_DIR, "crz-00-fluid-intro-start.png") });
    await page.waitForTimeout(960);
    await page.screenshot({ path: path.join(OUT_DIR, "crz-00-fluid-intro-wave.png") });
    await page.waitForTimeout(1050);
    await checkOverflow(page, "landing-1440");
    await page.screenshot({ path: path.join(OUT_DIR, "crz-01-landing-hero.png") });

    // 2. Selected replay + poster showcase with overlay
    await page.locator("#work").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "crz-02-landing-posters.png") });

    // 3. Full-height 3-column hairline pillars
    await page.locator(".crz-pillars-section").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "crz-03-landing-pillars.png") });

    // 4. Scorecard table
    await page.locator(".crz-table-wrap").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "crz-04-landing-table.png") });

    // 5. Proof + marquee
    await page.locator(".crz-marquee").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "crz-05-landing-marquee.png") });

    // Responsive overflow checks (1280, 768)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(300);
    await checkOverflow(page, "landing-1280");
    await page.setViewportSize({ width: 768, height: 900 });
    await page.waitForTimeout(300);
    await checkOverflow(page, "landing-768");
    await page.setViewportSize({ width: 1440, height: 900 });

    // 6. Oracle tab
    await page.goto(`${BASE_URL}/#/app?tab=oracle`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await checkOverflow(page, "oracle-1440");
    await page.screenshot({ path: path.join(OUT_DIR, "crz-06-dashboard-oracle.png"), fullPage: true });

    // Interactions
    const edgeBtn = page.getByRole("button", { name: "Edge cases" });
    if ((await edgeBtn.count()) > 0) {
      await edgeBtn.click();
      await page.waitForTimeout(1600);
      console.log("INTERACTION edge-cases:", (await page.locator(".edge-box").textContent())?.trim().slice(0, 60));
    }

    await page.getByRole("button", { name: "Tour" }).click();
    await page.waitForTimeout(400);
    console.log("INTERACTION tour-open:", (await page.locator(".tour-title").textContent())?.trim());
    await page.locator(".tour-next").click();
    await page.waitForTimeout(300);
    console.log("INTERACTION tour-next:", (await page.locator(".tour-title").textContent())?.trim());
    await page.getByRole("button", { name: "Skip" }).click();

    // 7. Replay tab
    await page.getByRole("tab", { name: /Exploit Replay/i }).click();
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await checkOverflow(page, "replay-1440");
    await page.screenshot({ path: path.join(OUT_DIR, "crz-07-dashboard-replay.png"), fullPage: true });

    // 8. Shield tab
    await page.getByRole("tab", { name: /Shield/i }).click();
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await checkOverflow(page, "shield-1440");
    await page.screenshot({ path: path.join(OUT_DIR, "crz-08-dashboard-shield.png"), fullPage: true });

    // 9. Reduced-motion verification
    const rmCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await rmPage.waitForTimeout(400);
    const rmChecks = await rmPage.evaluate(() => {
      const hero = document.querySelector(".crz-mega-word");
      const track = document.querySelector(".crz-marquee-track");
      return {
        heroOpacity: hero ? getComputedStyle(hero).opacity : null,
        marqueeTransform: track ? getComputedStyle(track).transform : null,
        mqMatches: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      };
    });
    console.log("REDUCED_MOTION:", JSON.stringify(rmChecks));
    await rmCtx.close();

    // 10. Mobile 400px landing & menu & oracle
    const mobCtx = await browser.newContext({ viewport: { width: 400, height: 844 } });
    const mobPage = await mobCtx.newPage();
    await mobPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await mobPage.waitForTimeout(2300);
    await checkOverflow(mobPage, "landing-400");
    await mobPage.screenshot({ path: path.join(OUT_DIR, "crz-09-mobile-landing.png") });

    await mobPage.getByRole("button", { name: "Open menu" }).click();
    await mobPage.waitForTimeout(400);
    console.log("INTERACTION mobile-menu-open:", await mobPage.locator("#crz-mobile-menu").isVisible());
    await mobPage.keyboard.press("Escape");
    await mobPage.waitForTimeout(300);

    await mobPage.goto(`${BASE_URL}/#/app?tab=oracle`, { waitUntil: "domcontentloaded" });
    await mobPage.waitForTimeout(3000);
    await checkOverflow(mobPage, "oracle-400");
    await mobPage.screenshot({ path: path.join(OUT_DIR, "crz-10-mobile-oracle.png") });
    await mobCtx.close();

    await ctx.close();
    console.log("CONSOLE_ERRORS:", consoleErrors.length, consoleErrors.slice(0, 5));
    console.log("PAGE_ERRORS:", pageErrors.length, pageErrors.slice(0, 5));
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
