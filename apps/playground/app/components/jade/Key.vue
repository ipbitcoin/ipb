<template>
  <div
    class="flex min-w-0 items-center overflow-hidden"
    :class="align === 'left' ? 'justify-start' : 'justify-center'"
    :style="{
      backgroundColor: selected ? highlight : '#000',
      borderColor: '#212021',
      borderStyle: 'solid',
      borderWidth: widths,
    }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * A Jade button: a black rectangle with 1px grey borders on some sides,
 * filled with the highlight colour when it is the selected one.
 */
const props = withDefaults(
  defineProps<{
    selected?: boolean;
    /** Sides with a grey border: any of "t", "r", "b", "l". */
    borders?: string;
    highlight: string;
    align?: "center" | "left";
  }>(),
  { align: "center", borders: "", selected: false }
);

const widths = computed(() =>
  ["t", "r", "b", "l"]
    .map((side) => (props.borders.includes(side) ? "1px" : "0"))
    .join(" ")
);
</script>
