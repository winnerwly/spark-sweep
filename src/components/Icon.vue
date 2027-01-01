<script setup lang="ts">
import { computed } from "vue";
import { bitmap, icons, spriteColors } from "../pixel";

const props = defineProps<{ name: string }>();
const rows = computed(() => icons[props.name]);
const paths = computed(() => {
  const palette = { ...spriteColors };
  if (props.name === "mine") {
    palette.x = "var(--mine-line, #19283f)";
    palette.n = "var(--mine-fill, #344363)";
    palette.a = "var(--mine-shine, #576c91)";
  } else if (
    ["restart", "fit", "plus", "minus", "down", "close"].includes(props.name)
  ) {
    palette.x = "currentColor";
  }
  return bitmap(rows.value, palette);
});
</script>

<template>
  <svg
    class="icon"
    aria-hidden="true"
    focusable="false"
    shape-rendering="crispEdges"
    :viewBox="'0 0 ' + rows[0].length + ' ' + rows.length"
  >
    <path v-for="(d, color) in paths" :key="color" :d="d" :fill="color" />
  </svg>
</template>
