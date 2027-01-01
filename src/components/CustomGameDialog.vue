<script setup lang="ts">
import { ref } from "vue";
import { valid, type Config } from "../game/engine";

const emit = defineEmits<{ start: [config: Config] }>();
const dialog = ref<HTMLDialogElement>();
const draft = ref<Config>({ rows: 16, cols: 16, mines: 50 });

function submit() {
  if (!valid(draft.value)) return;
  emit("start", draft.value);
  dialog.value?.close();
}

function restoreDraft(config: Config) {
  draft.value = { ...config };
}

defineExpose({ dialog, restoreDraft });
</script>

<template>
  <dialog
    ref="dialog"
    class="custom-dialog"
    id="custom-dialog"
    aria-labelledby="custom-title"
    @click.self="dialog?.close()"
  >
    <form
      class="cabinet panel custom-form"
      id="custom-form"
      @submit.prevent="submit"
    >
      <h2 id="custom-title" tabindex="-1" autofocus>自定义棋盘</h2>
      <label
        >行数<input
          id="custom-rows"
          v-model.number="draft.rows"
          type="number"
          inputmode="numeric"
          min="3"
          max="40"
          step="1"
          required
      /></label>
      <label
        >列数<input
          id="custom-columns"
          v-model.number="draft.cols"
          type="number"
          inputmode="numeric"
          min="3"
          max="40"
          step="1"
          required
      /></label>
      <label
        >地雷数<input
          id="custom-mines"
          v-model.number="draft.mines"
          type="number"
          inputmode="numeric"
          min="1"
          step="1"
          required
      /></label>
      <p
        class="custom-message"
        id="custom-message"
        role="status"
        :data-invalid="valid(draft) ? undefined : ''"
      >
        {{
          valid(draft)
            ? "共 " +
              draft.rows * draft.cols +
              " 格，需翻开 " +
              (draft.rows * draft.cols - draft.mines) +
              " 个安全格。"
            : "行列须为 3–40 的整数，雷数至少为 1 且少于格数。"
        }}
      </p>
      <div class="custom-actions">
        <button
          class="pixel-button"
          type="button"
          id="custom-cancel"
          @click="dialog?.close()"
        >
          取消
        </button>
        <button
          class="pixel-button gold"
          type="submit"
          id="custom-submit"
          :disabled="!valid(draft)"
        >
          开始游戏
        </button>
      </div>
    </form>
  </dialog>
</template>
