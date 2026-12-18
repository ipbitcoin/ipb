<template>
  <aside
    class="flex gap-3 rounded-lg border px-4 py-3 text-[13px] leading-relaxed"
    :class="
      tone === 'warning'
        ? 'border-[#7E2A0D] bg-[#432004] text-[#fde9a6]'
        : 'border-[#004A70] bg-[#062F4A] text-[#cfeeff]'
    "
  >
    <BlockstreamIcon
      :name="tone === 'warning' ? 'warning' : 'info'"
      class="mt-0.5 size-5 shrink-0"
      :class="tone === 'warning' ? 'text-[#FDC700]' : 'text-[#00BCFF]'"
    />
    <p class="min-w-0 flex-1">
      <span class="font-semibold">{{
        t("blockstream.common.playground")
      }}</span>
      ·
      <slot />
    </p>
  </aside>
</template>

<script setup lang="ts">
/** A playground note: what the real world would add, in a sentence. */
withDefaults(defineProps<{ tone?: "info" | "warning" }>(), { tone: "info" });
const { t } = useI18n();
</script>
