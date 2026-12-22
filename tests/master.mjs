import { webkit, chromium } from "playwright";
import assert from "node:assert/strict";

// Run against the production preview. Measure input + DOM flush and frame
// delivery separately so the display refresh interval isn't counted as JS.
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
  await page.waitForSelector(".cell");
  const results = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => resolve(performance.now())),
      );
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const round = (n) => Math.round(n * 100) / 100;
    const stats = (times) => {
      const sorted = times.slice().sort((a, b) => a - b);
      return {
        median: round(sorted[Math.floor(sorted.length / 2)]),
        p95: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
        max: round(sorted.at(-1)),
      };
    };
    const board = document.querySelector("#board");
    const run = async (f) => {
      const t = performance.now();
      f();
      await Promise.resolve();
      await Promise.resolve();
      void board.offsetWidth;
      return performance.now() - t;
    };
    const master = await run(() =>
      document.querySelectorAll(".levels button")[4].click(),
    );
    await pause(350);
    const tile = (i) => board.querySelectorAll(".cell")[i];
    const toggle = (el) =>
      el.dispatchEvent(
        new MouseEvent("click", { bubbles: true, shiftKey: true }),
      );
    const flags = [],
      moves = [],
      starts = [],
      losses = [],
      frames = [],
      peaks = [],
      resets = [],
      blastFrames = [];
    let count;
    for (let trial = 0; trial < 3; trial++) {
      await frame();
      const target = tile(400);
      for (let i = 0; i < 32; i++) {
        const t = await frame();
        const dt = await run(() => toggle(target));
        if (i > 3) flags.push(dt);
        frames.push((await frame()) - t);
      }
      const buttons = Array.from(board.querySelectorAll(".cell"));
      for (let i = 1; i <= 24; i++) {
        moves.push(await run(() => buttons[i].focus({ preventScroll: true })));
      }
      await pause(260);
      // Place first mine in the middle (450), then use a reproducible layout.
      let seed = 37,
        first = true;
      Math.random = () => {
        if (first) {
          first = false;
          return 0.519;
        }
        return (seed = (seed * 16807) % 2147483647) / 2147483647;
      };
      starts.push(await run(() => buttons[0].click()));
      await pause(400);
      count = board.querySelectorAll(".open").length;
      const origin = await frame();
      losses.push(await run(() => buttons[450].click()));
      if (board.dataset.state !== "lost") throw Error("Unexpected mine layout");
      peaks.push(document.getAnimations().length);
      let prev = origin;
      while (prev - origin < 1000) {
        const current = await frame();
        blastFrames.push(current - prev);
        prev = current;
      }
      resets.push(await run(() => document.querySelector("#restart").click()));
      await pause(300);
    }
    return {
      cells: board.querySelectorAll(".cell").length,
      firstOpened: count,
      buildMs: round(master),
      flagMs: stats(flags),
      focusMs: stats(moves),
      firstMs: stats(starts),
      lossMs: stats(losses),
      restartMs: stats(resets),
      flagFrameMs: stats(frames),
      blastFrameMs: stats(blastFrames),
      peakAnimations: Math.max(...peaks),
    };
  });
  assert.equal(results.cells, 864);
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
