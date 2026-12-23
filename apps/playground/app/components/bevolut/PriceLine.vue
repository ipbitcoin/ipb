<template>
  <!-- A price over time as one line, which a finger or mouse can follow. -->
  <div
    class="relative"
    :class="follows ? 'cursor-crosshair touch-pan-y' : ''"
    @pointermove="follow"
    @pointerdown="follow"
    @pointerleave="picked = null"
  >
    <svg
      v-if="path"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      preserveAspectRatio="none"
      class="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <path
        :d="path"
        fill="none"
        :stroke="colour"
        stroke-width="2.25"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <template v-if="mark">
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 w-px bg-white/30"
        :style="{ left: `${mark.x}%` }"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute size-3 -translate-1/2 rounded-full ring-4 ring-white/20"
        :style="{
          backgroundColor: colour,
          left: `${mark.x}%`,
          top: `${mark.y}%`,
        }"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{ points: number[]; colour: string; follows?: boolean }>(),
  { follows: false }
);
/** The point under the finger, by its index in `points`. */
const picked = defineModel<number | null>("picked", { default: null });

const WIDTH = 390;
const HEIGHT = 100;
/** Room for the line's own width above and below. */
const MARGIN = 6;
/** As many points as draw a calm line at this size. */
const DRAWN = 72;

const places = computed(() => {
  const { points } = props;
  const low = Math.min(...points);
  const span = Math.max(...points) - low;
  return points.map((value, index) => ({
    x: (index / Math.max(1, points.length - 1)) * WIDTH,
    // A flat price sits in the middle rather than on the floor.
    y: span
      ? HEIGHT - MARGIN - ((value - low) / span) * (HEIGHT - 2 * MARGIN)
      : HEIGHT / 2,
  }));
});

/** Curves through the midpoints between points, so it has no corners. */
const path = computed(() => {
  const all = places.value;
  const last = all.at(-1);
  if (all.length < 2 || !last) {
    return "";
  }
  const step = Math.max(1, (all.length - 1) / DRAWN);
  const some: typeof all = [];
  for (let index = 0; index < all.length - 1; index += step) {
    const place = all[Math.round(index)];
    if (place) {
      some.push(place);
    }
  }
  some.push(last);
  let line = `M${some[0]?.x.toFixed(1)} ${some[0]?.y.toFixed(1)}`;
  for (let index = 1; index < some.length - 1; index += 1) {
    const here = some[index];
    const next = some[index + 1];
    if (here && next) {
      const x = (here.x + next.x) / 2;
      const y = (here.y + next.y) / 2;
      line += `Q${here.x.toFixed(1)} ${here.y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }
  return `${line}L${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
});

const mark = computed(() => {
  const place = picked.value === null ? null : places.value[picked.value];
  return place
    ? { x: (place.x / WIDTH) * 100, y: (place.y / HEIGHT) * 100 }
    : null;
});

function follow(event: PointerEvent) {
  const box = event.currentTarget;
  if (!props.follows || !(box instanceof HTMLElement)) {
    return;
  }
  const { left, width } = box.getBoundingClientRect();
  const last = props.points.length - 1;
  const index = Math.round(((event.clientX - left) / width) * last);
  picked.value = last > 0 ? Math.min(last, Math.max(0, index)) : null;
}
</script>
