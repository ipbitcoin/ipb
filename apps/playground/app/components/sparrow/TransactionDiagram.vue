<template>
  <!--
    Sparrow's transaction diagram: the coins spent on the left, joined in
    the transaction, paying out to the right with the change and the fee.
  -->
  <div ref="box" class="relative w-full" :style="{ height: `${height}px` }">
    <svg
      v-if="width > 0"
      class="absolute inset-0"
      :width="width"
      :height="height"
      aria-hidden="true"
    >
      <path
        v-for="(row, index) in left"
        :key="`in-${index}`"
        :d="curve(SIDE, row.y, center.x - HUB, center.y)"
        fill="none"
        stroke="#9a9a9a"
        stroke-width="1"
      />
      <path
        v-for="(row, index) in right"
        :key="`out-${index}`"
        :d="curve(center.x + HUB, center.y, width - SIDE, row.y)"
        fill="none"
        :stroke="row.kind === 'fee' ? '#c4c4c4' : '#9a9a9a'"
        :stroke-dasharray="row.kind === 'fee' ? '3 3' : undefined"
        stroke-width="1"
      />
      <rect
        :x="center.x - HUB"
        :y="center.y - 22"
        :width="HUB * 2"
        height="44"
        rx="4"
        fill="#fff"
        stroke="#9a9a9a"
      />
    </svg>
    <div
      class="absolute grid place-items-center text-[#6b6b6b]"
      :style="{
        left: `${center.x - HUB}px`,
        top: `${center.y - 22}px`,
        width: `${HUB * 2}px`,
        height: '44px',
      }"
      title="Transaction"
    >
      <SparrowIcon name="exchange" class="text-[18px]" />
    </div>
    <ul
      class="absolute top-0 left-0"
      :style="{ width: `${SIDE}px` }"
      aria-label="Inputs"
    >
      <li
        v-for="(row, index) in left"
        :key="`in-${index}`"
        class="absolute right-0 left-0 flex -translate-y-1/2 items-center justify-end gap-1.5 pr-2 text-right"
        :style="{ top: `${row.y}px` }"
      >
        <span class="min-w-0 truncate" :title="row.title">{{ row.label }}</span>
        <span
          v-if="row.amount"
          class="sp-mono shrink-0 text-[12px] text-[#6b6b6b]"
        >
          {{ row.amount }}
        </span>
      </li>
    </ul>
    <ul
      class="absolute top-0 right-0"
      :style="{ width: `${SIDE}px` }"
      aria-label="Outputs"
    >
      <li
        v-for="(row, index) in right"
        :key="`out-${index}`"
        class="absolute right-0 left-0 flex -translate-y-1/2 items-center gap-1.5 pl-2"
        :style="{ top: `${row.y}px` }"
      >
        <SparrowIcon
          :name="ICONS[row.kind]"
          class="shrink-0 text-[11px]"
          :class="row.kind === 'fee' ? 'text-[#9a9a9a]' : 'text-[#6b6b6b]'"
        />
        <span class="min-w-0 truncate" :title="row.title">{{ row.label }}</span>
        <span
          v-if="row.amount"
          class="sp-mono shrink-0 text-[12px] text-[#6b6b6b]"
        >
          {{ row.amount }}
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { SparrowGlyph } from "~/utils/sparrowGlyphs";

interface DiagramInput {
  label: string;
  title: string;
  value: number;
}

interface DiagramOutput {
  label: string;
  title: string;
  value: number;
  kind: "payment" | "change" | "consolidation" | "fee";
}

const props = defineProps<{
  inputs: DiagramInput[];
  outputs: DiagramOutput[];
  unit: "btc" | "sats";
}>();

const { withUnit } = useSparrowFormat();

const ICONS: Record<DiagramOutput["kind"], SparrowGlyph> = {
  change: "coins",
  consolidation: "arrow-down",
  fee: "tag",
  payment: "send",
};

/** Above this many, the rest fold into one "+ N more" row. */
const MAX_ROWS = 5;
const ROW = 30;
const HUB = 22;
const SIDE = 280;

const box = useTemplateRef<HTMLDivElement>("box");
const width = ref(0);
const observer = new ResizeObserver((entries) => {
  width.value = Math.floor(entries[0]?.contentRect.width ?? 0);
});
onMounted(() => {
  if (box.value) {
    observer.observe(box.value);
  }
});
onBeforeUnmount(() => observer.disconnect());

function fold<Row extends { value: number; label: string; title: string }>(
  rows: Row[],
  rest: (hidden: Row[]) => Row
): Row[] {
  if (rows.length <= MAX_ROWS) {
    return rows;
  }
  const hidden = rows.slice(MAX_ROWS - 1);
  return [...rows.slice(0, MAX_ROWS - 1), rest(hidden)];
}

const shownInputs = computed(() =>
  fold(
    props.inputs,
    (hidden): DiagramInput => ({
      label: `+ ${hidden.length} more inputs`,
      title: hidden.map((row) => row.title).join("\n"),
      value: hidden.reduce((sum, row) => sum + row.value, 0),
    })
  )
);

const shownOutputs = computed(() =>
  fold(
    props.outputs,
    (hidden): DiagramOutput => ({
      kind: "payment",
      label: `+ ${hidden.length} more outputs`,
      title: hidden.map((row) => row.title).join("\n"),
      value: hidden.reduce((sum, row) => sum + row.value, 0),
    })
  )
);

const height = computed(
  () =>
    Math.max(shownInputs.value.length, shownOutputs.value.length, 2) * ROW + 20
);

function spread(count: number) {
  const top = (height.value - count * ROW) / 2 + ROW / 2;
  return Array.from({ length: count }, (_, index) => top + index * ROW);
}

const left = computed(() => {
  const ys = spread(shownInputs.value.length);
  return shownInputs.value.map((row, index) => ({
    amount: withUnit(row.value, props.unit),
    label: row.label,
    title: row.title,
    y: ys[index] ?? 0,
  }));
});

const right = computed(() => {
  const ys = spread(shownOutputs.value.length);
  return shownOutputs.value.map((row, index) => ({
    amount: withUnit(row.value, props.unit),
    kind: row.kind,
    label: row.label,
    title: row.title,
    y: ys[index] ?? 0,
  }));
});

const center = computed(() => ({ x: width.value / 2, y: height.value / 2 }));

function curve(x1: number, y1: number, x2: number, y2: number) {
  const mid = (x1 + x2) / 2;
  return `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`;
}
</script>
