import assert from "node:assert/strict";
import { withGamePage } from "../browser.mjs";

await withGamePage(async (page) => {
  const intro = page.locator('.window[data-launch] #launch[role="status"]');
  const readyCell = page.locator(".window:not([data-launch]) .cell").first();

  async function checkReady(timeout) {
    await page.locator("#launch").waitFor({ state: "detached", timeout });
    await readyCell.waitFor({ timeout });
    assert.equal(await page.getAttribute("#board", "data-state"), "ready");
    assert.equal(await page.locator(".cell.open, .cell.flag").count(), 0);
  }

  await intro.waitFor({ timeout: 1500 });
  assert.equal(await page.locator(".cell").first().isVisible(), false);
  await page.keyboard.press("f");
  await checkReady(3000);
  assert.equal(await page.innerText("#elapsed"), "00:00");
  await page.click("#restart");
  assert.equal(await intro.count(), 0);
  await page.click("#level-toggle");
  await page.locator(".levels button").nth(1).click();
  assert.equal(await intro.count(), 0);
  await page.click("#theme-toggle");

  for (const action of ["Enter", "Escape", "Space", "click"]) {
    await page.reload();
    await intro.waitFor({ timeout: 1500 });
    assert.equal(await page.locator(".window[data-night]").count(), 1);
    if (action === "click") {
      // Click over the center of the underlying board to catch click-through.
      const { width, height } = page.viewportSize();
      await page.mouse.click(width / 2, height / 2);
    } else await page.keyboard.press(action);
    await checkReady(650);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  assert.equal(await page.locator(".window[data-launch], #launch").count(), 0);
  await checkReady(650);
  await readyCell.click();
  assert.ok((await page.locator(".cell.open").count()) > 0);
  console.log("Launch, skip controls and reduced motion passed");
});
