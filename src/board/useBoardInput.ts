import { computed, onMounted, onUnmounted, ref, type Ref } from "vue";
import type { GameSession } from "../game/useGameSession";
import type { BoardController } from "./useBoard";

interface Shortcuts {
  viewingRecords: Ref<boolean>;
  closeRecords: () => void;
  restore: () => void;
  restart: () => void;
}

export function useBoardInput(
  session: GameSession,
  board: BoardController,
  { viewingRecords, closeRecords, restore, restart }: Shortcuts,
) {
  const { game, config, pinnedFlag, clearLimit, canRestore } = session;
  const { keyboard, focus, focusCell, tile } = board;
  const temporaryFlag = ref(false);
  const flagMode = computed(() => pinnedFlag.value || temporaryFlag.value);
  const marking = computed(() => flagMode.value && !game.value.ended);

  let longPressTimer: number | undefined;
  let consumedCell = -1;
  let pressed = -1;

  function cancel() {
    if (pressed >= 0) board.view.clearHighlight();
    pressed = -1;
    window.clearTimeout(longPressTimer);
  }

  function resetInput() {
    cancel();
    consumedCell = -1;
  }

  function shortcut(e: KeyboardEvent) {
    if (
      e.isComposing ||
      e.defaultPrevented ||
      document.querySelector("dialog[open]")
    )
      return;
    if (viewingRecords.value) {
      if (e.key === "Escape") closeRecords();
      return;
    }
    if (
      (e.metaKey || e.ctrlKey) &&
      !e.shiftKey &&
      e.code === "KeyZ" &&
      canRestore.value
    ) {
      e.preventDefault();
      restore();
      return;
    }
    if (e.key === "F2" && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      if (!e.repeat) restart();
      return;
    }
    if (e.key === "Escape") {
      pinnedFlag.value = false;
      cancel();
      board.view.clearHighlight();
      focusCell(focus.value);
      return;
    }
    if (e.metaKey || e.altKey || (e.ctrlKey && e.key !== "Enter")) return;
    if (
      !(e.target instanceof HTMLElement) ||
      e.target.closest("input,textarea,select,[contenteditable]")
    )
      return;
    if (e.key === "Enter" && e.target.closest("button:not(.cell)")) return;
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
    temporaryFlag.value =
      !viewingRecords.value &&
      !document.querySelector("dialog[open]") &&
      (e.ctrlKey || e.shiftKey);
  }

  function releaseModifiers() {
    temporaryFlag.value = false;
    cancel();
  }

  onMounted(() => {
    window.addEventListener("keydown", syncModifiers);
    window.addEventListener("keyup", syncModifiers);
    window.addEventListener("blur", releaseModifiers);
    window.addEventListener("keydown", shortcut);
  });
  onUnmounted(() => {
    cancel();
    window.removeEventListener("keydown", syncModifiers);
    window.removeEventListener("keyup", syncModifiers);
    window.removeEventListener("blur", releaseModifiers);
    window.removeEventListener("keydown", shortcut);
  });

  function act(i: number, flag = false) {
    const g = game.value;
    if (g.ended) return;
    board.view.clearHighlight();
    clearLimit();
    const c = g.cells[i];
    if (flag) {
      if (session.toggleFlag(i)) board.view.mark(i, c.flag);
      return;
    }
    if (c.flag || (c.open && !c.count)) return;
    const chord = c.open;
    const changed = session.reveal(i);
    if (g.state === "lost" && tile.value > board.fitted.value) board.magnify(0);
    board.view.reveal(g, changed, tile.value);
    if (chord && g.state !== "lost")
      board.view.respond(g, i, changed.length > 0);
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
    board.view.select(focus.value);
  }

  function down(e: PointerEvent) {
    const button = targetCell(e);
    if (!button) return;
    const i = Number(button.value);

    resetInput();
    const g = game.value;
    const c = g.cells[i];
    const primary = e.button === 0 || (e.button === 2 && e.ctrlKey);
    if (primary && !g.ended && c.open && c.count) {
      board.view.clearHighlight();
      clearLimit();
      pressed = i;
      board.view.press(g, i);
      // On macOS Ctrl-click can emit contextmenu with or without a click.
      // Use pointerup for numbers and ignore any subsequent mouse click.
      consumedCell = i;
    }
    if (e.pointerType !== "touch") {
      e.preventDefault();
      button.focus({ preventScroll: true });
    }
    if (e.pointerType === "touch" && !c.open)
      longPressTimer = window.setTimeout(() => {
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

  return {
    marking,
    selectCell,
    down,
    up,
    cancel,
    leave,
    context,
    click,
    resetInput,
  };
}
