<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import { presets, type Config } from "./game/engine";
import { useGameSession } from "./game/useGameSession";
import { useBoard } from "./board/useBoard";
import { useBoardInput } from "./board/useBoardInput";
import CustomGameDialog from "./components/CustomGameDialog.vue";
import GameHeader from "./components/GameHeader.vue";
import GameStatus from "./components/GameStatus.vue";
import IconSprite from "./components/IconSprite.vue";
import WinConfetti from "./components/WinConfetti.vue";

const header = useTemplateRef<InstanceType<typeof GameHeader>>("header");
const custom = useTemplateRef<InstanceType<typeof CustomGameDialog>>("custom");
const help = computed(() => header.value?.help);
const dialog = computed(() => custom.value?.dialog);

const session = useGameSession();
const { game, level, config, pinnedFlag, exhausted, elapsed, canRestore } =
  session;
const controller = useBoard(game);
const {
  board,
  well,
  boardStyle,
  keyboard,
  tile,
  fitted,
  autoFit,
  magnify,
  focus,
  focusCell,
} = controller;
const {
  marking,
  selectCell,
  down,
  up,
  cancel,
  leave,
  context,
  click,
  resetInput,
} = useBoardInput(session, controller, { help, dialog, restart, restore });

function reset(index: number, settings: Config = presets[index]) {
  const fit =
    level.value !== index ||
    settings.rows !== config.value.rows ||
    settings.cols !== config.value.cols;
  resetInput();
  if (help.value) help.value.open = false;
  session.reset(index, settings, controller.position());
  controller.resetPosition(fit);
}

function restart() {
  reset(level.value, config.value);
}

function restore() {
  const saved = session.restore();
  if (!saved) return;
  resetInput();
  if (help.value) help.value.open = false;
  if (level.value === presets.length) custom.value?.restoreDraft(config.value);
  controller.restorePosition(saved);
}

function selectLevel(index: number) {
  if (level.value === index) focusCell(focus.value);
  else reset(index);
}

function toggleFlagMode() {
  pinnedFlag.value = !pinnedFlag.value;
  focusCell(focus.value);
}
</script>

<template>
  <IconSprite />
  <main
    class="window"
    @pointermove="keyboard = false"
    @pointerdown="keyboard = false"
    @click="
      help && !help.contains($event.target as Node) && (help.open = false)
    "
  >
    <GameHeader
      ref="header"
      :game="game"
      :level="level"
      :elapsed="elapsed"
      :marking="marking"
      :exhausted="exhausted"
      @toggle-flag="toggleFlagMode"
      @restart="restart"
      @select-level="selectLevel"
      @customize="dialog?.showModal()"
    />
    <div class="play">
      <div class="well" ref="well">
        <div
          ref="board"
          id="board"
          @focusin="selectCell"
          @pointerdown="down"
          @pointerup="up"
          @pointercancel="cancel"
          @pointerout="leave"
          @contextmenu.prevent="context"
          @click="click"
          role="group"
          aria-label="扫雷棋盘"
          :aria-describedby="canRestore ? undefined : 'status'"
          :data-state="game.state"
          :class="{ keyboard, marking }"
          :data-ended="game.ended ? '' : undefined"
          :style="boardStyle"
        ></div>
      </div>

      <GameStatus
        :game="game"
        :elapsed="elapsed"
        :can-restore="canRestore"
        :tile="tile"
        :fitted="fitted"
        :auto-fit="autoFit"
        @restore="restore"
        @magnify="magnify"
      />
      <WinConfetti v-if="game.state === 'won'" />
    </div>
  </main>
  <CustomGameDialog ref="custom" @start="reset(presets.length, $event)" />
</template>
