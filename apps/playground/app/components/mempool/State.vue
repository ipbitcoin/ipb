<template>
  <!-- Loading, not found and error states for a page or a card. -->
  <div
    class="flex flex-col items-center gap-3 rounded-lg bg-(--mp-card) px-6 py-12 text-center"
    :role="kind === 'error' ? 'alert' : undefined"
    :aria-busy="kind === 'loading' ? 'true' : undefined"
  >
    <span
      v-if="kind === 'loading'"
      class="size-7 animate-spin rounded-full border-2 border-white/15 border-t-(--mp-link) motion-reduce:animate-none"
      aria-hidden="true"
    />
    <p class="text-lg font-semibold text-(--mp-text)">
      {{ title || t("mp.loading") }}
    </p>
    <p v-if="text" class="max-w-md text-sm text-(--mp-muted)">{{ text }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{
  kind: "loading" | "missing" | "error";
  title?: string;
  text?: string;
}>();

const { t } = useI18n();
</script>
