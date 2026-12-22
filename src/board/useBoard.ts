import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
  type Ref,
} from "vue";
import type { Game } from "../game/engine";
import type { BoardPosition } from "../game/useGameSession";
import { BoardView } from "./BoardView";
import { tileImages } from "./tiles";

export function useBoard(game: Ref<Game>) {
  const board = ref<HTMLElement>();
  const well = ref<HTMLElement>();
  const focus = ref(0);
  const keyboard = ref(false);
  let view: BoardView;
  onMounted(() => {
    view = new BoardView(board.value!);
    view.reset(game.value);
  });
  watch(game, (current) => view.reset(current), { flush: "post" });
  onUnmounted(() => view.destroy());

  const wellSize = shallowRef<DOMRectReadOnly>();
  const fitted = computed(() => {
    if (!wellSize.value) return 38;
    const { width, height } = wellSize.value;
    const { rows, cols } = game.value.config;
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
      `--columns:${game.value.config.cols};--tile-size:${tile.value}px;${faces.value}`,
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

  function focusCell(i: number) {
    focus.value = i;
    view.select(i);
    const cell = view.button(i);
    cell?.focus({ preventScroll: true });
    if (tile.value > fitted.value)
      cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function position(): BoardPosition {
    return {
      focus: focus.value,
      zoom: zoom.value,
      left: well.value?.scrollLeft ?? 0,
      top: well.value?.scrollTop ?? 0,
    };
  }

  // Reset the renderer in the post-flush watcher before focusing a new grid.
  function restorePosition(saved: BoardPosition) {
    zoom.value = saved.zoom;
    nextTick(() => {
      well.value?.scrollTo(saved.left, saved.top);
      focusCell(saved.focus);
    });
  }

  function resetPosition(fit: boolean) {
    if (fit) zoom.value = null;
    focus.value = 0;
    well.value?.scrollTo(0, 0);
    nextTick(() => focusCell(0));
  }

  return {
    board,
    well,
    boardStyle,
    fitted,
    autoFit: computed(() => zoom.value === null),
    tile,
    magnify,
    keyboard,
    focus,
    focusCell,
    position,
    restorePosition,
    resetPosition,
    get view() {
      return view;
    },
  };
}

export type BoardController = ReturnType<typeof useBoard>;
