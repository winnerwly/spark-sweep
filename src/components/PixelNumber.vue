<script setup lang="ts">
import { computed } from "vue";
import { bitmap, digits } from "../pixel";

const props = defineProps<{ value: string; scale: number }>();
const glyphs = computed(() => {
  const chars = Array.from(props.value, (char) => digits[char]);
  const rows = Array.from({ length: 7 }, (_, y) =>
    chars.map((c) => c[y]).join("0"),
  );
  return {
    width: rows[0].length,
    d: bitmap(rows, { 1: "currentColor" }).currentColor,
  };
});
</script>

<template>
  <span class="pixel-number">
    <span class="sr-only">{{ value }}</span>
    <svg
      aria-hidden="true"
      focusable="false"
      shape-rendering="crispEdges"
      :viewBox="'0 0 ' + glyphs.width + ' 7'"
      :style="{
        width: glyphs.width * scale + 'rem',
        height: 7 * scale + 'rem',
      }"
    >
      <path :d="glyphs.d" fill="currentColor" />
    </svg>
  </span>
</template>
