<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";

const emit = defineEmits<{ done: [] }>();
const tiles = [1, 2, 1, 1, 2, 1, 0];
let fallback: number;

function finish() {
  emit("done");
}

function ready() {
  // The board is mounted underneath. Give its images time to load on cold starts.
  if (document.readyState === "complete") finish();
  else window.addEventListener("load", finish, { once: true });
}

function keydown(event: KeyboardEvent) {
  // Consume game shortcuts while the board is still hidden.
  event.stopPropagation();
  if (["Enter", "Escape", " "].includes(event.key)) {
    event.preventDefault();
    ready();
  }
}

onMounted(() => {
  window.addEventListener("keydown", keydown, true);
  // A cancelled animation or a failed resource must never block the game.
  fallback = window.setTimeout(finish, 2500);
});

onUnmounted(() => {
  window.removeEventListener("keydown", keydown, true);
  window.removeEventListener("load", finish);
  window.clearTimeout(fallback);
});
</script>

<template>
  <div id="launch" role="status" @click="ready" @contextmenu.prevent>
    <div class="launch-strip cabinet" aria-hidden="true">
      <div class="launch-row">
        <span
          v-for="(digit, i) in tiles"
          :key="i"
          class="launch-tile"
          :style="{ '--step': i, '--digit': digit }"
        >
          <i v-if="!digit" class="launch-flag" @animationend.self="ready" />
        </span>
      </div>
    </div>
    <p>
      正在载入<span aria-hidden="true"><i></i><i></i><i></i></span>
    </p>
  </div>
</template>

<style>
/* The actual header title travels up into its resting position. */
.window[data-launch] h1 {
  transform: translateY(calc(35vh - 48rem)) scale(1.75);
}
.window[data-launch] :is(#level-toggle, .actions, .stage) {
  visibility: hidden;
  opacity: 0;
  transform: translateY(14rem);
}
.window:not([data-launch]) h1 {
  transition: transform 320ms cubic-bezier(0.22, 0.75, 0.2, 1);
}
.window:not([data-launch]) :is(#level-toggle, .actions, .stage) {
  transition:
    opacity 190ms ease-out 105ms,
    transform 215ms ease-out 105ms;
}

#launch {
  --side: 40rem;
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: calc(35vh + 90rem);
  image-rendering: pixelated;
}
.launch-leave-active {
  transition:
    opacity 115ms ease-in,
    transform 115ms ease-in;
}
.launch-leave-to {
  opacity: 0;
  transform: translateY(6rem);
}
html[data-preparing] #launch i,
html[data-preparing] .launch-tile::before,
html[data-preparing] .launch-tile::after {
  animation-play-state: paused;
}
.launch-strip {
  padding: 16rem 16rem 19rem;
}
.launch-row {
  display: flex;
  background: var(--reveal);
  box-shadow:
    0 0 0 3rem var(--recess),
    0 0 0 5rem var(--board-bezel);
}
.launch-tile {
  position: relative;
  width: var(--side);
  height: var(--side);
  box-shadow: inset -1rem -1rem var(--grid);
  background: var(--numbers) calc((1 - var(--digit)) * var(--side)) center /
    800% 100% no-repeat;
}
.launch-tile:last-child {
  background: var(--flag-cover) center / cover;
}
.launch-tile::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--cover) center / cover;
  animation: lift-cover 185ms ease-in-out calc(70ms + var(--step) * 80ms) both;
}
.launch-flag {
  position: absolute;
  inset: 0;
  background: var(--auto-flag) center / cover;
  transform-origin: 40% 80%;
  animation: raise-flag 340ms ease-out 630ms both;
}
.launch-tile:last-child::before {
  content: "";
  position: absolute;
  top: -3rem;
  right: -3rem;
  width: 5rem;
  height: 5rem;
  background: #fffce7;
  box-shadow:
    0 -5rem #ffce35,
    0 5rem #ffce35,
    5rem 0 #ffce35,
    -5rem 0 #ffce35,
    -13rem -11rem #fffce7,
    12rem 9rem #fffce7;
  animation: flag-spark 240ms ease-out 730ms both;
}
#launch p {
  margin-top: 15rem;
  font-size: 17rem;
  font-weight: 850;
  letter-spacing: 3rem;
  color: #fffce7;
  paint-order: stroke fill;
  -webkit-text-stroke: 4rem #192a43;
  text-shadow: 0 3rem #192a43;
}
#launch p i {
  display: inline-block;
  margin-left: 5rem;
  width: 4rem;
  height: 4rem;
  background: currentColor;
  box-shadow: 0 0 0 2rem #192a43;
  animation: loading-dot 660ms ease-in-out infinite;
}
#launch p i:nth-child(2) {
  animation-delay: 110ms;
}
#launch p i:nth-child(3) {
  animation-delay: 220ms;
}

@keyframes lift-cover {
  0% {
    transform: none;
  }
  35% {
    transform: translateY(-6rem);
    opacity: 1;
  }
  100% {
    transform: translateY(-14rem) scale(0.5);
    opacity: 0;
  }
}
@keyframes flag-spark {
  0% {
    transform: scale(0);
  }
  38% {
    transform: translate(3rem, -3rem);
    opacity: 1;
  }
  100% {
    transform: translate(7rem, -7rem) scale(0.8);
    opacity: 0;
  }
}
@keyframes raise-flag {
  0% {
    transform: scale(0);
  }
  40% {
    transform: scale(1.18);
  }
  68%,
  100% {
    transform: scale(1);
  }
}
@keyframes loading-dot {
  0%,
  60%,
  100% {
    transform: none;
  }
  30% {
    transform: translateY(-5rem);
  }
}
</style>
