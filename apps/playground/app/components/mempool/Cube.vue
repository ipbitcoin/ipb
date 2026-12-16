<template>
  <!-- A block drawn as a cube: front face, a skewed top face and a side
       face. `mirrored` turns the depth to the right, for the blocks on the
       left of the divider. With `fill`, the front face is dark and the fee
       colour rises from the bottom as far as the block is full. -->
  <span
    class="relative block size-27 @2xl:size-30"
    :style="{ background: front }"
  >
    <span
      aria-hidden="true"
      :class="[
        'absolute bottom-full left-0 h-3 w-full origin-bottom transition-[background-color] duration-300',
        mirrored ? '-skew-x-45' : 'skew-x-45',
      ]"
      :style="{ background: top }"
    />
    <span
      aria-hidden="true"
      :class="[
        'absolute top-0 h-full w-3 overflow-hidden',
        mirrored
          ? 'left-full origin-left -skew-y-45'
          : 'right-full origin-right skew-y-45',
      ]"
      :style="{ background: fill === undefined ? colors.side : EMPTY.side }"
    >
      <span
        v-if="fill !== undefined"
        class="absolute inset-0 origin-bottom transition-transform duration-300 ease-out motion-reduce:transition-none"
        :style="{ background: colors.side, transform: `scaleY(${fill})` }"
      />
    </span>
    <span
      v-if="fill !== undefined"
      aria-hidden="true"
      class="absolute inset-0 origin-bottom transition-transform duration-300 ease-out motion-reduce:transition-none"
      :style="{ background: colors.face, transform: `scaleY(${fill})` }"
    />
    <span
      class="relative flex h-full flex-col items-center justify-center gap-px px-1 text-center leading-tight text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]"
    >
      <slot />
    </span>
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{
  colors: { face: string; top: string; side: string };
  fill?: number;
  mirrored?: boolean;
}>();

/** The empty part of a projected block. */
const EMPTY = { face: "#283058", side: "#1d2344", top: "#38416f" };

const front = computed(() =>
  props.fill === undefined ? props.colors.face : EMPTY.face
);
const top = computed(() =>
  props.fill === undefined || props.fill >= 0.97 ? props.colors.top : EMPTY.top
);
</script>
