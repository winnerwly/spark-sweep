import type { Config } from "../../game/engine";

// Bake the pixel fire, embers and drifting smoke once for the whole minefield.
let cachedFrames: HTMLCanvasElement | undefined;
function blastFrames() {
  if (cachedFrames) return cachedFrames;
  const sheet = document.createElement("canvas");
  sheet.height = 48;
  sheet.width = 24 * sheet.height;
  const brush = sheet.getContext("2d")!;
  function puff(x: number, y: number, radius: number, color: string) {
    brush.fillStyle = color;
    const r = Math.round(radius);
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.round(Math.sqrt(r * r - dy * dy));
      brush.fillRect(Math.round(x) - dx, Math.round(y) + dy, 2 * dx + 1, 1);
    }
  }
  for (let i = 0; i < 24; i++) {
    brush.setTransform(1, 0, 0, 1, i * 48 + 24, 24);
    const t = i / 23;
    if (t > 0.22) {
      brush.globalAlpha = 0.8 * (1 - t);
      for (let j = 0; j < 5; j++) {
        const x = Math.sin(j * 2.4) * 9 * t;
        const y = -(9 + (j % 3) * 4) * t;
        puff(x, y, 4, "#412d44");
        puff(x - 1, y - 1, 3, "#8c7180");
      }
    }
    if (t < 0.73) {
      const size = Math.min(1, 0.3 + t * 5) * Math.min(1, (0.73 - t) * 2.6);
      const fire = ["#9a2c25", "#f44019", "#ff8c17", "#ffe343", "#fffbc7"];
      brush.globalAlpha = Math.min(1, (0.73 - t) * 6);
      for (let layer = 0; layer < fire.length; layer++) {
        const radius = (8 - layer * 1.25) * size;
        for (let j = 0; j < 7; j++) {
          const angle = (j * Math.PI * 2) / 7;
          const reach = radius * (j % 2 ? 0.79 : 1.02);
          puff(
            Math.cos(angle) * reach,
            Math.sin(angle) * reach - t * 5,
            radius * 0.67,
            fire[layer],
          );
        }
        puff(0, -t * 5, radius, fire[layer]);
      }
    }
    brush.globalAlpha = Math.min(1, (1 - t) * 3);
    for (let j = 0; j < 12; j++) {
      const angle = j * 2.4;
      const distance = (16 + (j % 6)) * (1 - (1 - t) ** 4);
      const x = Math.round(Math.cos(angle) * distance);
      const y = Math.round(Math.sin(angle) * distance - 7 * t + 9 * t * t);
      brush.fillStyle = j % 3 ? "#ff7525" : "#4d3141";
      brush.fillRect(x - 1, y - 1, 3, 3);
      brush.fillStyle = j % 3 ? "#fff397" : "#b66f55";
      brush.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  cachedFrames = sheet;
  return sheet;
}

export function explode(
  root: HTMLElement,
  { cols, rows }: Config,
  hit: number,
  mines: number[],
  tile: number,
  ignite: (index: number) => void,
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) {
    mines.forEach(ignite);
    return;
  }
  // The canvas follows the grid when zoom or window size changes. A bounded
  // low-resolution buffer preserves chunky pixels, including on Retina screens.
  const size = Math.min(
    Math.max(8, Math.round(tile / 2)),
    Math.floor(1152 / Math.max(cols, rows)),
  );
  const layer = document.createElement("canvas");
  layer.className = "blasts";
  layer.setAttribute("aria-hidden", "true");
  layer.width = cols * size;
  layer.height = rows * size;
  const ctx = layer.getContext("2d");
  if (!ctx) {
    mines.forEach(ignite);
    return;
  }
  ctx.imageSmoothingEnabled = false;
  const frames = blastFrames();
  const hitCol = hit % cols;
  const hitRow = Math.floor(hit / cols);
  const dense = mines.length + 1 > rows * cols * 0.35;
  const bursts = [hit, ...mines].map((index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const impact = index === hit;
    const span = Math.round(size * (impact ? 5.6 : dense ? 1.95 : 2.95));
    return {
      index,
      distance: Math.hypot(col - hitCol, row - hitRow),
      delay: 0,
      duration: impact ? 825 : 615,
      x: Math.round((col + 0.5) * size - span / 2),
      y: Math.round((row + 0.5) * size - span / 2),
      span,
    };
  });
  bursts.sort((a, b) => a.distance - b.distance);
  const range = bursts[bursts.length - 1].distance;
  const sweep = Math.min(1300, 330 + range * 65);
  for (const burst of bursts) {
    if (burst.distance) burst.delay = 145 + (burst.distance / range) * sweep;
  }

  root.append(layer);
  let id = 0;
  let previousTime: number | undefined;
  let elapsed = 0;
  let first = 0;
  let next = 1; // The view has already revealed the mine under the pointer.
  const stop = () => {
    cancelAnimationFrame(id);
    layer.remove();
    layer.width = layer.height = 0;
  };
  const draw = (now: number) => {
    if (!layer.isConnected || reduced.matches) {
      if (layer.isConnected) {
        for (; next < bursts.length; next++) ignite(bursts[next].index);
      }
      stop();
      return;
    }
    // Never consume the first visible impact during layout or a tab switch.
    if (previousTime !== undefined) elapsed += Math.min(64, now - previousTime);
    previousTime = now;
    ctx.clearRect(0, 0, layer.width, layer.height);
    const wave = Math.max(0, (elapsed - 145) / sweep);
    if (wave < 1) {
      ctx.beginPath();
      ctx.arc(
        (hitCol + 0.5) * size,
        (hitRow + 0.5) * size,
        size * (0.45 + range * wave),
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = "#ff6725";
      ctx.globalAlpha = 0.32 * (1 - wave);
      ctx.lineWidth = size * 0.5;
      ctx.stroke();
      ctx.globalAlpha = 0.88 * (1 - wave);
      ctx.lineWidth = Math.max(1, size * 0.1);
      ctx.strokeStyle = "#fff19b";
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Mines on the same wavefront ignite together, so even dense fields
    // finish in about two seconds.
    while (next < bursts.length && elapsed >= bursts[next].delay) {
      ignite(bursts[next++].index);
    }
    while (
      first < next &&
      elapsed >= bursts[first].delay + bursts[first].duration
    )
      first++;
    for (let i = first; i < next; i++) {
      const { delay, duration, x, y, span } = bursts[i];
      const frame = Math.floor(((elapsed - delay) / duration) * 24);
      if (frame < 24)
        ctx.drawImage(frames, frame * 48, 0, 48, 48, x, y, span, span);
    }
    if (first === bursts.length) stop();
    else id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw);
  return stop;
}
