<template>
  <span class="inline-flex shrink-0">
    <button
      type="button"
      class="inline-flex size-7 items-center justify-center rounded-md text-(--mp-muted) transition-colors duration-150 hover:bg-white/10 hover:text-(--mp-text)"
      :aria-label="copied ? t('mp.copied') : label || t('mp.copy')"
      :title="copied ? t('mp.copied') : label || t('mp.copy')"
      @click="copy"
    >
      <svg
        v-if="copied"
        class="size-4 text-(--mp-green)"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      <svg
        v-else
        class="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15V6a2 2 0 0 1 2-2h9" />
      </svg>
    </button>
    <span class="sr-only" aria-live="polite">{{
      copied ? t("mp.copied") : ""
    }}</span>
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{ value: string; label?: string }>();

const { t } = useI18n();
const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.value);
  } catch {
    return;
  }
  copied.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    copied.value = false;
  }, 1500);
}

onBeforeUnmount(() => clearTimeout(timer));
</script>
