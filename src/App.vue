<script setup lang="ts">
import {
  shallowRef,
  shallowReactive,
  ref,
  computed,
  onMounted,
  onUnmounted,
  nextTick,
  watch,
} from "vue";
import { Game, presets, type Config, valid } from "./game";
import { tileImages } from "./tiles";
import { BoardView } from "./board";
import Icon from "./Icon.vue";
// Game counters drive Vue. Nested cells stay raw and report their changes to BoardView.
const newGame = (config: Config) => shallowReactive(new Game(config));
const board = ref<HTMLElement>();
let view: BoardView;
const level = ref(0),
  game = shallowRef(newGame(presets[0])),
  pinnedFlag = ref(false),
  temporaryFlag = ref(false),
  flagMode = computed(() => pinnedFlag.value || temporaryFlag.value),
  focus = ref(0);
const dialog = ref<HTMLDialogElement>(),
  help = ref<HTMLDetailsElement>(),
  well = ref<HTMLElement>();
const draft = ref<Config>({ rows: 16, cols: 16, mines: 50 });
const config = computed(() => game.value.config);
const elapsed = ref(0);
const previous = shallowRef<{
  game: typeof game.value;
  level: number;
  pinned: boolean;
  focus: number;
  start: number;
  zoom: number | null;
  left: number;
  top: number;
}>();
const safeTotal = computed(() => game.value.cells.length - config.value.mines);
const marking = computed(() => flagMode.value && !game.value.ended);
const exhausted = ref(false);
let exhaustedTimer: number | undefined;
function clearLimit() {
  window.clearTimeout(exhaustedTimer);
  exhausted.value = false;
}
function restore() {
  const saved = previous.value;
  if (!saved) return;
  previous.value = undefined;
  if (help.value) help.value.open = false;
  cancel();
  clearLimit();
  level.value = saved.level;
  game.value = saved.game;
  if (saved.level === 5) draft.value = { ...saved.game.config };
  pinnedFlag.value = saved.pinned;
  zoom.value = saved.zoom;
  startTime = saved.start;
  if (game.value.state === "playing") {
    runClock();
  }
  nextTick(() => {
    well.value?.scrollTo(saved.left, saved.top);
    focusCell(saved.focus);
  });
}
let startTime = 0,
  timer: number | undefined,
  press: number | undefined,
  consumedCell = -1;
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
const keyboard = ref(false);
let pressed = -1;
function cancel() {
  if (pressed >= 0) view.clearHighlight();
  pressed = -1;
  window.clearTimeout(press);
}
onUnmounted(() => {
  clearTimeout(timer);
  clearLimit();
  cancel();
});
function focusCell(i: number) {
  focus.value = i;
  view.select(i);
  const cell = view.button(i);
  cell?.focus({ preventScroll: true });
  if (tile.value > fitted.value)
    cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function shortcut(e: KeyboardEvent) {
  if (dialog.value?.open || e.isComposing || e.defaultPrevented) return;
  if (
    (e.metaKey || e.ctrlKey) &&
    !e.shiftKey &&
    e.code === "KeyZ" &&
    previous.value
  ) {
    e.preventDefault();
    restore();
    return;
  }
  if (e.key === "F2" && !e.altKey && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    if (!e.repeat) reset(level.value, config.value);
    return;
  }
  if (e.key === "Escape" && !help.value?.open) {
    pinnedFlag.value = false;
    cancel();
    view.clearHighlight();
    focusCell(focus.value);
    return;
  }
  if (e.metaKey || e.altKey || (e.ctrlKey && e.key !== "Enter")) return;
  if (help.value?.open) {
    if (e.key === "Escape") {
      help.value.open = false;
      focusCell(focus.value);
    }
    return;
  }
  if (
    !(e.target instanceof HTMLElement) ||
    e.target.closest("input,textarea,select,[contenteditable]")
  )
    return;
  if (e.key === "Enter" && e.target.closest("button:not(.cell),summary"))
    return;
  if (
    ![
      "ArrowLeft",
      "ArrowRight",
      "ArrowDown",
      "ArrowUp",
      "Enter",
      "f",
      "F",
    ].includes(e.key) &&
    e.code !== "KeyF"
  )
    return;
  keyboard.value = true;
  if (!e.target.closest(".cell")) focusCell(focus.value);
  key(e, focus.value);
}
function syncModifiers(e: KeyboardEvent) {
  if (e.key === "Tab") keyboard.value = true;
  temporaryFlag.value = !dialog.value?.open && (e.ctrlKey || e.shiftKey);
}
function releaseModifiers() {
  temporaryFlag.value = false;
  cancel();
}
onMounted(() => {
  view = new BoardView(board.value!);
  view.reset(game.value);
  window.addEventListener("keydown", syncModifiers);
  window.addEventListener("keyup", syncModifiers);
  window.addEventListener("blur", releaseModifiers);
  window.addEventListener("keydown", shortcut);
});
watch(game, (current) => view.reset(current), { flush: "post" });
onUnmounted(() => {
  view.destroy();
  window.removeEventListener("keydown", syncModifiers);
  window.removeEventListener("keyup", syncModifiers);
  window.removeEventListener("blur", releaseModifiers);
  window.removeEventListener("keydown", shortcut);
});

function reset(index: number, settings: Config = presets[index]) {
  const current = game.value;
  if (!current.ended && (current.opened || current.flags)) {
    previous.value = {
      game: current,
      level: level.value,
      pinned: pinnedFlag.value,
      focus: focus.value,
      start: startTime,
      zoom: zoom.value,
      left: well.value?.scrollLeft ?? 0,
      top: well.value?.scrollTop ?? 0,
    };
  }
  if (
    level.value !== index ||
    (index === 5 &&
      (settings.rows !== config.value.rows ||
        settings.cols !== config.value.cols))
  )
    zoom.value = null;
  clearTimeout(timer);
  clearLimit();
  cancel();
  consumedCell = -1;
  level.value = index;
  game.value = newGame(settings);
  elapsed.value = 0;
  pinnedFlag.value = false;
  focus.value = 0;
  if (help.value) help.value.open = false;
  well.value?.scrollTo(0, 0);
  nextTick(() => focusCell(0));
}
function submit() {
  if (valid(draft.value)) {
    reset(5, draft.value);
    dialog.value?.close();
  }
}
function act(i: number, flag = false) {
  const g = game.value;
  if (g.ended) return;
  view.clearHighlight();
  clearLimit();
  const c = g.cells[i];
  if (flag) {
    if (!c.flag && !c.open && g.flags === config.value.mines) {
      exhausted.value = true;
      exhaustedTimer = window.setTimeout(clearLimit, 260);
    }
    const wasFlagged = c.flag;
    g.flag(i);
    if (c.flag !== wasFlagged) {
      previous.value = undefined;
      view.mark(i, c.flag);
    }
    return;
  }
  if (c.flag) return;
  if (c.open && !c.count) return;
  const chord = c.open;
  if (g.state === "ready") {
    previous.value = undefined;
    startTime = performance.now();
    runClock();
  }
  const changed = g.reveal(i);
  view.reveal(g, changed, tile.value);
  if (chord && g.state !== "lost") view.respond(g, i, changed.length > 0);
  if (g.ended) {
    tick();
    pinnedFlag.value = false;
    clearTimeout(timer);
  }
}
function activate(e: MouseEvent | KeyboardEvent, i: number) {
  const mark =
    !game.value.cells[i].open && (flagMode.value || e.ctrlKey || e.shiftKey);
  act(i, mark);
}
// Delegate events once, including when the target is an icon or number.
function targetCell(e: Event) {
  return (e.target as Element).closest<HTMLButtonElement>("button.cell");
}
function selectCell(e: FocusEvent) {
  const cell = targetCell(e);
  if (!cell) return;
  focus.value = Number(cell.value);
  view.select(focus.value);
}
function down(e: PointerEvent) {
  const button = targetCell(e);
  if (!button) return;
  const i = Number(button.value);

  consumedCell = -1;
  cancel();
  const g = game.value;
  const c = g.cells[i];
  const primary = e.button === 0 || (e.button === 2 && e.ctrlKey);
  if (primary && !g.ended && c.open && c.count) {
    view.clearHighlight();
    clearLimit();
    pressed = i;
    view.press(g, i);
    // On macOS Ctrl-click can emit contextmenu with or without a click.
    // Use pointerup for numbers and ignore any subsequent mouse click.
    consumedCell = i;
  }
  if (e.pointerType !== "touch") {
    e.preventDefault();
    button.focus({ preventScroll: true });
  }
  if (e.pointerType === "touch" && !c.open)
    press = window.setTimeout(() => {
      consumedCell = i;
      act(i, true);
    }, 480);
}
function leave(e: PointerEvent) {
  const cell = targetCell(e);
  if (cell && !cell.contains(e.relatedTarget as Node | null)) cancel();
}
function up(e: PointerEvent) {
  const i = Number(targetCell(e)?.value);

  const clear = pressed === i;
  cancel();
  if (clear) activate(e, i);
}
function click(e: MouseEvent) {
  const button = targetCell(e);
  if (!button) return;
  const i = Number(button.value);
  if (consumedCell !== i || e.detail === 0) activate(e, i);
}
function context(e: MouseEvent) {
  const button = targetCell(e);
  if (!button) return;
  const i = Number(button.value);

  if (consumedCell === i || game.value.cells[i].open) return;
  consumedCell = i;
  act(i, true);
}
function key(e: KeyboardEvent, i: number) {
  const { cols, rows } = config.value;
  const step: Record<string, number> = {
    ArrowLeft: i % cols ? -1 : 0,
    ArrowRight: i % cols < cols - 1 ? 1 : 0,
    ArrowUp: i >= cols ? -cols : 0,
    ArrowDown: i < cols * (rows - 1) ? cols : 0,
  };
  if (e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) activate(e, i);
    return;
  }
  if (e.key.toLowerCase() === "f" || e.code === "KeyF") {
    e.preventDefault();
    if (!e.repeat) act(i, true);
  }
  if (e.key in step) {
    e.preventDefault();
    focusCell(i + step[e.key]);
  }
}
const status = computed(
  () =>
    ({
      ready: "未开始",
      playing: "游戏进行中",
      won: "扫雷成功，用时 " + elapsed.value + " 秒",
      lost: "踩到地雷",
    })[game.value.state],
);
const wellSize = shallowRef<DOMRectReadOnly>();
const fitted = computed(() => {
  if (!wellSize.value) return 38;
  const { width, height } = wellSize.value;
  const { rows, cols } = config.value;
  return Math.max(
    7,
    Math.min(
      48,
      Math.floor((width - 22) / cols),
      Math.floor((height - 22) / rows),
    ),
  );
});
const zoom = ref<number | null>(null);
const tile = computed(() => zoom.value ?? fitted.value);
// Keep the raster data out of Vue's style patch on every clock / counter change.
const faces = computed(() =>
  Object.entries(tileImages(tile.value))
    .map(([key, value]) => key + ":" + value)
    .join(";"),
);
const boardStyle = computed(
  () =>
    `--columns:${config.value.cols};--tile-size:${tile.value}px;${faces.value}`,
);
function magnify(step: number) {
  const area = well.value;
  if (!area) return;
  const selected = view.button(focus.value);
  const box = area.getBoundingClientRect(),
    cell = selected?.getBoundingClientRect();
  const active =
    cell &&
    cell.left >= box.left &&
    cell.right <= box.right &&
    cell.top >= box.top &&
    cell.bottom <= box.bottom;
  const x = (area.scrollLeft + area.clientWidth / 2) / area.scrollWidth;
  const y = (area.scrollTop + area.clientHeight / 2) / area.scrollHeight;
  zoom.value = step
    ? Math.max(Math.min(fitted.value, 16), Math.min(64, tile.value + step))
    : null;
  nextTick(() => {
    area.scrollTo(
      area.scrollWidth * x - area.clientWidth / 2,
      area.scrollHeight * y - area.clientHeight / 2,
    );
    if (active && keyboard.value)
      selected?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
}
const resize = new ResizeObserver(([entry]) => {
  wellSize.value = entry.contentRect;
});
watch(
  well,
  () => {
    resize.disconnect();
    if (well.value) resize.observe(well.value);
  },
  { flush: "post" },
);
onUnmounted(() => resize.disconnect());
</script>
<template>
  <svg class="svg-library" aria-hidden="true" focusable="false">
    <symbol id="icon-undo">
      <path d="M9 4 3 10l6 6M4 10h10a6 6 0 0 1 0 12h-2" />
    </symbol>
    <symbol id="icon-fit">
      <path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5" />
    </symbol>
    <symbol id="icon-plus"><path d="M5 12h14M12 5v14" /></symbol>
    <symbol id="icon-minus"><path d="M5 12h14" /></symbol>
    <symbol id="icon-mine">
      <circle cx="12" cy="12" r="6" />
      <path
        d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l2.8 2.8m8.4 8.4L19 19m0-14-2.8 2.8m-8.4 8.4L5 19M10 10h.01"
      />
    </symbol>
    <symbol id="icon-timer">
      <circle cx="12" cy="13" r="8" />
      <path d="M10 2h4m-2 7v4l2 2m4-9 1.5-1.5" />
    </symbol>
    <symbol id="icon-flag">
      <path d="M5 21V4m0 1c4-4 8 4 14 0v10c-6 4-10-4-14 0" />
    </symbol>
    <symbol id="icon-restart">
      <path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6" />
    </symbol>
    <symbol id="icon-easy"><path d="M6 18v-4m5 4h2m4 0h2" /></symbol>
    <symbol id="icon-medium"><path d="M6 18v-4m6 4v-8m5 8h2" /></symbol>
    <symbol id="icon-hard"><path d="M6 18v-4m6 4v-8m6 8V6" /></symbol>
    <symbol id="icon-expert">
      <path d="M5 18v-4m4.7 4v-7m4.6 7V8m4.7 10V5" />
    </symbol>
    <symbol id="icon-master">
      <path d="M3 7l5 4 4-6 4 6 5-4-2.5 11h-13L3 7z" />
    </symbol>
    <symbol id="icon-custom">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M4 12h16M12 4v16" />
    </symbol>
    <symbol id="icon-help">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.8 2.1c-.9.6-1.3 1.2-1.3 2.1m0 3.2h.01" />
    </symbol>
    <symbol id="icon-cross"><path d="m6 6 12 12M18 6 6 18" /></symbol>
  </svg>

  <main
    class="window"
    @pointermove="keyboard = false"
    @pointerdown="keyboard = false"
    @click="
      help && !help.contains($event.target as Node) && (help.open = false)
    "
  >
    <div class="top">
      <header class="titlebar">
        <div class="identity">
          <div class="app-icon"><Icon name="mine" /></div>
          <div>
            <h1>扫雷</h1>
            <p id="board-size">{{ config.rows }} × {{ config.cols }} 棋盘</p>
          </div>
        </div>
        <section :class="{ exhausted }" class="meters" aria-label="游戏统计">
          <div class="meter">
            <Icon name="mine" />
            <div>
              <span>剩余雷数</span
              ><strong id="remaining">{{
                String(config.mines - game.flags).padStart(3, "0")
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
            @click="
              pinnedFlag = !pinnedFlag;
              focusCell(focus);
            "
          >
            <Icon name="flag" />插旗模式
          </button>
          <button
            class="control restart"
            type="button"
            id="restart"
            @click="reset(level, config)"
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
            @click="level !== i ? reset(i) : focusCell(focus)"
          >
            <Icon :name="p.icon" /><span>{{ p.name }}</span
            ><small>{{ p.rows }}×{{ p.cols }}</small>
          </button>
          <button
            class="control"
            type="button"
            id="custom-toggle"
            :aria-pressed="level === 5"
            @click="dialog?.showModal()"
            aria-haspopup="dialog"
            aria-controls="custom-dialog"
          >
            <Icon name="custom" />自定义
          </button>
        </div>
      </div>
    </div>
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
          :aria-describedby="previous ? undefined : 'status'"
          :data-state="game.state"
          :class="{ keyboard, marking }"
          :data-ended="game.ended ? '' : undefined"
          :style="boardStyle"
        ></div>
      </div>

      <div class="statusline">
        <div class="progress" aria-label="已翻开的安全格">
          <div class="track">
            <i
              :style="{ transform: 'scaleX(' + game.opened / safeTotal + ')' }"
            />
          </div>
          <span>{{ game.opened }} / {{ safeTotal }}</span>
        </div>
        <button v-if="previous" class="undo" id="restore" @click="restore">
          <Icon name="undo" />恢复上局
        </button>
        <template v-else>
          <p
            id="status"
            role="status"
            aria-live="polite"
            :data-state="game.state"
          >
            {{ status }}
          </p>
        </template>
        <div class="zoom" role="group" aria-label="棋盘缩放">
          <button
            aria-label="缩小"
            :disabled="tile <= Math.min(fitted, 16)"
            @click="magnify(-4)"
          >
            <Icon name="minus" />
          </button>
          <button
            aria-label="适应窗口"
            :aria-pressed="zoom === null"
            @click="magnify(0)"
          >
            <Icon name="fit" />
          </button>
          <button aria-label="放大" :disabled="tile >= 64" @click="magnify(4)">
            <Icon name="plus" />
          </button>
        </div>
      </div>
      <div v-if="game.state === 'won'" class="confetti" aria-hidden="true">
        <span
          v-for="n in 48"
          :key="n"
          :style="{
            left: ((n * 37) % 100) + '%',
            background: ['#facc15', '#96c8ff', '#a4da9e'][n % 3],
            '--delay': ((n * 17) % 245) + 'ms',
            '--duration': 900 + ((n * 23) % 400) + 'ms',
            '--fall': '80vh',
            '--drift': ((n * 29) % 181) - 90 + 'px',
            '--spin': (n % 2 ? 1 : -1) * (300 + ((n * 13) % 360)) + 'deg',
          }"
        />
      </div>
    </div>
  </main>
  <dialog
    ref="dialog"
    class="custom-dialog"
    id="custom-dialog"
    aria-labelledby="custom-title"
  >
    <form class="custom-form" id="custom-form" @submit.prevent="submit">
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
            ? "行列各 3–40，至少留一格安全。"
            : "行列须为 3–40 的整数，雷数至少为 1 且少于格数。"
        }}
      </p>
      <div class="custom-actions">
        <button
          class="control"
          type="button"
          id="custom-cancel"
          @click="dialog?.close()"
        >
          取消
        </button>
        <button
          class="control"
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
