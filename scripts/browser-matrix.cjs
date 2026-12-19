const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const url = (process.env.EUDYAAN_WEB_URL || "http://localhost:5000/web/") + "#";
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
  try {
    for (const theme of ["light", "dark", "system"]) {
      const page = await browser.newPage({ colorScheme: theme === "system" ? "dark" : theme });
      await page.addInitScript(value => localStorage.setItem("eudyaan.web.theme", value), theme);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      for (const width of [360, 390, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        for (const route of ["home", "support", "counsellors", "resources", "community", "chat", "practice", "urgent", "login", "profile"]) {
          await page.goto(url + route);
          await page.locator("main h1").waitFor();
          await page.getByRole("link", { name: "Urgent help", exact: true }).first().waitFor();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, [theme, width, route].join("/"));
          assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
          assert.equal(await page.getByText("Unable to load this page").count(), 0, route);
        }
      }
      await page.goto(url + "home");
      await page.reload();
      await page.locator("main h1").waitFor();
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Skip to content");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => document.activeElement.id), "main");
      assert.equal(await page.getByRole("navigation", { name: "Main navigation" }).count(), 1);
      await page.locator(".landing-hero img").evaluate((image) => image.decode());
      const timings = await page.evaluate(() => ({
        browserLoadMs: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
        imageBytes: performance.getEntriesByType("resource").find((entry) => entry.name.endsWith("/campus.webp"))?.encodedBodySize,
      }));
      console.log("TIMINGS", theme, JSON.stringify(timings));
      await page.goto(url + "practice");
      await page.getByLabel("Duration").selectOption("2");
      await page.getByRole("button", { name: "Start breathing" }).click();
      await page.getByRole("button", { name: "Pause breathing" }).click();
      await page.getByRole("button", { name: "Resume breathing" }).click();
      await page.getByRole("button", { name: "Stop", exact: true }).click();
      await page.getByText("Practice stopped").waitFor();
      assert.deepEqual(errors, []);
      await page.close();
      console.log("PASS", theme, "60 viewport/route checks, keyboard skip, accessible navigation and breathing controls");
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });



