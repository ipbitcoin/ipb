<template>
  <div class="flex h-full flex-col">
    <BwHeader
      :title="fresh ? t('bw.backup.createdTitle') : t('bw.backup.title')"
      :back="!fresh"
    />
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2 pb-6">
      <p class="text-[15px] leading-relaxed text-bw-muted">
        {{ t("bw.backup.body") }}
      </p>
      <ol class="mt-5 flex flex-wrap gap-2">
        <li
          v-for="(word, index) in words"
          :key="index"
          class="rounded-md bg-bw-light px-2.5 py-1.5 text-[16px] font-semibold"
        >
          <span class="text-bw-gray tabular-nums">{{ index + 1 }}.</span>
          {{ word }}
        </li>
      </ol>
      <p
        class="mt-5 rounded-lg bg-bw-change-bg p-3 text-[13px] leading-snug text-[#8a4b16]"
      >
        {{ t("bw.backup.playground") }}
      </p>
      <div class="mt-auto pt-6">
        <BwButton @click="done">{{ t("bw.backup.done") }}</BwButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ walletId: string; fresh: boolean }>();
const { t } = useI18n();
const store = usePlaygroundStore();
const { pop, reset } = useBlueWallet();

const words = computed(
  () =>
    store.value.wallets
      .find((wallet) => wallet.id === props.walletId)
      ?.mnemonic.split(" ") ?? []
);

function done() {
  if (props.fresh) {
    reset({ name: "wallet", walletId: props.walletId });
  } else {
    pop();
  }
}
</script>
