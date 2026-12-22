import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const browser =
  process.env.BROWSER === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 980, height: 720 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto(process.env.URL || "http://localhost:1420");
  await page.click("#custom-toggle");
  for (const [key, value] of Object.entries({
    rows: 40,
    columns: 40,
    mines: 32,
  }))
    await page.fill("#custom-" + key, String(value));
  await page.click("#custom-submit");
  await page.waitForTimeout(250);
  const start = async (action) =>
    page.evaluate(async (action) => {
      let seed = 6789;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const board = document.querySelector("#board");
      const cells = board.querySelectorAll(".cell");
      cells[0].click();
      const layer = board.querySelector(".reveal-wave");
      if (action === "reduce")
        return {
          canvas: !!layer,
          opened: board.querySelectorAll(".open").length,
        };
      if (!layer || board.querySelectorAll("canvas").length !== 1)
        throw Error("Missing shared wave");
      if (action === "restart") {
        document.querySelector("#restart").click();
        return;
      }
      if (action === "interrupt") {
        const digit = board.querySelector(".cell.open:not(.n0)");
        digit.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            pointerType: "mouse",
            button: 0,
          }),
        );
        const pressed = digit.matches(".pressing");
        digit.dispatchEvent(
          new PointerEvent("pointerup", {
            bubbles: true,
            pointerType: "mouse",
            button: 0,
          }),
        );
        return pressed && digit.matches(".responding");
      }
      if (
        layer.width > 960 ||
        layer.height > 960 ||
        getComputedStyle(layer).pointerEvents !== "none"
      )
        throw Error("Oversized or blocking overlay");
      const ctx = layer.getContext("2d");
      const alpha = (i) =>
        ctx.getImageData(
          Math.floor((layer.width * ((i % 40) + 0.5)) / 40),
          Math.floor((layer.height * (Math.floor(i / 40) + 0.5)) / 40),
          1,
          1,
        ).data[3];
      const closed = [...cells].findIndex((c) => !c.matches(".open"));
      const far = [...cells].findLastIndex((c) => c.matches(".open"));
      const initial = [alpha(0), alpha(far), alpha(closed)];
      const tick = () => new Promise((r) => requestAnimationFrame(r));
      await tick();
      let outward = false;
      while (layer.isConnected) {
        if (alpha(0) < alpha(far)) outward = true;
        await tick();
      }
      return { initial, outward, disposed: !layer.width && !layer.height };
    }, action);
  assert.deepEqual(await start("play"), {
    initial: [255, 255, 0],
    outward: true,
    disposed: true,
  });
  await page.click("#restart");
  assert.equal(await start("interrupt"), true);
  await page.click("#restart");
  await start("restart");
  await page.waitForTimeout(400);
  assert.equal(
    await page
      .locator("#board :is(canvas,.open,.candidate,.responding)")
      .count(),
    0,
  );
  await page.keyboard.press("Meta+z");
  assert.equal(await page.locator(".open").count(), 1564);
  assert.equal(await page.locator("#board canvas").count(), 0);
  await page.click("#restart");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  assert.deepEqual(await start("reduce"), { canvas: false, opened: 1564 });
  console.log(
    "Wave order, covered cells, interruption, restart, undo and reduced motion passed",
  );
} finally {
  await browser.close();
}
