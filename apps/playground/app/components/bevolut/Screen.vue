<template>
  <!-- A screen above the tabs: back, title, content, and actions that stay
       at the foot. -->
  <div class="flex h-full flex-col pt-(--bv-top)">
    <header class="relative flex h-14 shrink-0 items-center gap-3 px-4">
      <BevolutRoundButton
        :icon="closes ? 'close' : 'back'"
        :label="t(closes ? 'bevolut.common.close' : 'bevolut.common.back')"
        :disabled="busy"
        @click="emit('back')"
      />
      <!-- Where an amount is the screen's biggest thing, not its title. -->
      <div
        v-if="centered"
        class="pointer-events-none absolute inset-x-16 text-center"
      >
        <h1
          tabindex="-1"
          class="truncate text-[16px] leading-5 tracking-[-0.01em] outline-none"
        >
          {{ title }}
        </h1>
        <p
          v-if="lead"
          class="truncate text-[14px] leading-[18px] text-bv-muted"
        >
          {{ lead }}
        </p>
      </div>
      <slot name="actions" />
    </header>
    <div ref="body" class="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-6">
      <template v-if="!centered">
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
      </template>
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
    centered?: boolean;
    /**
     * A request is under way. Leaving now and coming back would offer to
     * send it a second time.
     */
    busy?: boolean;
  }>(),
  { busy: false, centered: false, closes: false, lead: "" }
);
const emit = defineEmits<{ back: [] }>();
const { t } = useI18n();
const body = useTemplateRef<HTMLElement>("body");
useBevolutScroll(body);
</script>
