<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.sent.title')" :back="false" />
    <div
      class="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto px-6 pt-6 pb-6 text-center"
    >
      <span
        class="grid size-20 place-items-center rounded-full bg-[#032E15]"
        aria-hidden="true"
      >
        <BlockstreamIcon name="checkCircle" class="size-11 text-[#05DF72]" />
      </span>
      <p class="text-[22px] font-bold" role="status">
        {{ t("blockstream.sent.body") }}
      </p>
      <p class="text-[26px] leading-tight font-bold break-all">
        {{ format.amount(amount, { always: true }) }}
      </p>
      <p class="-mt-3 text-[14px] text-white/60">
        {{ format.fiat(amount, { always: true }) }}
      </p>
      <div
        class="w-full rounded-lg border border-[#262626] bg-[#181818] px-4 py-3 text-left"
      >
        <p class="text-[13px] text-white/60">{{ t("blockstream.tx.id") }}</p>
        <div class="mt-1 flex items-start gap-2">
          <p
            class="min-w-0 flex-1 font-mono text-[12px] leading-relaxed break-all"
          >
            {{ txid }}
          </p>
          <button
            type="button"
            class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#00BCFF] transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
            :aria-label="t('blockstream.tx.copyId')"
            @click="app.copy(txid)"
          >
            <BlockstreamIcon name="copy" class="size-4" />
          </button>
        </div>
      </div>
      <div class="mt-auto flex w-full flex-col gap-2 pt-2">
        <BlockstreamButton block @click="app.closeDrawer()">{{
          t("blockstream.common.done")
        }}</BlockstreamButton>
        <BlockstreamButton
          block
          variant="outline"
          icon="arrowUpRight"
          @click="shell.openExplorer(`/tx/${txid}`)"
        >
          {{ t("blockstream.tx.explorer") }}
        </BlockstreamButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/** The computer's "Transaction sent" page, after a broadcast. */
defineProps<{ txid: string; amount: number }>();
const { t } = useI18n();
const app = useBlockstream();
const format = useBlockstreamFormat();
const shell = useShell();
</script>
