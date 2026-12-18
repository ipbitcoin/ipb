<template>
  <p
    class="font-mono leading-[1.55] tracking-[0.02em]"
    :class="[light ? 'text-[#0A0A0A]' : 'text-white', centered && 'mx-auto']"
    :aria-label="address"
  >
    <span class="grid w-fit grid-cols-4 gap-x-3" aria-hidden="true">
      <span
        v-for="(group, index) in groups"
        :key="index"
        :class="
          highlighted(index) && (light ? 'text-[#0083b3]' : 'text-[#00BCFF]')
        "
        >{{ group }}</span
      >
    </span>
  </p>
</template>

<script setup lang="ts">
import { addressGroups } from "~/utils/blockstream";

/**
 * An address in groups of four, four to a line, with the first two and
 * last two groups in cyan: the parts people compare.
 */
const props = withDefaults(
  defineProps<{ address: string; light?: boolean; centered?: boolean }>(),
  { centered: false, light: false }
);
const groups = computed(() => addressGroups(props.address));

function highlighted(index: number): boolean {
  return index < 2 || index >= groups.value.length - 2;
}
</script>
