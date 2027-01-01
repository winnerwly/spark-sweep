import { computed, onUnmounted, ref, shallowReactive, shallowRef } from "vue";
import { Game, presets, type Config } from "./engine";
import { saveWin } from "./records";

// Only counters and game state are reactive. BoardView paints cell changes directly.
const newGame = (config: Config) => shallowReactive(new Game(config));

export interface BoardPosition {
  focus: number;
  zoom: number | null;
  left: number;
  top: number;
}

export function useGameSession() {
  const level = ref(0);
  const game = shallowRef(newGame(presets[0]));
  const config = computed(() => game.value.config);
  const pinnedFlag = ref(false);
  const elapsed = ref(0);
  const winRank = ref(0);
  const exhausted = ref(false);
  const previous = shallowRef<{
    game: typeof game.value;
    level: number;
    pinned: boolean;
    start: number;
    position: BoardPosition;
  }>();
  const canRestore = computed(() => !!previous.value);

  let startTime = 0;
  let timer: number | undefined;
  let exhaustedTimer: number | undefined;

  function tick() {
    elapsed.value = Math.floor((performance.now() - startTime) / 1000);
  }

  function runClock() {
    tick();
    // Align each update with the next elapsed second, even after sleeping.
    timer = window.setTimeout(
      runClock,
      Math.ceil(startTime + (elapsed.value + 1) * 1000 - performance.now()),
    );
  }

  function clearLimit() {
    window.clearTimeout(exhaustedTimer);
    exhausted.value = false;
  }

  function stopTimers() {
    clearTimeout(timer);
    clearLimit();
  }
  onUnmounted(stopTimers);

  function reset(index: number, settings: Config, position: BoardPosition) {
    const current = game.value;
    if (!current.ended && (current.opened || current.flags)) {
      previous.value = {
        game: current,
        level: level.value,
        pinned: pinnedFlag.value,
        start: startTime,
        position,
      };
    }
    stopTimers();
    level.value = index;
    game.value = newGame(settings);
    elapsed.value = 0;
    winRank.value = 0;
    pinnedFlag.value = false;
  }

  function restore() {
    const saved = previous.value;
    if (!saved) return;
    previous.value = undefined;
    stopTimers();
    level.value = saved.level;
    game.value = saved.game;
    pinnedFlag.value = saved.pinned;
    startTime = saved.start;
    if (game.value.state === "playing") runClock();
    return saved.position;
  }

  function toggleFlag(i: number) {
    const g = game.value;
    const cell = g.cells[i];
    if (!cell.flag && !cell.open && g.flags === config.value.mines) {
      exhausted.value = true;
      exhaustedTimer = window.setTimeout(clearLimit, 260);
    }
    const wasFlagged = cell.flag;
    g.flag(i);
    if (cell.flag === wasFlagged) return false;
    previous.value = undefined;
    return true;
  }

  function reveal(i: number) {
    const g = game.value;
    if (g.ended) return [];
    if (g.state === "ready") {
      previous.value = undefined;
      startTime = performance.now();
      runClock();
    }
    const changed = g.reveal(i);
    if (g.ended) {
      tick();
      pinnedFlag.value = false;
      clearTimeout(timer);
      if (g.state === "won") {
        winRank.value = saveWin(level.value, g.config, elapsed.value);
      }
    }
    return changed;
  }

  return {
    level,
    game,
    config,
    elapsed,
    winRank,
    exhausted,
    pinnedFlag,
    canRestore,
    reset,
    restore,
    clearLimit,
    toggleFlag,
    reveal,
  };
}

export type GameSession = ReturnType<typeof useGameSession>;
