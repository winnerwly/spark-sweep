import { digits, icons, spriteColors } from "../pixel";

const day = {
  groove: "#23666b",
  stone: ["#acffcd", "#86f1ba", "#66d9b2", "#39b598", "#2fa28d"],
  flag: ["#fff09b", "#ffd673", "#ffd673", "#ed9743", "#ed9743"],
  numbers: [
    "#2467cb",
    "#16835d",
    "#df4638",
    "#8146b3",
    "#ae4a22",
    "#087786",
    "#302f48",
    "#756350",
  ],
};
const evening = {
  groove: "#182952",
  stone: ["#84ade7", "#6e9be1", "#5278b9", "#3f63a2", "#324c87"],
  flag: ["#ffe48a", "#f3b54a", "#f3b54a", "#cc762f", "#cc762f"],
  numbers: [
    "#7bceff",
    "#64e5ac",
    "#ff8573",
    "#d3a3ff",
    "#ffc373",
    "#5af0ee",
    "#ffd8f2",
    "#ced4ff",
  ],
};

// One repeating texture covers every untouched cell and the reveal wave.
export function coverTile(
  size: number,
  scale = 1,
  night = false,
  flagged = false,
) {
  const palette = night ? evening : day;
  const [cap, left, face, right, base] = flagged ? palette.flag : palette.stone;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(size * scale);
  const ctx = canvas.getContext("2d")!;
  const unit = Math.max(1, Math.round(size / 15));
  const stone = size - (size >= 36 ? 2 : 1);
  ctx.scale(scale, scale);

  function box(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }
  function frame(width: number, height: number, color: string) {
    box(unit, 0, width - 2 * unit, height, color);
    box(0, unit, width, height - 2 * unit, color);
  }
  box(0, 0, size, size, palette.groove);
  frame(stone, stone, base);
  frame(stone, stone - 2 * unit, right);
  frame(stone - unit, stone - 2 * unit, cap);
  box(0, unit, unit, stone - 4 * unit, left);
  box(unit, unit, stone - 2 * unit, stone - 3 * unit, face);
  box(unit, unit, unit * 2, unit, cap);
  box(unit, unit, unit, unit * 2, cap);
  return canvas;
}

// At the smallest zoom on a 1× screen the regular glyphs lose entire strokes.
const tinyDigits = [
  ["010", "110", "010", "010", "111"],
  ["111", "001", "111", "100", "111"],
  ["111", "001", "111", "001", "111"],
  ["101", "101", "111", "001", "001"],
  ["111", "100", "111", "001", "111"],
  ["111", "100", "111", "101", "111"],
  ["111", "001", "010", "010", "010"],
  ["111", "101", "111", "101", "111"],
];
const tinyIcons = {
  flag: ["xrrrd", "xrrrd", "x....", "x....", "xx..."],
  mine: ["..x..", ".xxx.", "xxnxx", ".xxx.", "..x.."],
  close: ["x...x", ".x.x.", "..x..", ".x.x.", "x...x"],
};

// Snap sprite edges to physical pixels to avoid seams at fractional scales.
function bitmap(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  palette: Record<string, string>,
  cx: number,
  cy: number,
  unit: number,
) {
  const startX = cx - (rows[0].length * unit) / 2;
  const startY = cy - (rows.length * unit) / 2;
  rows.forEach((row, y) => {
    const top = Math.round(startY + y * unit);
    const bottom = Math.round(startY + (y + 1) * unit);
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (!color) continue;
      const left = Math.round(startX + x * unit);
      const right = Math.round(startX + (x + 1) * unit);
      ctx.fillStyle = color;
      ctx.fillRect(left, top, right - left, bottom - top);
    }
  });
}

export function tileImages(size: number, night = false) {
  const scale = Math.min(2, Math.ceil(window.devicePixelRatio));
  const palette = night ? evening : day;
  const canvas = coverTile(size, scale, night);
  const ctx = canvas.getContext("2d")!;
  const pixels = canvas.width;
  const center = pixels / 2;
  const url = (source = canvas) => 'url("' + source.toDataURL() + '")';
  const cover = url();
  const marked = url(coverTile(size, scale, night, true));

  function icon(
    name: keyof typeof tinyIcons,
    width: number,
    colors: Record<string, string>,
  ) {
    const rows = pixels < 14 ? tinyIcons[name] : icons[name];
    const flag = name === "flag";
    ctx.clearRect(0, 0, pixels, pixels);
    bitmap(
      ctx,
      rows,
      colors,
      center - (flag ? Math.min(scale * 1.3, pixels * 0.06) : 0),
      center - (flag ? Math.min(scale * 1.6, pixels * 0.08) : 0),
      (pixels * width) / rows[0].length,
    );
    return url();
  }

  ctx.resetTransform();
  const flag = icon("flag", 0.69, spriteColors);
  const mine = icon(
    "mine",
    0.7,
    night
      ? { ...spriteColors, x: "#bcd9ff", n: "#1e2b51", a: "#728fc9" }
      : spriteColors,
  );
  const cross = icon("close", 0.65, { x: palette.numbers[2] });

  canvas.width = pixels * 8;
  const unit = Math.max(1, pixels * 0.082);
  const mid = center - scale / 2;
  palette.numbers.forEach((color, i) => {
    const shift = i === 0 && pixels >= 9 ? unit / 2 : 0;
    bitmap(
      ctx,
      pixels < 9 ? tinyDigits[i] : digits[i + 1],
      { 1: color },
      i * pixels + mid - shift,
      mid,
      unit,
    );
  });
  return {
    "--cover": cover,
    "--flag-cover": marked,
    "--mine": mine,
    "--wrong": cross,
    "--auto-flag": flag,
    "--numbers": url(),
  };
}
