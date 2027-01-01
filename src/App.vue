<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from "vue";
import dayScene from "./assets/day.png";
import nightScene from "./assets/night.png";
import { presets, type Config } from "./game/engine";
import { useGameSession } from "./game/useGameSession";
import { useBoard } from "./board/useBoard";
import { useBoardInput } from "./board/useBoardInput";
import CustomGameDialog from "./components/CustomGameDialog.vue";
import GameHeader from "./components/GameHeader.vue";
import GameLaunch from "./components/GameLaunch.vue";
import GameStatus from "./components/GameStatus.vue";
import GameMeters from "./components/GameMeters.vue";
import RecordsPanel from "./components/RecordsPanel.vue";
import WinFireworks from "./components/WinFireworks.vue";

const header = useTemplateRef<InstanceType<typeof GameHeader>>("header");
const custom = useTemplateRef<InstanceType<typeof CustomGameDialog>>("custom");
const recordsMode = ref<number | "all" | null>(null);
const viewingRecords = computed(() => recordsMode.value !== null);
const launching = ref(!matchMedia("(prefers-reduced-motion: reduce)").matches);
const themeKey = "spark-sweep.theme";
const night = ref(false);
try {
  night.value = localStorage.getItem(themeKey) === "night";
} catch {
  // Storage is optional in private or restricted webviews.
}

function toggleTheme() {
  night.value = !night.value;
  try {
    localStorage.setItem(themeKey, night.value ? "night" : "day");
  } catch {
    // Keep using the selected theme for this session.
  }
}

const session = useGameSession();
const {
  game,
  level,
  config,
  pinnedFlag,
  exhausted,
  elapsed,
  canRestore,
  winRank,
} = session;
const controller = useBoard(game, night);
const {
  board,
  well,
  boardStyle,
  cabinetStyle,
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
} = useBoardInput(session, controller, {
  viewingRecords,
  closeRecords,
  restart,
  restore,
});

function closeRecords() {
  recordsMode.value = null;
  nextTick(() => header.value?.focusRecords());
}

function toggleRecords(mode: number | "all" = "all") {
  if (viewingRecords.value) return closeRecords();
  resetInput();
  recordsMode.value = mode;
}

function reset(index: number, settings: Config = presets[index]) {
  const fit =
    level.value !== index ||
    settings.rows !== config.value.rows ||
    settings.cols !== config.value.cols;
  resetInput();
  recordsMode.value = null;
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
  if (level.value === presets.length) custom.value?.restoreDraft(config.value);
  controller.restorePosition(saved);
}

function selectLevel(index: number) {
  recordsMode.value = null;
  if (level.value === index) nextTick(() => focusCell(focus.value));
  else reset(index);
}

function toggleFlagMode() {
  pinnedFlag.value = !pinnedFlag.value;
  focusCell(focus.value);
}
</script>

<template>
  <main
    class="window"
    :data-launch="launching ? '' : undefined"
    :data-night="night ? '' : undefined"
    @pointermove="keyboard = false"
    @pointerdown="keyboard = false"
  >
    <img
      class="landscape"
      :src="night ? nightScene : dayScene"
      alt=""
      draggable="false"
    />
    <GameHeader
      ref="header"
      :config="config"
      :level="level"
      :night="night"
      :viewing-records="viewingRecords"
      @theme="toggleTheme"
      @records="toggleRecords()"
      @select-level="selectLevel"
      @customize="custom?.dialog?.showModal()"
    />
    <Transition name="launch">
      <GameLaunch
        v-if="launching"
        :style="boardStyle"
        @done="launching = false"
      />
    </Transition>
    <div class="stage" @click.self="viewingRecords && closeRecords()">
      <div v-show="!viewingRecords" class="play cabinet" :style="cabinetStyle">
        <GameMeters
          :remaining="config.mines - game.flags"
          :elapsed="elapsed"
          :exhausted="exhausted"
          :ended="game.ended"
          @restart="restart"
        />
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
          :marking="marking"
          :win-rank="winRank"
          :level="level"
          @toggle-flag="toggleFlagMode"
          @records="toggleRecords(level)"
          @restore="restore"
          @magnify="magnify"
        />
      </div>
      <RecordsPanel
        v-if="recordsMode !== null"
        :initial-mode="recordsMode"
        @close="closeRecords"
      />
    </div>
    <WinFireworks
      v-if="game.state === 'won'"
      :viewing-records="viewingRecords"
    />
    <CustomGameDialog ref="custom" @start="reset(presets.length, $event)" />
  </main>
</template>
