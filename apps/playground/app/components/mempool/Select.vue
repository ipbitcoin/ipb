<template>
  <SelectRoot v-model="model">
    <SelectTrigger
      :id="id"
      class="group inline-flex h-9 min-w-30 cursor-pointer items-center justify-between gap-3 rounded-md border border-(--mp-line) bg-(--mp-bg) pr-2.5 pl-3 text-sm text-(--mp-text) outline-none transition-colors duration-150 hover:border-(--mp-muted)/60 focus-visible:border-(--mp-link) data-[state=open]:border-(--mp-link)"
    >
      <SelectValue />
      <SelectIcon as-child>
        <svg
          viewBox="0 0 16 16"
          class="size-3.5 shrink-0 text-(--mp-muted) transition-transform duration-200 ease-out group-data-[state=open]:rotate-180"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </SelectIcon>
    </SelectTrigger>
    <!-- Kept inside the window, so the explorer's colours still apply. -->
    <SelectPortal disabled>
      <SelectContent
        position="popper"
        :side-offset="6"
        class="mp-select z-50 min-w-(--reka-select-trigger-width) overflow-hidden rounded-lg border border-(--mp-line) bg-(--mp-card) p-1 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.6)]"
      >
        <SelectViewport>
          <SelectItem
            v-for="option in options"
            :key="option.value"
            :value="option.value"
            class="relative flex h-8 cursor-pointer items-center rounded-md pr-8 pl-2.5 text-sm text-(--mp-text) outline-none select-none data-highlighted:bg-(--mp-raised)"
          >
            <SelectItemText>{{ option.label }}</SelectItemText>
            <SelectItemIndicator
              class="absolute right-2.5 inline-flex text-(--mp-link)"
            >
              <svg
                viewBox="0 0 16 16"
                class="size-3.5"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m3.5 8.5 3 3 6-7" />
              </svg>
            </SelectItemIndicator>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>

<script setup lang="ts">
defineProps<{ id: string; options: { value: string; label: string }[] }>();
const model = defineModel<string>({ required: true });
</script>

<style>
.mp-select {
  transform-origin: var(--reka-select-content-transform-origin);
}

.mp-select[data-state="open"] {
  animation: mp-select-in 150ms cubic-bezier(0.23, 1, 0.32, 1);
}

@keyframes mp-select-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mp-select[data-state="open"] {
    animation-name: mp-select-fade;
  }

  @keyframes mp-select-fade {
    from {
      opacity: 0;
    }
  }
}
</style>
