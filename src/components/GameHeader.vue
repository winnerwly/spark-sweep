<script setup lang="ts">
import { ref } from "vue";
import { presets, type Game } from "../game/engine";
import Icon from "./Icon.vue";

defineProps<{
  game: Game;
  level: number;
  elapsed: number;
  marking: boolean;
  exhausted: boolean;
}>();
const emit = defineEmits<{
  toggleFlag: [];
  restart: [];
  selectLevel: [index: number];
  customize: [];
}>();

const help = ref<HTMLDetailsElement>();
defineExpose({ help });
</script>

<template>
  <div class="top">
    <header class="titlebar">
      <div class="identity">
        <div class="app-icon"><Icon name="mine" /></div>
        <div>
          <h1>扫雷</h1>
          <p id="board-size">
            {{ game.config.rows }} × {{ game.config.cols }} 棋盘
          </p>
        </div>
      </div>
      <section :class="{ exhausted }" class="meters" aria-label="游戏统计">
        <div class="meter">
          <Icon name="mine" />
          <div>
            <span>剩余雷数</span
            ><strong id="remaining">{{
              String(game.config.mines - game.flags).padStart(3, "0")
            }}</strong>
          </div>
        </div>
        <div class="meter">
          <Icon name="timer" />
          <div>
            <span>用时 · 秒</span
            ><strong id="elapsed">{{
              String(elapsed).padStart(3, "0")
            }}</strong>
          </div>
        </div>
      </section>
      <div class="actions" role="group" aria-label="游戏操作">
        <button
          class="control"
          type="button"
          id="flag-mode"
          :aria-pressed="marking"
          :disabled="game.ended"
          @click="emit('toggleFlag')"
        >
          <Icon name="flag" />插旗模式
        </button>
        <button
          class="control restart"
          type="button"
          id="restart"
          @click="emit('restart')"
        >
          <Icon name="restart" />{{ game.ended ? "再来一局" : "重新开始" }}
        </button>
        <details class="help" id="game-help" ref="help">
          <summary aria-label="操作说明" title="操作说明">
            <Icon name="help" />
          </summary>
          <div class="help-panel">
            <h2>操作说明</h2>
            <p>左键单击或轻点格子即可翻开。</p>
            <p>
              按住
              <kbd>Ctrl</kbd> 或
              <kbd>Shift</kbd>
              临时切换到插旗模式，松开后恢复。右键或触屏长按也可插旗或取消插旗。
            </p>
            <p>
              按住数字预览邻格，移开可取消。周围旗数与数字相同时，松开即可快速清理。插旗模式下也适用。
            </p>
            <p>
              键盘用方向键移动，<kbd>Enter</kbd> 翻格，<kbd>F</kbd> 插旗，<kbd
                >Esc</kbd
              >
              关闭说明或退出插旗模式。
            </p>
            <p>
              <kbd>F2</kbd> 重新开始。新局首次操作前，按 <kbd>⌘ Z</kbd> 或
              <kbd>Ctrl Z</kbd> 恢复上局。
            </p>
          </div>
        </details>
      </div>
    </header>
    <div class="controls">
      <div class="levels" role="group" aria-label="难度">
        <button
          v-for="(p, i) in presets"
          :key="p.name"
          class="control"
          :aria-pressed="level === i"
          @click="emit('selectLevel', i)"
        >
          <Icon :name="p.icon" /><span>{{ p.name }}</span
          ><small>{{ p.rows }}×{{ p.cols }}</small>
        </button>
        <button
          class="control"
          type="button"
          id="custom-toggle"
          :aria-pressed="level === presets.length"
          @click="emit('customize')"
          aria-haspopup="dialog"
          aria-controls="custom-dialog"
        >
          <Icon name="custom" />自定义
        </button>
      </div>
    </div>
  </div>
</template>
