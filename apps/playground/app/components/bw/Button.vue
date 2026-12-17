<template>
  <button
    :type="type"
    :disabled="disabled || loading"
    class="relative flex h-[50px] w-full cursor-pointer items-center justify-center rounded-full px-6 text-[16px] font-semibold transition-[background-color,color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bw-link disabled:cursor-not-allowed motion-safe:active:not-disabled:scale-[0.98]"
    :class="
      variant === 'danger'
        ? 'bg-bw-out-bg text-bw-out hover:bg-[#f4c4c4] disabled:opacity-50'
        : 'bg-bw-button text-bw-navy hover:bg-bw-button-hover disabled:bg-bw-light disabled:text-bw-gray'
    "
    :aria-busy="loading ? 'true' : undefined"
  >
    <span :class="loading ? 'opacity-0' : ''"><slot /></span>
    <span
      v-if="loading"
      aria-hidden="true"
      class="absolute size-5 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    disabled?: boolean;
    loading?: boolean;
    type?: "button" | "submit";
    variant?: "primary" | "danger";
  }>(),
  { disabled: false, loading: false, type: "button", variant: "primary" }
);
</script>
