<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from "vue";
import { presets } from "../game/engine";
import { readRecords, recordModes, topTen } from "../game/records";
import { formatTime } from "../pixel";
import Icon from "./Icon.vue";
import PixelNumber from "./PixelNumber.vue";

const props = defineProps<{ initialMode: number | "all" }>();
const emit = defineEmits<{ close: [] }>();
const filters = useTemplateRef<HTMLElement>("filters");
const mode = ref(props.initialMode);
const tabs = [
  { mode: "all" as const, label: "全部" },
  ...recordModes.map((label, mode) => ({ mode, label })),
];
const medals = [
  { face: "#ffcf31", light: "#fff4a0", shade: "#dd8119" },
  { face: "#cddff1", light: "#ffffff", shade: "#7d95ae" },
  { face: "#f59d61", light: "#ffdaa0", shade: "#bb5937" },
];
const { records, memoryOnly } = readRecords();
const scores = computed(() =>
  topTen(records, mode.value).map((score) => {
    const finished = new Date(score.finishedAt);
    const day = [
      finished.getFullYear(),
      pad(finished.getMonth() + 1),
      pad(finished.getDate()),
    ].join("-");
    const clock = [
      finished.getHours(),
      finished.getMinutes(),
      finished.getSeconds(),
    ]
      .map(pad)
      .join(":");
    const details =
      score.level === presets.length
        ? score.rows + "×" + score.cols + "  " + score.mines + " 雷"
        : "";
    return {
      name: recordModes[score.level],
      duration: formatTime(score.seconds),
      details,
      day,
      clock,
      iso: finished.toISOString(),
    };
  }),
);
// 将筛选后减少的行高留在面板下方，避免切换模式时按钮跳动。
const spareRows = computed(
  () =>
    Math.max(4, Math.min(10, records.length)) -
    Math.max(4, scores.value.length),
);

function pad(value: number) {
  return String(value).padStart(2, "0");
}

onMounted(() => {
  filters.value
    ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    ?.focus({ preventScroll: true });
});
</script>

<template>
  <section
    id="popup"
    class="cabinet records"
    aria-labelledby="records-title"
    :style="{ marginBottom: spareRows * 39 + 'rem' }"
  >
    <div class="records-heading">
      <Icon name="trophy" />
      <h2 id="records-title">个人记录</h2>
      <strong>TOP 10</strong>
      <button
        class="pixel-button"
        type="button"
        aria-label="关闭"
        title="关闭"
        data-action="close"
        @click="emit('close')"
      >
        <Icon name="close" />
      </button>
    </div>
    <div
      class="records-filters"
      role="group"
      aria-label="难度模式"
      ref="filters"
    >
      <button
        v-for="tab in tabs"
        :key="tab.mode"
        class="pixel-button"
        type="button"
        :aria-pressed="mode === tab.mode"
        :data-action="'rank-' + tab.mode"
        @click="mode = tab.mode"
      >
        {{ tab.label }}
      </button>
    </div>
    <div class="scores">
      <table v-if="scores.length" aria-label="最佳成绩">
        <colgroup>
          <col />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">排名</th>
            <th scope="col">成绩（用时）</th>
            <th scope="col">难度模式</th>
            <th scope="col">通关时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(score, i) in scores" :key="i" :data-rank="i + 1">
            <td>
              <span class="rank" :class="{ medal: i < 3 }">
                <svg
                  v-if="i < 3"
                  class="medal-art"
                  viewBox="0 0 24 29"
                  aria-hidden="true"
                >
                  <path fill="#ce3745" d="M4 18h6v11H4zM14 18h6v11h-6z" />
                  <path
                    fill="var(--outline)"
                    d="M6 0h12v3h3v3h3v12h-3v3h-3v3H6v-3H3v-3H0V6h3V3h3z"
                  />
                  <path
                    :fill="medals[i].shade"
                    d="M8 2h8v3h3v3h3v8h-3v3h-3v3H8v-3H5v-3H2V8h3V5h3z"
                  />
                  <path
                    :fill="medals[i].light"
                    d="M8 2h8v3h3v3h3v5h-3v3h-3v3H8v-3H5v-3H2V8h3V5h3z"
                  />
                  <path
                    :fill="medals[i].face"
                    d="M8 4h8v2h2v2h2v7h-2v2h-2v2H8v-2H6v-2H4V8h2V6h2z"
                  />
                </svg>
                <PixelNumber
                  :value="String(i + 1)"
                  :scale="i < 3 ? 1.5 : 1.8"
                />
              </span>
            </td>
            <td class="duration">
              <PixelNumber
                :value="score.duration"
                :scale="Math.min(2.15, 16 / score.duration.length)"
              />
            </td>
            <td>
              {{ score.name }}
              <small v-if="score.details">{{ score.details }}</small>
            </td>
            <td>
              <time :datetime="score.iso"
                ><span>{{ score.day }}</span> {{ score.clock }}</time
              >
            </td>
          </tr>
        </tbody>
      </table>
      <div v-else class="records-empty" role="status">
        <Icon name="trophy" />
        <strong
          >{{
            mode === "all" ? "" : recordModes[mode] + "模式"
          }}暂无通关记录</strong
        >
        <span>通关后会自动记录你的成绩</span>
      </div>
    </div>
    <p>
      {{
        memoryOnly
          ? "本地存储不可用，成绩仅在当前窗口保留"
          : "按用时从短到长排名，用时相同则先通关者在前"
      }}
    </p>
  </section>
</template>

<style scoped>
.records {
  --table-paper: #fffbed;
  --table-border: #bb905e;
  --table-heading: #f7e3bb;
  --table-rule: #ebd9b8;
  --table-first: #fff0bc;
  width: min(584rem, 100% - 24rem);
  padding: 0 20rem;
  color: var(--ink);
  text-align: center;
  container-type: inline-size;
}
.window[data-night] .records {
  --table-paper: #233257;
  --table-border: #1b2546;
  --table-heading: #192746;
  --table-rule: #40517a;
  --table-first: #40486b;
}
.records-heading {
  --icon-size: 39rem;
  display: flex;
  align-items: center;
  height: 69rem;
  padding: 5rem 1rem 0 4rem;
  gap: 14rem;
}
h2 {
  font-size: 24rem;
  font-weight: 800;
  margin: 0;
}
.records-heading strong {
  width: 74rem;
  background: var(--outline);
  color: #ffda53;
  font-size: 15rem;
  font-weight: 800;
  line-height: 26rem;
  clip-path: polygon(
    3rem 0,
    calc(100% - 3rem) 0,
    calc(100% - 3rem) 3rem,
    100% 3rem,
    100% 23rem,
    calc(100% - 3rem) 23rem,
    calc(100% - 3rem) 100%,
    3rem 100%,
    3rem 23rem,
    0 23rem,
    0 3rem,
    3rem 3rem
  );
}
.records-heading button {
  --icon-size: 15rem;
  margin-left: auto;
  width: 38rem;
  height: 37rem;
}
.records-filters {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4rem;
  margin-bottom: 15rem;
}
.records-filters button {
  height: 38rem;
  padding-inline: 0;
  white-space: nowrap;
  font-size: 15rem;
  font-weight: 700;
}
.scores {
  min-height: 194rem;
  padding: 2rem;
  background: var(--table-paper);
  box-shadow: inset 0 0 0 2rem var(--table-border);
  clip-path: polygon(
    4rem 0,
    calc(100% - 4rem) 0,
    calc(100% - 4rem) 4rem,
    100% 4rem,
    100% calc(100% - 4rem),
    calc(100% - 4rem) calc(100% - 4rem),
    calc(100% - 4rem) 100%,
    4rem 100%,
    4rem calc(100% - 4rem),
    0 calc(100% - 4rem),
    0 4rem,
    4rem 4rem
  );
}
table {
  width: 100%;
  table-layout: fixed;
  border-spacing: 0;
  font-size: 16rem;
  font-weight: 700;
  line-height: 1;
}
col:first-child {
  width: 13.33%;
}
col:nth-child(2) {
  width: 21.48%;
}
col:nth-child(3) {
  width: 24.81%;
}
th {
  background: var(--table-heading);
  height: 34rem;
  color: var(--muted);
  padding: 0;
  font-size: 14rem;
}
td {
  height: 39rem;
  padding: 0;
}
tbody tr:first-child {
  background: var(--table-first);
}
tbody tr:first-child .duration {
  color: var(--success);
}
tbody tr + tr {
  background: linear-gradient(var(--table-rule), var(--table-rule)) center top /
    calc(100% - 16rem) 1rem no-repeat;
}
.duration > *,
.rank {
  vertical-align: middle;
}
.rank {
  display: inline-grid;
  place-items: center;
  color: var(--muted);
}
.rank > * {
  grid-area: 1 / 1;
}
.medal-art {
  width: 24rem;
  height: 29rem;
}
.medal {
  color: #273550;
}
.medal > :last-child {
  transform: translateY(-2.5rem);
}
small {
  display: block;
  margin-top: 3rem;
  color: var(--muted);
  font-size: 12rem;
  font-weight: 600;
  white-space: pre;
}
time,
p {
  font-size: 14rem;
  font-weight: 550;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
@container (width < 520rem) {
  time {
    font-size: 13rem;
  }
  time span {
    display: block;
    color: var(--ink);
    margin-bottom: 4rem;
    font-size: 14rem;
    font-weight: 600;
  }
}
.records-empty {
  --icon-size: 54rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 30rem;
  font-size: 15rem;
  font-weight: 550;
  color: var(--muted);
  line-height: 1;
}
.records-empty strong {
  margin: 15rem 0 17rem;
  color: var(--ink);
  font-size: 19rem;
  font-weight: 750;
}
p {
  margin: 0;
  padding: 14rem 0 18rem;
  line-height: 20rem;
}
</style>
