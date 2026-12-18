<template>
  <div class="flex flex-col gap-5 p-5 sm:p-6">
    <div>
      <h3
        class="text-[20px] leading-tight font-semibold tracking-[-0.02em] text-balance text-neutral-950"
      >
        {{ t("blockstream.layout.title") }}
      </h3>
      <p class="mt-2 text-[14px] leading-relaxed text-pretty text-neutral-600">
        {{ t("blockstream.layout.lead") }}
      </p>
    </div>
    <div class="grid gap-3">
      <button
        v-for="option in OPTIONS"
        :key="option"
        type="button"
        class="flex cursor-pointer items-start gap-3.5 rounded-2xl bg-white p-4 text-left shadow-border transition-[box-shadow,scale] duration-150 ease-out hover:shadow-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:active:scale-[0.98]"
        @click="store.blockstream.layout = option"
      >
        <span
          class="grid size-11 shrink-0 place-items-center rounded-xl bg-neutral-950 text-white"
          aria-hidden="true"
        >
          <svg
            v-if="option === 'mobile'"
            viewBox="0 0 24 24"
            class="size-6"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
          >
            <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
            <path d="M10.5 18.5h3" stroke-linecap="round" />
          </svg>
          <svg
            v-else
            viewBox="0 0 24 24"
            class="size-6"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
          >
            <rect x="2.5" y="4" width="19" height="12.5" rx="1.8" />
            <path d="M8 20h8M12 16.5V20" stroke-linecap="round" />
          </svg>
        </span>
        <span class="min-w-0 flex-1">
          <span
            class="block text-[15px] font-semibold tracking-[-0.01em] text-neutral-950"
            >{{ t(`blockstream.layout.${option}`) }}</span
          >
          <span
            class="mt-0.5 block text-[13px] leading-snug text-pretty text-neutral-600"
            >{{ t(`blockstream.layout.${option}Hint`) }}</span
          >
        </span>
      </button>
    </div>
    <p class="text-[12px] leading-relaxed text-neutral-500">
      {{ t("blockstream.layout.later") }}
    </p>
  </div>
</template>

<script setup lang="ts">
/** On a large screen, the Blockstream App asks how to run: phone or computer. */
const OPTIONS = ["mobile", "desktop"] as const;
const { t } = useI18n();
const playground = usePlaygroundStore();
const store = computed(() => playground.value);
</script>
