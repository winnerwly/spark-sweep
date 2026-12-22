// Rasterize a single face for the current tile size. The board uses a repeating
// image instead of clipping gradients and four borders for every empty button.
export function coverTile(size: number, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(size * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  function box(inset: number, fill: string | CanvasGradient) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    const r = Math.max(0, Math.min(5, size * 0.14) - inset);
    const side = size - 2 * inset;
    if (ctx.roundRect) ctx.roundRect(inset, inset, side, side, r);
    else ctx.rect(inset, inset, side, side);
    ctx.fill();
  }
  const edge = ctx.createLinearGradient(0, 0, 0, size);
  edge.addColorStop(0, "#48484c");
  edge.addColorStop(0.48, "#353539");
  edge.addColorStop(1, "#19191c");
  box(0, edge);
  const face = ctx.createLinearGradient(0, 0, size * 0.42, size);
  face.addColorStop(0, "#313135");
  face.addColorStop(1, "#222225");
  box(1, face);
  return canvas;
}

export function tileImages(size: number) {
  const scale = Math.min(2, Math.ceil(window.devicePixelRatio));
  const canvas = coverTile(size, scale);
  const ctx = canvas.getContext("2d")!;
  const url = () => 'url("' + canvas.toDataURL() + '")';
  const cover = url();

  function symbol(path: string, color: string) {
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    const icon = Math.min(20, size * 0.82);
    ctx.translate((size - icon) * 0.5, (size - icon) * 0.5);
    ctx.scale(icon / 24, icon / 24);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.9;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(path));
    ctx.restore();
    return url();
  }
  const mine =
    "M18 12a6 6 0 1 1-12 0a6 6 0 1 1 12 0M12 2v4m0 12v4M2 12h4m12 0h4M5 5l2.8 2.8m8.4 8.4L19 19m0-14-2.8 2.8M7.8 16.2 5 19M10 10h.01";
  return {
    "--cover": cover,
    "--mine": symbol(mine, "#ffc787"),
    "--hit": symbol(mine, "#fff8d4"),
    "--auto-flag": symbol(
      "M5 21V4m0 1c4-4 8 4 14 0v10c-6 4-10-4-14 0",
      "#facc15",
    ),
  };
}
