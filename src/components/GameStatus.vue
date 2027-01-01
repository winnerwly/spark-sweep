<script setup lang="ts">
import { computed } from "vue";
import type { Game } from "../game/engine";
import { recordModes } from "../game/records";
import Icon from "./Icon.vue";

const props = defineProps<{
  game: Game;
  elapsed: number;
  canRestore: boolean;
  tile: number;
  fitted: number;
  autoFit: boolean;
  marking: boolean;
  level: number;
  winRank: number;
}>();
const emit = defineEmits<{
  restore: [];
  magnify: [step: number];
  toggleFlag: [];
  records: [];
}>();

const safeTotal = computed(
  () => props.game.cells.length - props.game.config.mines,
);
const status = computed(
  () =>
    ({
      ready: "未开始",
      playing: "游戏进行中",
      won: "扫雷成功，用时 " + props.elapsed + " 秒",
      lost: "踩到地雷了",
    })[props.game.state],
);
</script>

<template>
  <div class="statusline">
    <button
      class="pixel-button"
      id="flag-mode"
      :aria-pressed="marking"
      :disabled="game.ended"
      title="插旗模式（按住 Ctrl 或 Shift 临时插旗）"
      @click="emit('toggleFlag')"
    >
      <Icon name="flag" />{{ marking ? "插旗中" : "插旗" }}
    </button>
    <div class="feedback">
      <p
        v-if="!canRestore"
        id="status"
        role="status"
        aria-live="polite"
        :class="{ 'sr-only': game.state !== 'lost' }"
      >
        {{ status }}
      </p>
      <button
        v-if="canRestore"
        class="pixel-button gold"
        id="restore"
        @click="emit('restore')"
      >
        恢复上局
      </button>
      <button
        v-else-if="game.state === 'won'"
        id="result"
        title="查看个人记录"
        @click="emit('records')"
      >
        扫雷成功！
        <small v-if="winRank"
          ><Icon name="trophy" />{{ recordModes[level] }}第
          {{ winRank }} 名</small
        >
      </button>
      <div v-else-if="!game.ended" class="progress" aria-label="已翻开的安全格">
        <span>已翻开</span><strong>{{ game.opened }} / {{ safeTotal }}</strong>
        <div class="track">
          <i :style="{ width: (game.opened / safeTotal) * 100 + '%' }" />
        </div>
      </div>
    </div>
    <div class="zoom" role="group" aria-label="棋盘缩放">
      <button
        class="pixel-button"
        aria-label="缩小"
        title="缩小"
        :disabled="tile <= Math.min(fitted, 16)"
        @click="emit('magnify', -4)"
      >
        <Icon name="minus" />
      </button>
      <button
        class="pixel-button"
        aria-label="适应窗口"
        title="适应窗口"
        :aria-pressed="autoFit"
        @click="emit('magnify', 0)"
      >
        <Icon name="fit" />
      </button>
      <button
        class="pixel-button"
        aria-label="放大"
        title="放大"
        :disabled="tile >= 64"
        @click="emit('magnify', 4)"
      >
        <Icon name="plus" />
      </button>
    </div>
  </div>
</template>
