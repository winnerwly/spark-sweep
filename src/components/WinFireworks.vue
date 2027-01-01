<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

const props = defineProps<{ viewingRecords: boolean }>();
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const active = ref(!motion.matches);
const canvas = useTemplateRef<HTMLCanvasElement>("canvas");
let effectFrame = 0;

onMounted(() => {
  const ctx = canvas.value?.getContext("2d");
  if (ctx) celebrate(ctx);
  else active.value = false;
});

onBeforeUnmount(() => cancelAnimationFrame(effectFrame));

function celebrate(ctx: CanvasRenderingContext2D) {
  const layer = ctx.canvas;
  const play = layer.parentElement?.querySelector(".play");
  const well = play?.querySelector(".well");
  const rise = 0.52;
  const lifetime = rise + 1.32;

  const gold = ["#ff7224", "#ffcb28", "#fffbbc"];
  const cherry = ["#e72755", "#ff648f", "#fff4d7"];
  const aqua = ["#1469e4", "#43e8fe", "#ddffff"];
  const violet = ["#8927dc", "#e995ff", "#fff2ff"];
  function shell(
    delay: number,
    right: boolean,
    altitude: number,
    size: number,
    palette: string[],
  ) {
    const sparks = Array.from({ length: 44 }, (_, i) => {
      const outer = i < 28;
      const angle =
        (i / (outer ? 28 : 16)) * Math.PI * 2 + delay + Math.random() * 0.075;
      const speed = (outer ? 0.87 : 0.46) + Math.random() * 0.16;
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.84 + Math.random() * 0.47,
        star: i % 5 === 0,
      };
    });
    return { delay, right, altitude, size, palette, sparks };
  }
  const shells = [
    shell(0, false, 0.29, 1, gold),
    shell(0.23, true, 0.33, 0.94, cherry),
    shell(0.84, false, 0.52, 0.78, violet),
    shell(1.04, true, 0.56, 0.76, aqua),
    shell(1.76, true, 0.28, 1.06, gold),
    shell(1.86, false, 0.32, 1.08, cherry),
  ];

  function pixel(
    x: number,
    y: number,
    color: string,
    size: number,
    alpha: number,
  ) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(x - size / 2),
      Math.round(y - size / 2),
      size,
      size,
    );
  }
  function glint(x: number, y: number, color: string, length: number) {
    const u = Math.round(x),
      v = Math.round(y);
    ctx.fillStyle = color;
    ctx.fillRect(u - length, v, length * 2 + 1, 1);
    ctx.fillRect(u, v - length, 1, length * 2 + 1);
  }
  function drawShell(
    burst: ReturnType<typeof shell>,
    age: number,
    left: number,
    top: number,
    gridTop: number,
  ) {
    const { right, altitude, size, palette, sparks } = burst;
    const [edge, color, light] = palette;
    const w = layer.width,
      h = layer.height;
    const margin = Math.max(left / 2, Math.min(58, w * 0.15));
    const x = right ? w - margin : margin;
    const radius = Math.min(58, margin * 0.88) * size;
    let y = h * altitude;
    if (left < margin + radius) {
      // On tall screens use the sky above the board. Wide grids need room for the counters.
      if (h > 515 && altitude < 0.4) y = top * 0.54;
      else y = Math.max(y, gridTop + radius * 1.1);
    }

    const t = age - rise;
    if (t < 0) {
      for (let i = 24; i >= 0; i--) {
        const p = Math.max(0, age / rise - i * 0.009);
        const px = x + (right ? 1 : -1) * radius * 0.38 * (1 - p);
        const py = y + (h - y) * (1 - p) * (1 - 0.65 * p);
        pixel(px, py, i < 4 ? light : color, i < 7 ? 2 : 1, 1 - i / 25);
        if (!i) {
          pixel(px, py, edge, 5, 0.92);
          pixel(px, py, light, 3, 1);
          glint(px, py, light, 5);
        }
      }
      return;
    }

    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, light);
    glow.addColorStop(0.4, color);
    glow.addColorStop(1, color + "00");
    ctx.globalAlpha = Math.max(0, 0.64 - t * 0.92);
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    if (t < 0.16) glint(x, y, light, Math.round(11 * (1 - t / 0.16)));

    for (const spark of sparks) {
      if (t >= spark.life) continue;
      const opacity = Math.min(1, (spark.life - t) * 3);
      for (let step = 11; step >= 0; step--) {
        // Air drag slows the outward motion while gravity bends the trails.
        const u = t - step * Math.min(0.034, t * 0.071);
        const distance = radius * (1 - Math.exp(-3.7 * u));
        const px = x + distance * spark.vx;
        const py = y + distance * spark.vy + radius * 0.53 * u * u;
        if (step) {
          pixel(
            px,
            py,
            step > 7 ? edge : color,
            step > 5 ? 1 : 2,
            opacity * (1 - step / 13),
          );
        } else {
          pixel(px, py, edge, 3, opacity * 0.9);
          pixel(px, py, light, 2, opacity);
          if (spark.star && Math.sin(t * 18 + spark.vx * 9) > 0)
            glint(px, py, light, 4);
        }
      }
    }
  }
  const started = performance.now();
  const duration = shells[shells.length - 1].delay + lifetime;
  function animate(now: number) {
    const elapsed = (now - started) / 1000;
    if (props.viewingRecords || motion.matches || elapsed >= duration) {
      active.value = false;
      return;
    }
    // The artwork uses one spark pixel for every two design pixels.
    const scale = 2 * Math.min(innerWidth / 550, innerHeight / 720);
    const width = Math.round(innerWidth / scale);
    const height = Math.round(innerHeight / scale);
    if (layer.width !== width || layer.height !== height) {
      layer.width = width;
      layer.height = height;
    }
    ctx.clearRect(0, 0, width, height);
    const bounds = play?.getBoundingClientRect();
    const left = (bounds?.left ?? 0) / scale;
    const top = (bounds?.top ?? 0) / scale;
    const gridTop = (well?.getBoundingClientRect().top ?? 0) / scale;
    for (const burst of shells) {
      const age = elapsed - burst.delay;
      if (age >= 0 && age < lifetime) drawShell(burst, age, left, top, gridTop);
    }
    effectFrame = requestAnimationFrame(animate);
  }

  effectFrame = requestAnimationFrame(animate);
}
</script>

<template>
  <canvas v-if="active" id="fireworks" ref="canvas" aria-hidden="true" />
</template>
