import type { Game } from "../game/engine";
import { explode } from "./effects/explosion";
import { revealWave } from "./effects/wave";

const cross =
  '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><use href="#icon-cross"/></svg>';

function waveDelay(i: number, origin: number, cols: number) {
  const distance = Math.hypot(
    (i % cols) - (origin % cols),
    Math.floor(i / cols) - Math.floor(origin / cols),
  );
  return Math.round(170 * (1 - Math.exp(-distance / 7))) + "ms";
}

// Vue renders the surrounding controls. This view owns only the contents of
// #board, so changing the clock or focus never has to walk the entire grid.
export class BoardView {
  private buttons: HTMLButtonElement[] = [];
  private labels: string[] = [];
  private painted = new Set<number>();
  private selected = 0;
  private cols = 0;
  private highlights: number[] = [];
  private numberMotion?: Animation;
  private feedbackTimer?: number;
  private ring?: HTMLElement;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private stopWave?: () => void;
  private stopExplosion?: () => void;
  private root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    root.addEventListener("animationend", this.finish);
    this.reduced.addEventListener("change", this.motionChanged);
  }

  private motionChanged = () => {
    if (!this.reduced.matches) return;
    this.numberMotion?.cancel();
    this.stopWave?.();
    this.stopWave = undefined;
    // Disabling CSS animations suppresses animationend. Avoid replaying
    // old actions when motion is enabled again.
    for (const cell of this.root.querySelectorAll<HTMLElement>(
      ".reveal,.unflag",
    )) {
      cell.classList.remove("reveal", "unflag");
      cell.style.removeProperty("--wave");
    }
  };

  private finish = (event: AnimationEvent) => {
    const button = event.target as HTMLElement;
    if (event.animationName === "tile-reveal") {
      button.classList.remove("reveal");
      button.style.removeProperty("--wave");
    } else if (event.animationName === "flag-lift") {
      // A pending mine can still be waiting for its turn in the chain.
      // Keep the index in painted until reset even if a flag just lifted.
      button.classList.remove("unflag");
    }
  };

  destroy() {
    this.dispose();
    this.root.removeEventListener("animationend", this.finish);
    this.reduced.removeEventListener("change", this.motionChanged);
  }

  private dispose() {
    this.stopWave?.();
    this.stopWave = undefined;
    this.stopExplosion?.();
    this.stopExplosion = undefined;
    this.clearHighlight();
  }

  reset(game: Game) {
    this.dispose();
    const { cols } = game.config;
    if (cols !== this.cols || this.buttons.length !== game.cells.length) {
      this.cols = cols;
      const fragment = document.createDocumentFragment();
      this.labels = game.cells.map(
        (_, i) => Math.floor(i / cols) + 1 + "行 " + ((i % cols) + 1) + "列 ",
      );
      // Restrict flex layout for each move to one short row.
      const rows = Array.from({ length: game.config.rows }, () => {
        const row = document.createElement("div");
        row.className = "board-row";
        fragment.append(row);
        return row;
      });
      this.buttons = this.labels.map((label, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.value = String(i);
        button.tabIndex = i === 0 ? 0 : -1;
        button.className = "cell";
        button.setAttribute("aria-label", label + "未翻开");
        rows[Math.floor(i / cols)].append(button);
        return button;
      });
      this.root.replaceChildren(fragment);
      this.selected = 0;
    } else {
      for (const i of this.painted) this.cover(i);
      this.select(0);
    }
    this.painted.clear();
    // Restoration is the only path that starts with an existing position.
    if (game.opened || game.flags) {
      game.cells.forEach((cell, i) => {
        if (cell.open) this.open(game, i, false);
        else if (cell.flag) this.mark(i, true);
      });
    }
  }

  button(i: number) {
    return this.buttons[i];
  }

  select(i: number) {
    if (this.selected === i) return;
    this.buttons[this.selected].tabIndex = -1;
    this.buttons[i].tabIndex = 0;
    this.selected = i;
  }

  private cover(i: number) {
    const button = this.buttons[i];
    button.className = "cell";
    if (button.firstChild) button.textContent = "";
    if (button.hasAttribute("style")) button.style.removeProperty("--wave");
    button.setAttribute("aria-label", this.labels[i] + "未翻开");
  }

  mark(i: number, flagged: boolean) {
    const button = this.buttons[i];
    if (!flagged) {
      button.className = this.reduced.matches ? "cell" : "cell unflag";
      button.setAttribute("aria-label", this.labels[i] + "未翻开");
      return;
    }
    this.painted.add(i);
    button.className = "cell flag";
    button.setAttribute("aria-label", this.labels[i] + "已插旗");
  }

  private open(game: Game, i: number, animate: boolean) {
    this.painted.add(i);
    const button = this.buttons[i],
      cell = game.cells[i];
    button.className = "cell open n" + cell.count + (animate ? " reveal" : "");
    if (animate)
      button.style.setProperty(
        "--wave",
        waveDelay(i, cell.openedFrom, this.cols),
      );
    if (cell.count) {
      const number = document.createElement("span");
      number.textContent = String(cell.count);
      button.replaceChildren(number);
    }
    button.setAttribute(
      "aria-label",
      this.labels[i] + "周围" + cell.count + "颗雷",
    );
  }

  reveal(game: Game, changed: number[], tile: number) {
    const motion = !this.reduced.matches && game.state !== "lost";
    const batch = changed.length > 12;
    for (const i of changed) this.open(game, i, motion && !batch);
    if (batch || game.ended) {
      this.stopWave?.();
      this.stopWave = undefined;
    }
    if (motion && batch) {
      const origin = game.cells[changed[0]].openedFrom;
      this.stopWave = revealWave(
        this.root,
        game.config,
        changed,
        origin,
        tile,
        game.cells[origin].count !== 0,
        this.reduced,
      );
    }
    if (!game.ended) return;
    const blasts: number[] = [];
    game.cells.forEach((cell, i) => {
      if (!cell.mine && !cell.flag) return;
      const button = this.buttons[i];
      if (!cell.mine) {
        button.className = "cell wrong";
        button.innerHTML = cross;
        button.setAttribute("aria-label", this.labels[i] + "插旗错误");
      } else if (game.state === "won") {
        if (!button.classList.contains("flag")) {
          button.className = "cell flag automatic";
          button.setAttribute("aria-label", this.labels[i] + "已插旗");
        }
      } else if (!cell.flag) {
        const hit = i === game.hit;
        if (hit) button.className = "cell mine hit";
        else blasts.push(i);
        button.setAttribute(
          "aria-label",
          this.labels[i] + (hit ? "踩中地雷" : "地雷"),
        );
      }
      this.painted.add(i);
    });
    if (game.state === "lost")
      this.stopExplosion = explode(
        this.root,
        game.config,
        game.hit,
        blasts,
        tile,
        (i) => {
          this.buttons[i].className = "cell mine";
        },
      );
  }

  clearHighlight() {
    window.clearTimeout(this.feedbackTimer);
    this.numberMotion?.cancel();
    this.numberMotion = undefined;
    this.ring?.remove();
    this.ring = undefined;
    for (const i of this.highlights) {
      this.buttons[i].classList.remove(
        "pressing",
        "responding",
        "candidate",
        "cleared",
        "mismatch",
        "settled",
        "releasing",
      );
    }
    this.highlights.length = 0;
  }

  private accent(i: number, ...classes: string[]) {
    // A quick second tap may arrive before the initial reveal has finished.
    if (this.buttons[i].classList.contains("reveal")) {
      this.buttons[i].classList.remove("reveal");
      this.buttons[i].style.removeProperty("--wave");
    }
    this.buttons[i].classList.add(...classes);
    this.highlights.push(i);
  }

  press(game: Game, i: number) {
    this.accent(i, "pressing");
    for (const j of game.neighbors(i)) {
      const c = game.cells[j];
      if (!c.open && !c.flag) this.accent(j, "candidate");
    }
  }

  respond(game: Game, i: number, cleared: boolean) {
    const near = cleared ? [] : game.neighbors(i);
    const flags = near.filter((j) => game.cells[j].flag).length;
    const state = cleared
      ? "cleared"
      : flags === game.cells[i].count
        ? "settled"
        : "mismatch";
    this.accent(i, "responding", state);
    if (state === "mismatch") {
      for (const j of near) {
        const c = game.cells[j];
        if (!c.open && !c.flag) this.accent(j, "candidate", "releasing");
      }
    }
    this.feedbackTimer = window.setTimeout(() => this.clearHighlight(), 280);
    if (this.reduced.matches) return;

    // Animate the glyph separately from its initial reveal so repeated taps
    // can interrupt each other without replaying the number-in animation.
    const digit = this.buttons[i].firstElementChild!;
    const transforms =
      state === "mismatch"
        ? [
            "scale(.9)",
            "translateX(-1.6px)",
            "translateX(1.4px)",
            "translateX(-.6px)",
            "none",
          ]
        : ["scale(.83)", cleared ? "scale(1.18)" : "scale(1.06)", "none"];
    this.numberMotion = digit.animate(
      transforms.map((transform) => ({ transform })),
      {
        duration: state === "mismatch" ? 190 : 205,
        easing: "cubic-bezier(.22,.65,.36,1)",
      },
    );
    if (cleared) this.ripple(i);
  }

  private ripple(i: number) {
    const layer = document.createElement("div");
    layer.className = "chord-ripple";
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--col", String(i % this.cols));
    layer.style.setProperty("--row", String(Math.floor(i / this.cols)));
    this.root.append(layer);
    this.ring = layer;
  }
}
