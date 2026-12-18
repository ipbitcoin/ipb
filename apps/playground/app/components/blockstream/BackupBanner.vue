<template>
  <section
    class="flex gap-3 rounded-lg border border-[#7E2A0D] bg-[#432004] p-4"
    :aria-labelledby="titleId"
  >
    <BlockstreamIcon
      name="warning"
      class="mt-0.5 size-6 shrink-0 text-[#FDC700]"
    />
    <div class="min-w-0 flex-1">
      <h2 :id="titleId" class="text-[15px] font-bold">
        {{ t("blockstream.backup.bannerTitle") }}
      </h2>
      <p class="mt-1 text-[13px] leading-relaxed text-white/75">
        {{ t("blockstream.backup.bannerBody") }}
      </p>
      <BlockstreamButton
        class="mt-3"
        size="small"
        variant="white"
        @click="app.push({ name: 'backup' })"
      >
        {{ t("blockstream.backup.now") }}
      </BlockstreamButton>
    </div>
  </section>
</template>

<script setup lang="ts">
/** The reminder a mobile wallet shows until its phrase is backed up. */
const { t } = useI18n();
const app = useBlockstream();
const titleId = useId();
</script>
