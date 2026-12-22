import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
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
  const cells = page.locator(".cell");
  assert.equal(await cells.count(), 864);
  async function seed() {
    await page.evaluate(() => {
      let seed = 37,
        first = true;
      Math.random = () => {
        if (first) {
          first = false;
          return 0.519;
        }
        return (seed = (seed * 16807) % 2147483647) / 2147483647;
      };
      document.querySelector(".cell").click();
    });
    await page.waitForTimeout(400);
  }
  await seed();
  assert.equal(await page.locator(".open").count(), 4);
  // The same grid node must survive restarts, and an ordinary move should
  // mutate only its target. Include the accessibility attributes in this check.
  const changes = await page.evaluate(async () => {
    const board = document.querySelector("#board"),
      target = board.querySelectorAll(".cell")[40];
    window.firstButton = board.querySelector(".cell");
    const observed = new Set();
    const observer = new MutationObserver((records) => {
      for (const record of records)
        observed.add(record.target.closest(".cell"));
    });
    observer.observe(board, {
      attributes: true,
      childList: true,
      subtree: true,
    });
    target.dispatchEvent(
      new MouseEvent("click", { bubbles: true, shiftKey: true }),
    );
    await Promise.resolve();
    observer.disconnect();
    return [
      observed.size,
      observed.has(target),
      target.getAttribute("aria-label"),
    ];
  });
  assert.deepEqual(changes, [1, true, "2行 5列 已插旗"]);
  await cells.nth(40).click({ button: "right" });
  await page.evaluate(() => {
    const board = document.querySelector("#board");
    board.querySelectorAll(".cell")[450].click();
    const canvas = board.querySelector(".blasts");
    if (!canvas) throw Error("No explosion");
    const ctx = canvas.getContext("2d");
    const read = () =>
      ctx.getImageData(
        Math.floor((canvas.width * 18.5) / 36),
        Math.floor((canvas.height * 12.5) / 24),
        1,
        1,
      ).data[3];
    window.counts = [board.querySelectorAll(".mine").length];
    const observe = () => {
      window.counts.push(board.querySelectorAll(".mine").length);
      if (canvas.isConnected) requestAnimationFrame(observe);
    };
    requestAnimationFrame(() => {
      window.firstAlpha = read();
      observe();
    });
  });
  await page.waitForFunction(() => window.firstAlpha > 0);
  if (process.env.CAPTURE)
    await page.screenshot({ path: process.env.CAPTURE + "-start.png" });
  assert.equal(await page.locator(".hit").count(), 1);
  assert.match(await page.getAttribute(".hit", "aria-label"), /踩中地雷/);
  assert.ok(await page.evaluate(() => document.getAnimations().length < 12));
  if (process.env.CAPTURE) {
    await page.waitForTimeout(170);
    await page.screenshot({ path: process.env.CAPTURE + "-wave.png" });
  }
  await page
    .locator("canvas.blasts")
    .waitFor({ state: "detached", timeout: 12000 });
  const counts = await page.evaluate(() => window.counts);
  assert.equal(counts[0], 1);
  assert.ok(
    counts.every(
      (n, i) => !i || n === counts[i - 1] || n === counts[i - 1] + 1,
    ),
  );
  assert.equal(counts.at(-1), 220);
  assert.equal(await page.locator(".mine").count(), 220);
  assert.equal(await page.getAttribute("#board", "data-state"), "lost");
  if (process.env.CAPTURE)
    await page.screenshot({ path: process.env.CAPTURE + "-end.png" });
  const lastMine = await page
    .locator(".mine")
    .last()
    .evaluate((el) => Number(el.value));
  await page.click("#restart");
  assert.equal(
    await page.evaluate(
      () => document.querySelector(".cell") === window.firstButton,
    ),
    true,
  );
  await seed();
  // If an unflag animation finishes while its mine is still waiting, reset
  // must still clear that cell's terminal label and cancel queued ignitions.
  await page.evaluate((index) => {
    const cells = document.querySelectorAll(".cell");
    for (let k = 0; k < 2; k++) {
      cells[index].dispatchEvent(
        new MouseEvent("click", { bubbles: true, shiftKey: true }),
      );
    }
    cells[450].click();
  }, lastMine);
  await page.waitForTimeout(210);
  await page.click("#restart");
  assert.match(await cells.nth(lastMine).getAttribute("aria-label"), /未翻开/);
  await page.waitForTimeout(60);
  assert.equal(await page.locator(".hit,.mine,.open,canvas").count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed();
  await cells.nth(450).click();
  assert.equal(await page.locator(".hit").count(), 1);
  assert.equal(await page.locator("canvas").count(), 0);
  assert.equal(await page.locator(".mine").count(), 220);
  console.log(
    "Master board, local updates, explosion, cancellation and reduced motion passed",
  );
} finally {
  await browser.close();
}
