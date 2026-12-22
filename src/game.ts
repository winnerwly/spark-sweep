export const presets = [
  { name: "初级", icon: "easy", rows: 9, cols: 9, mines: 10 },
  { name: "中级", icon: "medium", rows: 16, cols: 16, mines: 50 },
  { name: "高级", icon: "hard", rows: 16, cols: 30, mines: 100 },
  { name: "专家", icon: "expert", rows: 20, cols: 32, mines: 150 },
  { name: "大师", icon: "master", rows: 24, cols: 36, mines: 220 },
];
export type Config = Pick<(typeof presets)[number], "rows" | "cols" | "mines">;
export function valid({ rows, cols, mines }: Config) {
  return (
    [rows, cols].every((n) => Number.isInteger(n) && n >= 3 && n <= 40) &&
    Number.isInteger(mines) &&
    mines >= 1 &&
    mines < rows * cols
  );
}

// Seeding and flood fill reuse a scratch array. Public callers get a fresh list.
function collectNeighbors(i: number, { cols, rows }: Config, result: number[]) {
  result.length = 0;
  const x = i % cols,
    y = Math.floor(i / cols);
  for (let r = Math.max(0, y - 1); r <= Math.min(rows - 1, y + 1); r++)
    for (let c = Math.max(0, x - 1); c <= Math.min(cols - 1, x + 1); c++)
      if (r * cols + c !== i) result.push(r * cols + c);
  return result;
}

export class Game {
  config: Config;
  state: "ready" | "playing" | "won" | "lost" = "ready";
  hit = -1;
  flags = 0;
  opened = 0;
  cells;
  constructor(config: Config) {
    if (!valid(config)) throw RangeError("棋盘参数无效");
    this.config = { ...config };
    this.cells = Array.from({ length: config.rows * config.cols }, () => ({
      mine: false,
      open: false,
      openedFrom: -1,
      flag: false,
      count: 0,
    }));
  }
  get ended() {
    return this.state === "won" || this.state === "lost";
  }
  neighbors(i: number) {
    return collectNeighbors(i, this.config, []);
  }
  private seed(first: number) {
    const { config, cells } = this;
    const { mines } = config;
    const adjacent = this.neighbors(first);
    const safe = new Set([first, ...adjacent]);
    // Dense boards can only guarantee safety for the first cell.
    if (cells.length - safe.size < mines) {
      safe.clear();
      safe.add(first);
    }
    const pool: number[] = [];
    for (let i = 0; i < cells.length; i++) if (!safe.has(i)) pool.push(i);
    for (let k = 0; k < mines; k++) {
      const j = Math.floor(Math.random() * pool.length),
        index = pool[j];
      pool[j] = pool[pool.length - 1];
      pool.pop();
      cells[index].mine = true;
      for (const n of collectNeighbors(index, config, adjacent))
        cells[n].count++;
    }
    this.state = "playing";
  }
  flag(i: number) {
    const cell = this.cells[i];
    if (
      this.ended ||
      cell.open ||
      (!cell.flag && this.flags >= this.config.mines)
    )
      return;
    cell.flag = !cell.flag;
    this.flags += cell.flag ? 1 : -1;
  }
  // Include safe cells opened before a chord hits a mine. The view only needs
  // to update these cells, plus terminal markers when the game ends.
  reveal(i: number): number[] {
    const changed: number[] = [];
    const { config, cells } = this;
    const cell = cells[i];
    if (this.ended || cell.flag) return changed;
    if (this.state === "ready") this.seed(i);
    const targets = cell.open ? this.neighbors(i) : [i];
    if (cell.open) {
      let remaining = cell.count;
      for (const j of targets) if (cells[j].flag) remaining--;
      if (remaining !== 0) return changed;
    }

    // Mark on discovery so each cell is queued once. The newly opened cells
    // double as the queue and the list of updates consumed by the view.
    const open = (j: number) => {
      cells[j].open = true;
      cells[j].openedFrom = i;
      changed.push(j);
    };
    const adjacent: number[] = [];
    // Preserve the original chord order. Only a direct target can be a mine,
    // so finish each zero's safe region before visiting the next target.
    while (targets.length) {
      const j = targets.pop()!,
        next = cells[j];
      if (next.open || next.flag) continue;
      if (next.mine) {
        this.hit = j;
        break;
      }
      const start = changed.length;
      open(j);
      for (let k = start; k < changed.length; k++) {
        const index = changed[k];
        if (cells[index].count) continue;
        for (const n of collectNeighbors(index, config, adjacent)) {
          if (!cells[n].open && !cells[n].flag) open(n);
        }
      }
    }
    if (changed.length) this.opened += changed.length;
    if (this.hit >= 0) this.state = "lost";
    else if (this.opened === cells.length - config.mines) {
      this.state = "won";
      for (const c of cells) if (c.mine) c.flag = true;
      this.flags = config.mines;
    }
    return changed;
  }
}
