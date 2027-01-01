import assert from "node:assert/strict";
import { withGamePage } from "../browser.mjs";

await withGamePage(async (page) => {
  await page.click("#level-toggle");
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
  // The seeded position has a mine at 2 and a safe square at 3.
  await cells.nth(2).click({ button: "right" });
  await cells.nth(3).click({ button: "right" });
  await page.evaluate(() => {
    const board = document.querySelector("#board");
    board.querySelectorAll(".cell")[450].click();
    if (
      !board.querySelector('.flag[value="2"]') ||
      !board.querySelector('.wrong[value="3"]')
    )
      throw Error("Flag coverage before the wave reached the mines");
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
    window.distances = [];
    const observer = new MutationObserver((changes) => {
      for (const { target } of changes) {
        if (!target.matches(".mine")) continue;
        const index = Number(target.value);
        window.distances.push(
          Math.hypot((index % 36) - 18, Math.floor(index / 36) - 12),
        );
      }
    });
    observer.observe(board, {
      attributes: true,
      attributeFilter: ["class"],
      subtree: true,
    });
    const observe = () => {
      window.counts.push(board.querySelectorAll(".mine").length);
      if (canvas.isConnected) requestAnimationFrame(observe);
      else observer.disconnect();
    };
    requestAnimationFrame(() => {
      window.firstAlpha = read();
      observe();
    });
  });
  await page.waitForFunction(() => window.firstAlpha > 0);
  if (process.env.CAPTURE)
    await page.screenshot({ path: process.env.CAPTURE + "-start.png" });
  assert.equal(await page.locator("#board .hit").count(), 1);
  assert.match(
    await page.getAttribute("#board .hit", "aria-label"),
    /踩中地雷/,
  );
  assert.ok(await page.evaluate(() => document.getAnimations().length < 12));
  if (process.env.CAPTURE) {
    await page.waitForTimeout(170);
    await page.screenshot({ path: process.env.CAPTURE + "-wave.png" });
  }
  await page
    .locator("canvas.blasts")
    .waitFor({ state: "detached", timeout: 4500 });
  const { counts, distances } = await page.evaluate(() => ({
    counts: window.counts,
    distances: window.distances,
  }));
  assert.equal(counts[0], 1);
  assert.ok(counts.every((n, i) => !i || n >= counts[i - 1]));
  assert.ok(new Set(counts).size > 5);
  assert.equal(distances.length, 219);
  assert.deepEqual(
    distances,
    [...distances].sort((a, b) => a - b),
  );
  assert.equal(counts.at(-1), 220);
  assert.equal(await page.locator("#board .mine").count(), 220);
  assert.match(await cells.nth(2).getAttribute("class"), /mine marked/);
  assert.match(await cells.nth(2).getAttribute("aria-label"), /已标记的地雷/);
  assert.equal(await cells.nth(3).getAttribute("class"), "cell wrong");
  assert.equal(await page.getAttribute("#board", "data-state"), "lost");
  if (process.env.CAPTURE)
    await page.screenshot({ path: process.env.CAPTURE + "-end.png" });
  const lastMine = await page
    .locator("#board .mine")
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
  assert.equal(
    await page.locator("#board :is(.hit,.mine,.open,.wrong,canvas)").count(),
    0,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed();
  await cells.nth(2).click({ button: "right" });
  await cells.nth(450).click();
  assert.equal(await page.locator("#board .hit").count(), 1);
  assert.equal(await page.locator("#board canvas").count(), 0);
  assert.equal(await page.locator("#board .mine").count(), 220);
  assert.match(await cells.nth(2).getAttribute("class"), /mine marked/);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.click("#level-toggle");
  await page.click("#custom-toggle");
  for (const [key, value] of Object.entries({
    rows: 40,
    columns: 40,
    mines: 1598,
  }))
    await page.fill("#custom-" + key, String(value));
  await page.click("#custom-submit");
  const fitted = (await cells.first().boundingBox()).width;
  await page.click('[aria-label="放大"]');
  assert.ok((await cells.first().boundingBox()).width > fitted);
  await page.evaluate(() => {
    Math.random = () => 0;
    const cells = document.querySelectorAll(".cell");
    cells[0].click();
    cells[1].click();
    if (!document.querySelector("#board canvas.blasts"))
      throw Error("Missing dense minefield wave");
  });
  assert.equal((await cells.first().boundingBox()).width, fitted);
  await page
    .locator("#board canvas.blasts")
    .waitFor({ state: "detached", timeout: 4500 });
  assert.equal(await page.locator("#board .mine").count(), 1598);
  console.log(
    "Master board, local updates, radial explosions, flags, cancellation, reduced motion and dense boards passed",
  );
});
