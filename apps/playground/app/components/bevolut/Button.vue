<template>
  <button
    :type="type"
    :disabled="disabled"
    :aria-disabled="loading ? 'true' : undefined"
    :aria-busy="loading ? 'true' : undefined"
    class="relative flex h-[52px] min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full px-5 text-[16px] tracking-[-0.01em] transition-[background-color,color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bv-link disabled:cursor-not-allowed aria-disabled:cursor-default motion-safe:active:not-disabled:scale-[0.97]"
    :class="disabled ? 'bg-bv-raised text-white/45' : VARIANTS[variant]"
  >
    <span
      class="flex min-w-0 items-center gap-2"
      :class="loading ? 'opacity-0' : ''"
    >
      <slot />
    </span>
    <span
      v-if="loading"
      aria-hidden="true"
      class="absolute size-5 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  </button>
</template>

<script setup lang="ts">
/** While loading it keeps the focus, so Escape and Tab still work around it. */
withDefaults(
  defineProps<{
    disabled?: boolean;
    loading?: boolean;
    type?: "button" | "submit";
    variant?: "primary" | "white" | "grey";
  }>(),
  { disabled: false, loading: false, type: "button", variant: "primary" }
);

const VARIANTS = {
  grey: "bg-bv-raised text-white hover:bg-[#3e3e42]",
  primary: "bg-bv-blue text-white hover:bg-[#4a5bea]",
  white: "bg-white text-black hover:bg-[#e4e4ea]",
};
</script>
