<script setup lang="ts">
import { formatTime } from "../pixel";
import Icon from "./Icon.vue";
import PixelNumber from "./PixelNumber.vue";

defineProps<{
  remaining: number;
  elapsed: number;
  exhausted: boolean;
  ended: boolean;
}>();
defineEmits<{ restart: [] }>();
</script>

<template>
  <section class="meters" aria-label="游戏统计">
    <div
      class="meter"
      :class="{ exhausted }"
      :title="exhausted ? '插旗数已达上限' : '剩余雷数'"
    >
      <Icon name="mine" />
      <span class="sr-only">剩余雷数</span>
      <PixelNumber
        id="remaining"
        :value="String(remaining).padStart(3, '0')"
        :scale="remaining > 999 ? 3 : 3.5"
      />
    </div>
    <button
      id="restart"
      class="pixel-button gold"
      :title="(ended ? '再来一局' : '重新开始') + ' (F2)'"
      :aria-label="ended ? '再来一局' : '重新开始'"
      @click="$emit('restart')"
    >
      <Icon name="restart" />
    </button>
    <div class="meter" :title="'用时 ' + elapsed + ' 秒'">
      <Icon name="watch" />
      <span class="sr-only">用时</span>
      <PixelNumber
        id="elapsed"
        :value="formatTime(elapsed)"
        :scale="Math.min(3.5, 19 / formatTime(elapsed).length)"
      />
    </div>
  </section>
</template>
