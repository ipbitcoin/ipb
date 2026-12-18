<template>
  <!-- The wallet balance over time, as Sparrow's line under its tables. -->
  <div ref="box" class="relative" role="img" :aria-label="summary">
    <svg
      v-if="width > 0"
      :width="width"
      :height="height"
      class="block overflow-visible"
      aria-hidden="true"
    >
      <g class="text-[10px]" fill="#6b6b6b">
        <template v-for="(tick, index) in ticks" :key="index">
          <line
            :x1="LEFT"
            :x2="width - RIGHT"
            :y1="tick.y"
            :y2="tick.y"
            stroke="#e3e3e3"
          />
          <text :x="LEFT - 6" :y="tick.y + 3" text-anchor="end">
            {{ tick.label }}
          </text>
        </template>
      </g>
      <line
        :x1="LEFT"
        :x2="LEFT"
        :y1="TOP"
        :y2="height - BOTTOM"
        stroke="#b5b5b5"
      />
      <line
        :x1="LEFT"
        :x2="width - RIGHT"
        :y1="height - BOTTOM"
        :y2="height - BOTTOM"
        stroke="#b5b5b5"
      />
      <path
        v-if="path"
        :d="path"
        fill="none"
        stroke="rgb(105 108 119 / 0.6)"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- The selected transaction, as a line down from its balance. -->
      <line
        v-if="marker"
        :x1="marker.x"
        :x2="marker.x"
        :y1="marker.y"
        :y2="height - BOTTOM"
        stroke="rgb(30 136 207 / 0.6)"
        stroke-width="2"
      />
    </svg>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  points: { time: number; balance: number; txid: string }[];
  selected: string | null;
  unit: "btc" | "sats";
}>();

const { amount } = useSparrowFormat();

const LEFT = 78;
const RIGHT = 10;
const TOP = 8;
const BOTTOM = 8;

const box = useTemplateRef<HTMLDivElement>("box");
const width = ref(0);
const height = ref(0);
const observer = new ResizeObserver((entries) => {
  const rect = entries[0]?.contentRect;
  if (rect) {
    width.value = Math.floor(rect.width);
    height.value = Math.floor(rect.height);
  }
});
onMounted(() => {
  if (box.value) {
    observer.observe(box.value);
  }
});
onBeforeUnmount(() => observer.disconnect());

const range = computed(() => {
  const times = props.points.map((point) => point.time);
  const values = props.points.map((point) => point.balance);
  const now = Date.now();
  const start = Math.min(...times, now);
  return {
    end: Math.max(now, start + 1),
    max: Math.max(...values, 1),
    start,
  };
});

function x(time: number) {
  const { end, start } = range.value;
  return LEFT + ((time - start) / (end - start)) * (width.value - LEFT - RIGHT);
}

function y(value: number) {
  const plot = height.value - TOP - BOTTOM;
  return TOP + plot - (value / range.value.max) * plot;
}

/** A step line: the balance holds until the next transaction. */
const path = computed(() => {
  if (props.points.length === 0) {
    return "";
  }
  let line = "";
  let last = 0;
  for (const [index, point] of props.points.entries()) {
    line +=
      index === 0
        ? `M${x(point.time)},${y(0)} V${y(point.balance)}`
        : ` H${x(point.time)} V${y(point.balance)}`;
    last = point.balance;
  }
  return `${line} H${x(range.value.end)} V${y(last)}`;
});

const marker = computed(() => {
  const point = props.points.find((entry) => entry.txid === props.selected);
  return point ? { x: x(point.time), y: y(point.balance) } : null;
});

const ticks = computed(() =>
  (props.points.length > 0 ? [0, 0.5, 1] : []).map((share) => {
    const value = Math.round(range.value.max * share);
    return { label: amount(value, props.unit), value, y: y(value) };
  })
);

const summary = computed(() =>
  props.points.length > 0
    ? `Balance chart, ${props.points.length} transactions`
    : "Balance chart, no transactions"
);
</script>
