// Takes the README's pictures from the live site: node brand/screenshots.mjs <folder>
// Needs Chrome (or PW_CHANNEL=msedge) and playwright-core, which .github/workflows/screenshots.yml installs.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const SITE = "https://topdevs.web.app/";
const folder = process.argv[2] || "screenshots";
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || "chrome",
});
async function open(path, width, height, ready) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: width < 500 ? 2 : 1.5,
  });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto(SITE + path);
  await page.locator(ready).first().waitFor();
  // Avatars, contribution graphs and fonts arrive after the list.
  await page.waitForTimeout(4000);
  return page;
}
const save = (target, name) =>
  target.screenshot({ path: `${folder}/${name}.png` });
try {
  await Promise.all([
    (async () => {
      const page = await open("", 1280, 1400, "tbody tr");
      await save(page, "ranking");
      await page.getByRole("searchbox").fill("harindujayakody");
      await page.getByRole("button", { name: "Harindu Jayakody" }).first().click();
      await page.getByText("Top starred projects").waitFor();
      await page.waitForTimeout(3000);
      await save(page.getByRole("dialog"), "profile");
    })(),
    open("", 390, 844, "tbody tr").then((page) => save(page, "phone-week")),
    open("#streaks", 390, 844, "tbody tr").then((page) => save(page, "phone-streaks")),
    open("ranking-factors", 1280, 1290, "h1").then((page) => save(page, "ranking-factors")),
    (async () => {
      const page = await open("#projects", 1280, 1250, "[role=tabpanel][data-state=active] ol li");
      await page.evaluate(() => {
        document.querySelector("[role=tablist]").scrollIntoView();
        scrollBy(0, -66);
      });
      await page.waitForTimeout(1000);
      await save(page, "projects");
    })(),
  ]);
} finally {
  await browser.close();
}
