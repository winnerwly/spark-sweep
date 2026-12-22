import { chromium, webkit } from "playwright";

export async function withGamePage(run, options = {}) {
  const browser =
    process.env.BROWSER === "webkit"
      ? await webkit.launch()
      : await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 980, height: 720 },
      reducedMotion: "no-preference",
      ...options,
    });
    page.on("pageerror", (error) => {
      throw error;
    });
    await page.goto(process.env.URL || "http://localhost:1420");
    await run(page);
  } finally {
    await browser.close();
  }
}
