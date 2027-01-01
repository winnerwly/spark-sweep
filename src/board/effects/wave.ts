import type { Config } from "../../game/engine";
import { coverTile } from "../tiles";

// The buttons already contain their final, accessible state. Only the covers
// move. Keep the texture in one bounded layer, including on zoomed boards.
export function revealWave(
  root: HTMLElement,
  { rows, cols }: Config,
  changed: number[],
  origin: number,
  tile: number,
  chord: boolean,
  reduced: MediaQueryList,
) {
  const size = Math.min(
    Math.ceil(tile * devicePixelRatio),
    Math.floor(960 / Math.max(rows, cols)),
  );
  const layer = document.createElement("canvas");
  layer.className = "reveal-wave";
  layer.setAttribute("aria-hidden", "true");
  layer.width = cols * size;
  layer.height = rows * size;
  const ctx = layer.getContext("2d");
  if (!ctx) return;
  const night = !!root.closest(".window[data-night]");
  const texture = coverTile(tile, size / tile, night);
  ctx.imageSmoothingEnabled = false;
  const cx = origin % cols,
    cy = Math.floor(origin / cols);
  const bands: number[][] = [];
  // Quantize the leading edge to half a tile. Each band is painted only
  // during its own fade, not for the entire trip across the board.
  for (const index of changed) {
    const x = index % cols,
      y = Math.floor(index / cols);
    const band = Math.round(Math.hypot(x - cx, y - cy) * 2);
    (bands[band] ??= []).push(x * size, y * size);
  }
  const last = bands.length - 1;
  const spread = Math.min(195, last * 9);
  const fade = 125;
  ctx.fillStyle = ctx.createPattern(texture, "repeat")!;
  for (const band of bands) {
    if (!band) continue;
    for (let k = 0; k < band.length; k += 2)
      ctx.fillRect(band[k], band[k + 1], size, size);
  }
  root.append(layer);

  let id = 0,
    start: number | undefined;
  const stop = () => {
    cancelAnimationFrame(id);
    layer.remove();
    layer.width = layer.height = 0;
  };
  const draw = (now: number) => {
    start ??= now;
    const elapsed = now - start;
    if (elapsed >= spread + fade || reduced.matches || !layer.isConnected) {
      stop();
      return;
    }
    for (let n = 0; n <= last; n++) {
      const band = bands[n];
      if (!band || !band.length) continue;
      const t = (elapsed - (spread * n) / last) / fade;
      if (t <= 0) break;
      const inset = size * 0.16 * t;
      ctx.globalAlpha = Math.max(0, 1 - t) ** 2;
      for (let k = 0; k < band.length; k += 2) {
        const x = band[k],
          y = band[k + 1];
        ctx.clearRect(x, y, size, size);
        if (t < 1)
          ctx.drawImage(
            texture,
            x + inset,
            y + inset,
            size - 2 * inset,
            size - 2 * inset,
          );
      }
      if (t >= 1) {
        band.length = 0;
      } else {
        ctx.globalAlpha = 0.13 * Math.sin(Math.PI * t);
        ctx.fillStyle = chord ? "#81efbd" : "#ffcf62";
        for (let k = 0; k < band.length; k += 2)
          ctx.fillRect(band[k], band[k + 1], size, size);
      }
    }
    id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw);
  return stop;
}
