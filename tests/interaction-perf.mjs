import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";

const browser =
  process.env.BROWSER === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });

try {
  const page = await browser.newPage({
    viewport: { width: 980, height: 720 },
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto(process.env.URL || "http://localhost:1420");
  await page.locator(".levels button").nth(4).click();
  await page.waitForTimeout(350);
  const measure = async (mode) =>
    page.evaluate(async (mode) => {
      const frame = () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => resolve(performance.now())),
        );
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const stats = (samples) => {
        const sorted = [...samples].sort((a, b) => a - b);
        const percentile = (p) =>
          +sorted[Math.ceil(sorted.length * p) - 1].toFixed(2);
        return {
          median: percentile(0.5),
          p95: percentile(0.95),
          max: percentile(1),
        };
      };
      const board = document.querySelector("#board");
      const cells = board.querySelectorAll(".cell");
      const run = async (fn) => {
        const start = performance.now();
        fn();
        await Promise.resolve();
        await Promise.resolve();
        void board.offsetWidth;
        return performance.now() - start;
      };
      const press = [],
        release = [],
        intervals = [],
        flood = [],
        firstFrame = [],
        peaks = [];
      let opened;
      for (let trial = 0; trial < 5; trial++) {
        let seed = 6789;
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const start = await frame();
        const dt = await run(() => cells[mode === "master" ? 450 : 0].click());
        const nextFrame = await frame();
        opened = board.querySelectorAll(".open").length;
        if (board.dataset.state !== "playing") throw Error("Unexpected layout");
        if (mode === "master") {
          await wait(400);
          const digit = cells[524];
          if (!digit.matches(".open.n1"))
            throw Error("Missing reference number");
          for (let i = 0; i < 12; i++) {
            const tap = (type) =>
              run(() =>
                digit.dispatchEvent(
                  new PointerEvent(type, {
                    button: 0,
                    bubbles: true,
                    pointerType: "mouse",
                  }),
                ),
              );
            const a = await frame();
            press.push(await tap("pointerdown"));
            const b = await frame();
            release.push(await tap("pointerup"));
            const c = await frame();
            intervals.push(b - a, c - b);
          }
          if (!digit.classList.contains("mismatch"))
            throw Error("Missing feedback");
        } else {
          flood.push(dt);
          firstFrame.push(nextFrame - start);
          peaks.push(board.getAnimations({ subtree: true }).length);
          let last = nextFrame;
          while (last - nextFrame < 350) {
            const now = await frame();
            intervals.push(now - last);
            last = now;
          }
        }
        document.querySelector("#restart").click();
        await wait(300);
      }
      return mode === "master"
        ? {
            opened,
            pressMs: stats(press),
            releaseMs: stats(release),
            frameMs: stats(intervals),
          }
        : {
            opened,
            openMs: stats(flood),
            firstFrameMs: stats(firstFrame),
            frameMs: stats(intervals),
            peakBoardAnimations: Math.max(...peaks),
          };
    }, mode);

  const master = await measure("master");
  await page.click("#custom-toggle");
  for (const [k, v] of Object.entries({ rows: 40, columns: 40, mines: 32 }))
    await page.fill("#custom-" + k, String(v));
  await page.click("#custom-submit");
  await page.waitForTimeout(350);
  const flood = await measure("flood");
  assert.ok(flood.opened > 1400);
  console.log(JSON.stringify({ master, flood }, null, 2));
} finally {
  await browser.close();
}
