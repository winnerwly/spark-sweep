import test from "node:test";
import assert from "node:assert/strict";
import { Game, presets, valid } from "../../src/game/engine.ts";

for (const p of presets)
  test(p.name + " 首击、雷数和相邻计数", () => {
    for (const i of [0, p.cols - 1, p.cols + 2, p.rows * p.cols - 1]) {
      const g = new Game(p);
      g.reveal(i);
      assert.ok(g.cells[i].open);
      assert.equal(g.cells[i].count, 0);
      assert.equal(g.cells.filter((c) => c.mine).length, p.mines);
      for (const [j, c] of g.cells.entries()) {
        assert.equal(
          c.count,
          g.neighbors(j).filter((k) => g.cells[k].mine).length,
        );
        assert.ok(!c.mine || !c.open);
      }
    }
  });
test("3×3 八颗雷和终局锁定", () => {
  const g = new Game({ rows: 3, cols: 3, mines: 8 });
  g.flag(0);
  g.reveal(0);
  assert.equal(g.state, "ready");
  g.flag(0);
  g.reveal(0);
  g.flag(1);
  g.reveal(1);
  assert.equal(g.state, "won");
  assert.equal(g.flags, 8);
});
test("40×40 展开只提交一次计数，每格只报告一次", () => {
  const totals = [];
  const g = new Proxy(new Game({ rows: 40, cols: 40, mines: 1 }), {
    set(target, key, value) {
      if (key === "opened") totals.push(value);
      return Reflect.set(target, key, value);
    },
  });
  const changed = g.reveal(0);
  assert.ok(g.opened >= 1596);
  assert.deepEqual(totals, [changed.length]);
  assert.equal(new Set(changed).size, changed.length);
  assert.ok(
    changed.every((i) => g.cells[i].open && g.cells[i].openedFrom === 0),
  );
});
test("翻开地雷后禁止操作", () => {
  const g = new Game(presets[0]);
  g.reveal(40);
  const mine = g.cells.findIndex((c) => c.mine);
  g.reveal(mine);
  assert.equal(g.state, "lost");
  assert.equal(g.hit, mine);
  g.flag(mine);
  assert.equal(g.flags, 0);
});
test("数字快速翻开和错误插旗", () => {
  for (const correct of [true, false]) {
    const g = new Game({ rows: 3, cols: 3, mines: 1 });
    g.state = "playing";
    g.cells[0].mine = true;
    for (const j of g.neighbors(0)) g.cells[j].count = 1;
    g.reveal(4);
    g.reveal(4);
    assert.equal(g.opened, 1);
    g.flag(correct ? 0 : 2);
    g.reveal(4);
    assert.equal(g.state, correct ? "won" : "lost");
  }
});
test("拒绝非法棋盘", () => {
  for (const mines of [-1, 0, 1.1, 9, NaN])
    assert.ok(!valid({ rows: 3, cols: 3, mines }));
});

test("大师模式只报告新翻开的格子，重复操作没有增量", () => {
  const g = new Game(presets[4]);
  g.flag(863);
  const changed = g.reveal(0);
  assert.equal(changed.length, g.opened);
  assert.equal(new Set(changed).size, changed.length);
  assert.ok(
    changed.every((i) => g.cells[i].open && g.cells[i].openedFrom === 0),
  );
  assert.ok(!changed.includes(863));
  assert.deepEqual(g.reveal(863), []);
  assert.deepEqual(g.reveal(0), []);
});

test("快速清理踩雷时保留已翻开的安全格", () => {
  const g = new Game({ rows: 3, cols: 3, mines: 1 });
  g.state = "playing";
  g.cells[0].mine = true;
  for (const i of g.neighbors(0)) g.cells[i].count = 1;
  g.reveal(4);
  g.flag(2);
  const changes = g.reveal(4);
  assert.equal(g.state, "lost");
  assert.equal(g.hit, 0);
  assert.deepEqual(
    changes.toSorted((a, b) => a - b),
    [1, 3, 5, 6, 7, 8],
  );
  assert.equal(changes.length, g.opened - 1);
  assert.ok(changes.every((i) => i !== 4 && g.cells[i].open));
  assert.deepEqual(g.reveal(4), []);
});

test("快速清理在第一个未标记的雷处停止，不提前展开后面的空白区", () => {
  const g = new Game({ rows: 3, cols: 3, mines: 1 });
  g.state = "playing";
  g.cells[7].mine = true;
  for (const i of g.neighbors(7)) g.cells[i].count = 1;
  g.reveal(4);
  g.flag(0);
  assert.deepEqual(g.reveal(4), [8]);
  assert.equal(g.state, "lost");
  assert.equal(g.hit, 7);
  assert.equal(g.opened, 2);
  assert.equal(g.cells[8].openedFrom, 4);
  assert.ok(!g.cells[2].open);
});
