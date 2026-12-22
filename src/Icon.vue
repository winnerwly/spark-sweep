<script setup lang="ts">
defineProps<{ name: string }>();
</script>
<template>
  <svg
    class="icon"
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <use :href="'#icon-' + name"></use>
  </svg>
</template>
