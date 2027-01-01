import { presets, valid, type Config } from "./engine.ts";

type Score = Config & {
  level: number;
  seconds: number;
  finishedAt: number;
};

const storageKey = "spark-sweep.personal-records.v1";
export const recordModes = [...presets.map((preset) => preset.name), "自定义"];
let records: Score[] = [];
let memoryOnly = false;

function validScore(score: Score) {
  return (
    score &&
    Number.isInteger(score.level) &&
    score.level >= 0 &&
    score.level < recordModes.length &&
    Number.isSafeInteger(score.seconds) &&
    score.seconds >= 0 &&
    Number.isSafeInteger(score.finishedAt) &&
    Number.isFinite(new Date(score.finishedAt).getTime()) &&
    valid(score)
  );
}

function compare(a: Score, b: Score) {
  return a.seconds - b.seconds || a.finishedAt - b.finishedAt;
}

export function readRecords() {
  if (!memoryOnly) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      records = Array.isArray(saved)
        ? saved.filter(validScore).sort(compare)
        : [];
    } catch (error) {
      if (error instanceof SyntaxError) records = [];
      else memoryOnly = true;
    }
  }
  return { records, memoryOnly };
}

export function topTen(scores: Score[], mode: number | "all") {
  const entries =
    mode === "all" ? scores : scores.filter((s) => s.level === mode);
  return entries.slice(0, 10);
}

export function saveWin(
  level: number,
  config: Config,
  seconds: number,
): number {
  const { rows, cols, mines } = config;
  const result = { level, rows, cols, mines, seconds, finishedAt: Date.now() };
  if (!validScore(result)) return 0;
  readRecords();
  // 每个模式只保留前十，总榜中的成绩一定也在这些记录里。
  const counts = recordModes.map(() => 0);
  records = [...records, result]
    .sort(compare)
    .filter((entry) => ++counts[entry.level] <= 10);
  if (!memoryOnly) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(records));
    } catch {
      memoryOnly = true;
    }
  }
  return topTen(records, level).indexOf(result) + 1;
}
