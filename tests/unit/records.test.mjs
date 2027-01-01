import assert from "node:assert/strict";
import test from "node:test";
import { presets } from "../../src/game/engine.ts";
import { readRecords, saveWin, topTen } from "../../src/game/records.ts";

const key = "spark-sweep.personal-records.v1";
const custom = { rows: 3, cols: 3, mines: 8 };

function installStorage(t, storage) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
}

test("总榜和各模式独立保留前十，同秒成绩按通关先后排序", (t) => {
  const saved = new Map();
  let timestamp = 1000;
  t.mock.method(Date, "now", () => timestamp++);
  installStorage(t, {
    getItem: (name) => saved.get(name),
    setItem: (name, value) => saved.set(name, value),
  });
  for (let seconds = 10; seconds > 0; seconds--) {
    assert.equal(saveWin(0, presets[0], seconds), 1);
    assert.equal(saveWin(1, presets[1], 100 + seconds), 1);
  }
  assert.equal(saveWin(0, presets[0], 11), 0);
  assert.equal(saveWin(1, presets[1], 104), 5);
  assert.equal(saveWin(5, custom, 0), 1);
  assert.equal(JSON.parse(saved.get(key)).length, 21);
  const { records } = readRecords();
  assert.deepEqual(
    topTen(records, "all").map((s) => s.seconds),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
  assert.equal(topTen(records, 1).at(-1).seconds, 109);
  assert.deepEqual(topTen(records, 5), [
    { ...custom, level: 5, seconds: 0, finishedAt: timestamp - 1 },
  ]);
});

test("忽略损坏的记录，存储写入失败时保留已有和新增的成绩", (t) => {
  const score = { ...custom, level: 5, seconds: 1, finishedAt: 123 };
  const saved = [
    null,
    { ...score, mines: 9 },
    { ...score, seconds: -1 },
    score,
  ];
  installStorage(t, {
    getItem: () => JSON.stringify(saved),
    setItem() {
      throw new Error("quota");
    },
  });
  assert.deepEqual(readRecords(), { records: [score], memoryOnly: false });
  assert.equal(saveWin(5, custom, 1), 2);
  assert.equal(saveWin(5, custom, 0), 1);
  const { records, memoryOnly } = readRecords();
  assert.equal(memoryOnly, true);
  assert.equal(records.length, 3);
  assert.deepEqual(records[1], score);
});
