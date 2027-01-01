<script setup lang="ts">
import { useTemplateRef } from "vue";
import { presets, type Config } from "../game/engine";
import Icon from "./Icon.vue";
import PixelNumber from "./PixelNumber.vue";

defineProps<{
  config: Config;
  level: number;
  night: boolean;
  viewingRecords: boolean;
}>();
const emit = defineEmits<{
  selectLevel: [index: number];
  customize: [];
  theme: [];
  records: [];
}>();

const levels = useTemplateRef<HTMLDialogElement>("levels");
const help = useTemplateRef<HTMLDialogElement>("help");
const records = useTemplateRef<HTMLButtonElement>("records");

function choose(index: number) {
  levels.value?.close();
  if (index === presets.length) emit("customize");
  else emit("selectLevel", index);
}

defineExpose({ focusRecords: () => records.value?.focus() });
</script>

<template>
  <header class="titlebar">
    <button
      class="pixel-button"
      id="level-toggle"
      aria-haspopup="dialog"
      aria-controls="level-dialog"
      title="选择难度"
      @click="levels?.showModal()"
    >
      <Icon name="mountains" />
      {{ presets[level]?.name ?? "自定义" }}
      <span id="board-size">{{ config.rows }} × {{ config.cols }}</span>
      <Icon name="down" />
    </button>
    <h1><img src="../assets/logo.png" alt="星火扫雷" draggable="false" /></h1>
    <div class="actions">
      <button
        ref="records"
        class="pixel-button"
        id="records-toggle"
        :aria-pressed="viewingRecords"
        aria-label="个人记录"
        title="个人记录"
        @click="emit('records')"
      >
        <Icon name="trophy" /><span>个人记录</span>
      </button>
      <button
        class="pixel-button"
        id="theme-toggle"
        :title="night ? '切换到日间模式' : '切换到夜间模式'"
        :aria-label="night ? '切换到日间模式' : '切换到夜间模式'"
        @click="emit('theme')"
      >
        <Icon :name="night ? 'sun' : 'moon'" />
      </button>
      <button
        class="pixel-button"
        id="help-toggle"
        aria-label="操作说明"
        title="操作说明"
        aria-haspopup="dialog"
        aria-controls="game-help"
        @click="help?.showModal()"
      >
        <PixelNumber value="?" :scale="3" />
      </button>
    </div>

    <dialog
      ref="levels"
      id="level-dialog"
      aria-labelledby="level-title"
      @click.self="levels?.close()"
    >
      <div class="cabinet panel">
        <div class="panel-heading">
          <h2 id="level-title">选择难度</h2>
          <button
            class="pixel-button"
            aria-label="关闭"
            @click="levels?.close()"
          >
            <Icon name="close" />
          </button>
        </div>
        <div class="levels" role="group" aria-label="难度">
          <button
            v-for="(p, i) in presets"
            :key="p.name"
            class="pixel-button"
            :aria-pressed="level === i"
            :autofocus="level === i"
            @click="choose(i)"
          >
            <span>{{ p.name }}</span><span>{{ p.rows }} × {{ p.cols }}</span
            ><span>{{ p.mines }} 雷</span>
          </button>
          <button
            class="pixel-button"
            id="custom-toggle"
            :aria-pressed="level === presets.length"
            :autofocus="level === presets.length"
            aria-haspopup="dialog"
            aria-controls="custom-dialog"
            @click="choose(presets.length)"
          >
            自定义
          </button>
        </div>
      </div>
    </dialog>

    <dialog
      ref="help"
      id="game-help"
      aria-labelledby="help-title"
      @click.self="help?.close()"
    >
      <div class="cabinet panel">
        <div class="panel-heading">
          <h2 id="help-title">操作说明</h2>
          <button class="pixel-button" aria-label="关闭" @click="help?.close()">
            <Icon name="close" />
          </button>
        </div>
        <p>翻开所有安全格即可通关。数字表示周围八格中的地雷数。</p>
        <dl>
          <dt>翻开</dt>
          <dd>左键单击格子，第一次翻开一定安全。</dd>
          <dt>插旗</dt>
          <dd>
            右键单击或长按可插旗或取消。按住 <kbd>Ctrl</kbd> 或
            <kbd>Shift</kbd> 临时插旗，点击「插旗」可连续标记。
          </dd>
          <dt>快开</dt>
          <dd>
            按住数字预览邻格，移开取消。周围旗数与数字相同时，松开就能翻开其余邻格。插错旗可能踩雷。
          </dd>
          <dt>键盘</dt>
          <dd>
            方向键移动，<kbd>Enter</kbd> 翻开，<kbd>F</kbd> 插旗，<kbd>Esc</kbd>
            关闭面板或退出插旗。
          </dd>
          <dt>重开</dt>
          <dd>
            <kbd>F2</kbd> 重新开始。新局首次操作前，按 <kbd>⌘ Z</kbd> 或
            <kbd>Ctrl Z</kbd> 恢复上局。
          </dd>
        </dl>
      </div>
    </dialog>
  </header>
</template>
