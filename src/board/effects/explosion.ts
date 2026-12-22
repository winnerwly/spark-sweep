import type { Config } from "../../game/engine";

// Bake light and fragments once. A chain reaction reuses the same transparent
// sprite instead of creating a blur, shadow or animation layer per mine.
let fire: HTMLCanvasElement | undefined;
function fireSprite() {
  if (fire) return fire;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 96;
  const ctx = sprite.getContext("2d")!;
  const light = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  light.addColorStop(0, "#fffdea");
  light.addColorStop(0.14, "#fff2b4");
  light.addColorStop(0.28, "#ffbc45");
  light.addColorStop(0.45, "#ff651ae6");
  light.addColorStop(0.68, "#f43b0b66");
  light.addColorStop(1, "#e2270000");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 96, 96);
  ctx.translate(48, 48);
  for (let i = 0; i < 9; i++) {
    ctx.rotate(2.4);
    ctx.fillStyle = i % 2 ? "#ffae4f" : "#ffe2a0";
    ctx.beginPath();
    ctx.moveTo(9, -1.5);
    ctx.lineTo(28 + ((i * 7) % 15), 0);
    ctx.lineTo(9, 1.5);
    ctx.fill();
  }
  fire = sprite;
  return sprite;
}

export function explode(
  root: HTMLElement,
  config: Config,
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
  const { cols, rows } = config;
  // Cap the backing store even on Retina displays and zoomed 40x40 boards.
  const size = Math.min(
    Math.max(16, Math.ceil(devicePixelRatio * tile)),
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
  const sprite = fireSprite();
  const cx = ((hit % cols) + 0.5) * size,
    cy = (Math.floor(hit / cols) + 0.5) * size;
  // Light the closest mines first. A clockwise tie-break keeps equal-distance
  // mines from flashing simultaneously on opposite sides of the board.
  const bursts = mines
    .map((i) => {
      const x = ((i % cols) + 0.5) * size,
        y = (Math.floor(i / cols) + 0.5) * size;
      return {
        i,
        x,
        y,
        distance: (x - cx) ** 2 + (y - cy) ** 2,
        angle: Math.atan2(y - cy, x - cx),
        start: 0,
        radius:
          size * (mines.length > 400 ? 0.73 : 1.16) * (1 + (i % 5) * 0.075),
      };
    })
    .sort((a, b) => a.distance - b.distance || a.angle - b.angle);
  const gap = Math.max(16, Math.min(105, 1200 / Math.max(1, bursts.length)));
  const lifetime = Math.min(310, 155 + gap * 2);
  let next = 0,
    nextTime = 115;
  const sparks = Array.from({ length: 24 }, (_, i) => {
    const angle = i * 2.4,
      speed = size * (1.4 + ((i * 17) % 29) / 10);
    return {
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      life: 360 + ((i * 83) % 300),
    };
  });
  root.append(layer);
  let id = 0,
    elapsed = 0,
    last: number | undefined,
    first = 0;
  const stop = () => {
    cancelAnimationFrame(id);
    layer.remove();
    // Release the bitmap even if the player stays on the results screen.
    layer.width = layer.height = 0;
  };
  const draw = (now: number) => {
    if (!layer.isConnected || reduced.matches) {
      if (layer.isConnected) {
        for (; next < bursts.length; next++) ignite(bursts[next].i);
      }
      stop();
      return;
    }
    // Layout and painting the final board can delay the first few frames.
    // Never let that consume the visible ignition.
    if (last !== undefined) elapsed += Math.min(50, Math.max(0, now - last));
    last = now;
    ctx.clearRect(0, 0, layer.width, layer.height);
    // At most one new ignition per presented frame. Never catch up by
    // detonating several mines together after a long frame or tab switch.
    if (next < bursts.length && elapsed >= nextTime) {
      const b = bursts[next++];
      b.start = elapsed;
      ignite(b.i);
      nextTime = Math.max(nextTime + gap, elapsed);
    }
    while (first < next && elapsed >= bursts[first].start + lifetime) first++;
    for (let j = first; j < next; j++) {
      const b = bursts[j],
        t = (elapsed - b.start) / lifetime;
      const r = b.radius * (0.34 + 0.66 * Math.min(1, t * 3.6));
      ctx.globalAlpha = 0.94 * Math.min(1, (1 - t) * 1.35);
      ctx.drawImage(sprite, b.x - r, b.y - r, 2 * r, 2 * r);
      if (t < 0.55) {
        ctx.globalAlpha = 0.85 * (1 - t / 0.55);
        ctx.strokeStyle = "#ffe9ab";
        ctx.lineWidth = Math.max(1, size * 0.06);
        ctx.beginPath();
        ctx.arc(b.x, b.y, size * (0.22 + t * 1.17), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (elapsed < 500) {
      const t = elapsed / 500;
      const r = size * (1.05 + 1.65 * (1 - (1 - t) ** 4));
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.45);
      ctx.drawImage(sprite, cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = "#fff2be";
      ctx.globalAlpha = (1 - t) ** 2;
      ctx.lineWidth = Math.max(1, size * 0.105 * (1 - t));
      ctx.beginPath();
      ctx.arc(cx, cy, size * (0.55 + 3.5 * (1 - (1 - t) ** 2)), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (elapsed < 660) {
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, size * 0.068);
      ctx.strokeStyle = "#ffe4a1";
      for (const s of sparks) {
        const t = elapsed / s.life;
        if (t >= 1) continue;
        const d = 1 - (1 - t) ** 2,
          x = cx + d * s.dx,
          y = cy + d * s.dy + size * 1.8 * t * t;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(
          x - s.dx * 0.115 * (1 - t),
          y - (s.dy - size * 2 * t) * 0.115 * (1 - t),
        );
        ctx.stroke();
      }
    }
    if (first === bursts.length && elapsed >= 660) stop();
    else id = requestAnimationFrame(draw);
  };
  id = requestAnimationFrame(draw);
  return stop;
}
