<template>
  <div class="confetti" aria-hidden="true">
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
</template>
