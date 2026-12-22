<script setup lang="ts">
import { computed } from "vue";
import type { Game } from "../game/engine";
import Icon from "./Icon.vue";

const props = defineProps<{
  game: Game;
  elapsed: number;
  canRestore: boolean;
  tile: number;
  fitted: number;
  autoFit: boolean;
}>();
const emit = defineEmits<{ restore: []; magnify: [step: number] }>();

const safeTotal = computed(
  () => props.game.cells.length - props.game.config.mines,
);
const status = computed(
  () =>
    ({
      ready: "未开始",
      playing: "游戏进行中",
      won: "扫雷成功，用时 " + props.elapsed + " 秒",
      lost: "踩到地雷",
    })[props.game.state],
);
</script>

<template>
  <div class="statusline">
    <div class="progress" aria-label="已翻开的安全格">
      <div class="track">
        <i :style="{ transform: 'scaleX(' + game.opened / safeTotal + ')' }" />
      </div>
      <span>{{ game.opened }} / {{ safeTotal }}</span>
    </div>
    <button
      v-if="canRestore"
      class="undo"
      id="restore"
      @click="emit('restore')"
    >
      <Icon name="undo" />恢复上局
    </button>
    <template v-else>
      <p id="status" role="status" aria-live="polite" :data-state="game.state">
        {{ status }}
      </p>
    </template>
    <div class="zoom" role="group" aria-label="棋盘缩放">
      <button
        aria-label="缩小"
        :disabled="tile <= Math.min(fitted, 16)"
        @click="emit('magnify', -4)"
      >
        <Icon name="minus" />
      </button>
      <button
        aria-label="适应窗口"
        :aria-pressed="autoFit"
        @click="emit('magnify', 0)"
      >
        <Icon name="fit" />
      </button>
      <button
        aria-label="放大"
        :disabled="tile >= 64"
        @click="emit('magnify', 4)"
      >
        <Icon name="plus" />
      </button>
    </div>
  </div>
</template>
