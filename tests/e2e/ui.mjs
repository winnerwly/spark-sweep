import assert from "node:assert/strict";
import { withGamePage } from "../browser.mjs";

await withGamePage(async (p) => {
  const cells = p.locator(".cell");
  const mode = () => p.getAttribute("#flag-mode", "aria-pressed");
  await cells.first().waitFor();
  await p.click("#flag-mode");
  await p.keyboard.press("Enter");
  assert.equal(await p.locator(".flag").count(), 1);
  await p.keyboard.press("Escape");
  assert.equal(await mode(), "false");
  await p.keyboard.press("F2");
  await p.click("#restore");
  assert.equal(await p.locator(".flag").count(), 1);
  await p.keyboard.press("f");
  await cells.nth(40).click();
  const opened = await p.locator(".open").count();
  await p.locator(".levels button").first().click();
  assert.equal(await p.locator(".open").count(), opened);
  await p.waitForTimeout(1050);
  await p.locator(".levels button").nth(1).click();
  await p.keyboard.press("Meta+z");
  assert.equal(await p.locator(".open").count(), opened);
  assert.ok(Number(await p.innerText("#elapsed")) > 0);
  await p.click("#restart");
  const size = async () => (await cells.first().boundingBox()).width;
  const fitted = await size();
  await p.click('[aria-label="放大"]');
  assert.ok((await size()) > fitted);
  await p.click('[aria-label="适应窗口"]');
  assert.equal(await size(), fitted);
  await p.reload();
  await cells.first().waitFor();
  for (const modifier of ["Shift", "Control"]) {
    await p.keyboard.down(modifier);
    assert.equal(await mode(), "true");
    await cells.first().click();
    assert.equal(await p.locator(".flag").count(), 1);
    await p.keyboard.press("Enter");
    assert.equal(await p.locator(".flag,.open").count(), 0);
    await p.keyboard.up(modifier);
    assert.equal(await mode(), "false");
  }
  await p.keyboard.down("Shift");
  await p.keyboard.down("Control");
  await p.keyboard.up("Shift");
  assert.equal(await mode(), "true");
  await p.keyboard.up("Control");
  assert.equal(await mode(), "false");
  await p.click("#flag-mode");
  await p.keyboard.press("Shift");
  assert.equal(await mode(), "true");
  await p.click("#flag-mode");
  await p.keyboard.down("Shift");
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await mode(), "false");
  await p.keyboard.up("Shift");
  await p.reload();
  await cells.first().waitFor();

  await p.waitForTimeout(300);
  if (process.env.SCREENSHOT) await p.screenshot({ path: "/tmp/sl.png" });
  assert.equal(await cells.count(), 81);
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("f");
  const assertFlag = async (index) => {
    const button = cells.nth(index);
    assert.match(await button.getAttribute("aria-label"), /已插旗/);
    assert.match(
      await button.evaluate(
        (el) => getComputedStyle(el, "::after").backgroundImage,
      ),
      /data:image\/png/,
    );
  };
  await assertFlag(1);
  await p.keyboard.press("f");
  await p.click("#game-help summary");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("#game-help[open]").count(), 0);
  await cells.nth(40).click({ button: "right" });
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("f");
  await assertFlag(49);
  await p.click("#restart");
  // A four-cell start uses CSS. Large waves have their own canvas tests.
  await p.evaluate(() => {
    let seed = 42;
    const random = Math.random;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    document.activeElement.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    Math.random = random;
  });
  const delays = await cells.evaluateAll((els) =>
    els
      .slice(0, 2)
      .map((el) => parseFloat(el.style.getPropertyValue("--wave"))),
  );
  assert.equal(delays[0], 0);
  assert.ok(delays[1] > 0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await cells
      .first()
      .evaluate((el) => getComputedStyle(el, "::after").animationName),
    "none",
  );
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.click("#restart");
  await cells.first().click({ button: "right" });
  assert.equal(await p.innerText("#remaining"), "009");
  await cells.first().press("f");
  await cells.first().press("ArrowRight");
  await p.keyboard.press("Enter");
  await p.waitForSelector(".open");
  await p.click("#restart");
  assert.equal(await p.locator(".open").count(), 0);
  for (const [i, count] of [81, 256, 480, 640, 864].entries()) {
    await p.locator(".levels button").nth(i).click();
    assert.equal(await cells.count(), count);
    await p.waitForTimeout(120);
    const box = await p.locator("#board").boundingBox();
    assert.ok(box.y + box.height <= 680);
  }
  await p.setViewportSize({ width: 660, height: 510 });
  await p.click("#restart");
  await p.waitForTimeout(250);
  const status = await p.locator(".statusline").boundingBox();
  assert.ok(status.y + status.height <= 510);
  await cells.last().press("f");
  assert.equal(await p.innerText("#remaining"), "219");
  await p.setViewportSize({ width: 1100, height: 940 });
  await p.waitForTimeout(250);
  const large = await p.locator("#board").boundingBox();
  assert.ok(large.width > 800 && large.height > 550);
  await p.click("#custom-toggle");
  await p.focus("#custom-mines");
  await p.keyboard.press("ArrowUp");
  assert.equal(await p.inputValue("#custom-mines"), "51");
  await p.fill("#custom-mines", "256");
  assert.ok(await p.isDisabled("#custom-submit"));
  for (const [k, v] of Object.entries({ rows: 3, columns: 3, mines: 8 }))
    await p.fill("#custom-" + k, String(v));
  await p.click("#custom-submit");
  await cells.first().click();
  assert.equal(await p.getAttribute("#board", "data-state"), "won");
  await p.click("#restart");
  assert.equal(await cells.count(), 9);
  await p.click("#flag-mode");
  await cells.nth(2).click();
  assert.equal(await p.innerText("#remaining"), "007");
  await p.click("#flag-mode");
  await cells.nth(2).click({ modifiers: ["Control"] });
  assert.equal(await p.innerText("#remaining"), "008");

  await p.click("#custom-toggle");
  await p.fill("#custom-mines", "1");
  await p.click("#custom-submit");
  await p.evaluate(() => {
    Math.random = () => 0;
  });
  async function assertSilent() {
    assert.equal(await p.locator(".number-hint").count(), 0);
    assert.equal(await p.innerText("#status"), "游戏进行中");
  }
  const middle = cells.nth(4);
  await middle.click();
  await middle.hover();
  await p.mouse.down();
  assert.equal(await p.locator(".candidate").count(), 8);
  await p.mouse.up();
  await assertSilent();
  assert.equal(await p.locator(".open").count(), 1);
  await cells.first().click({ button: "right" });
  await middle.hover();
  await p.mouse.down();
  assert.equal(await p.locator(".candidate").count(), 7);
  await p.mouse.up();
  assert.equal(await p.getAttribute("#board", "data-state"), "won");
  await p.click("#restart");
  await middle.click();
  await p.keyboard.press("Enter");
  await assertSilent();
  await p.click("#restart");
  assert.equal(await p.locator(".number-hint,.candidate").count(), 0);

  // One mine at the top left, all eight neighbors covered at first.
  for (const modifier of ["Control", "Shift"]) {
    await middle.click();
    await p.keyboard.down(modifier);
    await middle.hover();
    await p.mouse.down();
    assert.equal(await p.locator(".candidate").count(), 8);
    await p.mouse.up();
    await assertSilent();
    assert.equal(await p.locator(".open").count(), 1);
    await cells.first().click();
    assert.equal(await p.locator(".flag").count(), 1);
    await middle.hover();
    await p.mouse.down();
    assert.equal(await p.locator(".candidate").count(), 7);
    assert.equal(await p.locator(".open").count(), 1);
    await p.mouse.move(5, 5);
    await p.mouse.up();
    assert.equal(await p.locator(".candidate").count(), 0);
    assert.equal(await p.locator(".open").count(), 1);
    await middle.click();
    assert.equal(await p.getAttribute("#board", "data-state"), "won");
    await p.keyboard.up(modifier);
    await p.click("#restart");
    await middle.click();
    await cells.first().click({ button: "right" });
    await middle.press(modifier + "+Enter");
    assert.equal(await p.getAttribute("#board", "data-state"), "won");
    await p.click("#restart");
  }

  // Some macOS input paths report Control-click as secondary button.
  await middle.click();
  await cells.first().click({ button: "right" });
  await middle.click({ button: "right" });
  assert.equal(await p.locator(".open").count(), 1);
  await middle.hover();
  await p.keyboard.down("Control");
  await p.mouse.down({ button: "right" });
  assert.equal(await p.locator(".candidate").count(), 7);
  await p.mouse.up({ button: "right" });
  await p.keyboard.up("Control");
  assert.equal(await p.getAttribute("#board", "data-state"), "won");
  await p.click("#restart");
  await middle.click();
  await cells.first().click({ button: "right" });
  await p.click("#flag-mode");
  await middle.click();
  assert.equal(await p.getAttribute("#board", "data-state"), "won");
  await p.click("#custom-toggle");
  await p.fill("#custom-mines", "6");
  await p.click("#custom-submit");
  await cells.first().click();
  for (const i of [1, 3, 4]) await cells.nth(i).click({ button: "right" });
  await cells.first().click();
  await assertSilent();
  await p.click("#custom-toggle");
  for (const [k, v] of Object.entries({ rows: 40, columns: 40, mines: 1598 }))
    await p.fill("#custom-" + k, String(v));
  await p.click("#custom-submit");
  await p.setViewportSize({ width: 660, height: 510 });
  await p.waitForTimeout(200);
  await cells.first().click();
  await cells.first().click();
  await assertSilent();

  // Restoring a custom game must reconnect the session, board and dialog.
  await p.click('[aria-label="放大"]');
  const zoomed = await size();
  await p.click("#flag-mode");
  await cells.nth(41).click();
  await p.click("#custom-toggle");
  for (const [key, value] of Object.entries({ rows: 9, columns: 9, mines: 10 }))
    await p.fill("#custom-" + key, String(value));
  await p.click("#custom-submit");
  assert.equal(await cells.count(), 81);
  await p.click("#restore");
  assert.equal(await cells.count(), 1600);
  assert.equal(await mode(), "true");
  assert.equal(await size(), zoomed);
  assert.equal(await p.locator(".cell.flag:focus").getAttribute("value"), "41");
  await p.click("#custom-toggle");
  assert.equal(await p.inputValue("#custom-rows"), "40");
  assert.equal(await p.inputValue("#custom-columns"), "40");
  assert.equal(await p.inputValue("#custom-mines"), "1598");
});
