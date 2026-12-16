<template>
  <div v-if="wallet" class="flex h-full flex-col">
    <BwHeader :title="t('bw.addresses.title')" />
    <div
      class="flex gap-2 px-5 pb-3"
      role="tablist"
      :aria-label="t('bw.addresses.title')"
    >
      <button
        v-for="tab in TABS"
        :key="tab"
        type="button"
        role="tab"
        :aria-selected="chain === tab"
        class="cursor-pointer rounded-full px-4 py-1.5 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-bw-link"
        :class="
          chain === tab ? 'bg-bw-navy text-white' : 'bg-bw-light text-bw-navy'
        "
        @click="chain = tab"
      >
        {{ tab === 0 ? t("bw.addresses.receive") : t("bw.addresses.change") }}
      </button>
    </div>
    <ul class="min-h-0 flex-1 overflow-y-auto border-t border-bw-border">
      <li
        v-for="entry in visible"
        :key="entry.address"
        class="border-b border-bw-border"
      >
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-bw-field focus-visible:bg-bw-field focus-visible:outline-none"
          @click="copy(entry.address)"
        >
          <span class="w-7 shrink-0 text-[13px] text-bw-gray tabular-nums">{{
            entry.index
          }}</span>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate font-mono text-[13px]">{{
              entry.address
            }}</span>
            <span class="text-[12px] text-bw-gray">
              {{
                copiedAddress === entry.address
                  ? t("bw.common.copied")
                  : entry.used
                    ? t("bw.addresses.used")
                    : t("bw.addresses.unused")
              }}
            </span>
          </span>
          <span class="shrink-0 text-[14px] font-semibold tabular-nums">{{
            formatBtc(entry.balance)
          }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
const TABS = [0, 1] as const;
const props = defineProps<{ walletId: string }>();
const { t } = useI18n();
const { wallet: walletById } = useWallets();
const wallet = computed(() => walletById(props.walletId));
const chain = ref<0 | 1>(0);
const copiedAddress = ref("");

const visible = computed(() =>
  (wallet.value?.addresses.value ?? []).filter(
    (entry) => entry.chain === chain.value
  )
);

async function copy(address: string) {
  await navigator.clipboard.writeText(address);
  copiedAddress.value = address;
}
</script>
