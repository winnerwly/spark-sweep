// Render the same game artwork at Finder's standard and Retina densities.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const scale of [1, 2]) {
    const page = await browser.newPage({ deviceScaleFactor: scale });
    await page.goto(new URL("background.html", import.meta.url).href);
    const file = scale === 1 ? "background.png" : "background@2x.png";
    await page.locator("main").screenshot({
      path: fileURLToPath(new URL(file, import.meta.url)),
      animations: "disabled",
    });
    await page.close();
  }
} finally {
  await browser.close();
}
