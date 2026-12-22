import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";

const browser =
  process.env.BROWSER === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 980, height: 720 },
    reducedMotion: "no-preference",
  });
  p.on("pageerror", (error) => {
    throw error;
  });
  await p.goto("http://localhost:1420");
  await p.click("#custom-toggle");
  for (const [key, value] of Object.entries({ rows: 3, columns: 3, mines: 1 }))
    await p.fill("#custom-" + key, String(value));
  await p.click("#custom-submit");
  // Opening the center always puts the only mine in the top left.
  await p.evaluate(() => {
    Math.random = () => 0;
  });
  const cells = p.locator(".cell");
  const center = cells.nth(4);
  const effects = p.locator(
    "#board :is(.pressing,.responding,.candidate,.releasing,.mismatch,.cleared,.chord-ripple)",
  );
  async function preview(expected) {
    await center.hover();
    await p.mouse.down();
    assert.match(await center.getAttribute("class"), /\bpressing\b/);
    assert.deepEqual(
      await p
        .locator(".candidate")
        .evaluateAll((nodes) => nodes.map((node) => Number(node.value))),
      expected,
    );
  }
  async function feedback(state, reduced = false) {
    const result = await center.evaluate(
      (cell, state) => ({
        active: cell.matches(".responding." + state),
        rings: document.querySelectorAll(".chord-ripple").length,
        hints: document.querySelectorAll(".number-hint").length,
        motion: cell.querySelector("span").getAnimations().length,
      }),
      state,
    );
    assert.equal(result.active, true, state);
    assert.equal(result.hints, 0);
    assert.equal(result.rings, state === "cleared" && !reduced ? 1 : 0);
    if (reduced) assert.equal(result.motion, 0);
    if (state === "mismatch") {
      assert.equal(await p.innerText("#status"), "游戏进行中");
      assert.equal(await p.locator(".open").count(), 1);
    }
  }

  await center.click();
  await preview([0, 1, 2, 3, 5, 6, 7, 8]);
  await p.mouse.up();
  await feedback("mismatch");
  await center.dblclick();
  await feedback("mismatch");
  await p.keyboard.press("F2");
  assert.equal(await effects.count(), 0);

  await center.click();
  await cells.first().click({ button: "right" });
  for (const action of ["leave", "escape"]) {
    await preview([1, 2, 3, 5, 6, 7, 8]);
    if (action === "leave") await p.mouse.move(5, 5);
    else await p.keyboard.press("Escape");
    await p.mouse.up();
    assert.equal(await effects.count(), 0);
    assert.equal(await p.locator(".open").count(), 1);
  }
  await preview([1, 2, 3, 5, 6, 7, 8]);
  await p.mouse.up();
  await feedback("cleared");
  assert.equal(await p.getAttribute("#board", "data-state"), "won");
  await p.keyboard.press("F2");
  assert.equal(await effects.count(), 0);

  await p.emulateMedia({ reducedMotion: "reduce" });
  await center.click();
  await center.press("Enter");
  await feedback("mismatch", true);
  await cells.first().click({ button: "right" });
  await center.press("Shift+Enter");
  await feedback("cleared", true);
  assert.equal(await p.getAttribute("#board", "data-state"), "won");
  await effects.first().waitFor({ state: "detached", timeout: 2000 });
  assert.equal(await effects.count(), 0);
} finally {
  await browser.close();
}
