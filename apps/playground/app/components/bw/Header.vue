<template>
  <header
    class="flex h-11 shrink-0 items-center gap-1 px-1.5"
    :class="inverse ? 'text-white' : 'text-bw-navy'"
  >
    <div class="flex w-12 shrink-0 justify-start">
      <button
        v-if="back"
        type="button"
        class="flex h-10 min-w-10 cursor-pointer items-center rounded-full pr-2 transition-opacity duration-100 focus-visible:outline-2 focus-visible:outline-bw-link active:opacity-50"
        :aria-label="t('bw.common.back')"
        @click="pop"
      >
        <BwIcon name="back" class="size-7" />
      </button>
    </div>
    <h1
      tabindex="-1"
      class="min-w-0 flex-1 truncate text-center text-[17px] font-semibold outline-none"
    >
      {{ title }}
    </h1>
    <div class="flex w-12 shrink-0 justify-end">
      <slot name="right" />
    </div>
  </header>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{ title?: string; back?: boolean; inverse?: boolean }>(),
  { back: true, inverse: false, title: "" }
);

const { t } = useI18n();
const { pop } = useBlueWallet();
</script>
