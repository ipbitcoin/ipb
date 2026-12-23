<template>
  <!-- A screen above the tabs: back, title, content, and actions that stay
       at the foot. -->
  <div class="flex h-full flex-col pt-(--bv-top)">
    <header class="flex h-14 shrink-0 items-center gap-3 px-4">
      <BevolutRoundButton
        :icon="closes ? 'close' : 'back'"
        :label="t(closes ? 'bevolut.common.close' : 'bevolut.common.back')"
        :disabled="busy"
        @click="emit('back')"
      />
      <slot name="actions" />
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-6">
      <h1
        tabindex="-1"
        class="text-[28px] leading-[1.15] font-bold tracking-[-0.02em] text-balance outline-none"
      >
        {{ title }}
      </h1>
      <p
        v-if="lead"
        class="mt-2 text-[15px] leading-snug text-pretty text-bv-muted"
      >
        {{ lead }}
      </p>
      <slot />
    </div>
    <footer
      v-if="$slots.footer"
      class="flex shrink-0 flex-col gap-2.5 px-4 pt-3 pb-[calc(var(--phone-bottom,0px)+16px)]"
    >
      <slot name="footer" />
    </footer>
    <div v-else class="h-(--phone-bottom,0px) shrink-0" />
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    lead?: string;
    closes?: boolean;
    /**
     * A request is under way. Leaving now and coming back would offer to
     * send it a second time.
     */
    busy?: boolean;
  }>(),
  { busy: false, closes: false, lead: "" }
);
const emit = defineEmits<{ back: [] }>();
const { t } = useI18n();
</script>
