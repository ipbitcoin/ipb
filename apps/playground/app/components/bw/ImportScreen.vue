<template>
  <div class="flex h-full flex-col">
    <BwHeader :title="t('bw.import.title')" />
    <form
      class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2 pb-6"
      @submit.prevent="importWallet"
    >
      <div
        class="mb-4 flex gap-2.5 rounded-lg border border-bw-out/25 bg-[#fff5f5] p-3 text-[13px] leading-snug text-[#8c1020]"
      >
        <BwIcon name="info" class="mt-px size-4 shrink-0" />
        <p>{{ t("bw.import.warning") }}</p>
      </div>

      <label for="bw-import" class="text-[15px] leading-relaxed text-bw-muted">
        {{ t("bw.import.body") }}
      </label>
      <textarea
        id="bw-import"
        v-model="phrase"
        rows="5"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        class="mt-4 resize-none rounded-md border border-bw-border bg-bw-field p-3 text-[16px] text-bw-navy outline-none focus:border-bw-link"
        :aria-invalid="showError ? 'true' : undefined"
        aria-describedby="bw-import-hint"
      />
      <p
        id="bw-import-hint"
        class="mt-2 min-h-5 text-[13px]"
        :class="showError ? 'text-bw-out' : 'text-bw-gray'"
      >
        {{
          showError
            ? t("bw.import.invalid")
            : t("bw.import.words", { count: wordCount })
        }}
      </p>

      <div class="mt-auto flex flex-col gap-3 pt-6">
        <BwButton type="submit" :disabled="!valid">{{
          t("bw.import.action")
        }}</BwButton>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { isValidMnemonic, normalizeMnemonic } from "~/utils/wallet";

const { t } = useI18n();
const store = usePlaygroundStore();
const { reset } = useBlueWallet();
const phrase = ref("");

const wordCount = computed(() => {
  const normalized = normalizeMnemonic(phrase.value);
  return normalized ? normalized.split(" ").length : 0;
});
const valid = computed(() => isValidMnemonic(phrase.value));
const showError = computed(
  () => (wordCount.value === 12 || wordCount.value === 24) && !valid.value
);

function importWallet() {
  if (!valid.value) {
    return;
  }
  const mnemonic = normalizeMnemonic(phrase.value);
  const existing = store.value.wallets.find(
    (wallet) => wallet.mnemonic === mnemonic
  );
  if (existing) {
    reset({ name: "wallet", walletId: existing.id });
    return;
  }
  const id = crypto.randomUUID();
  store.value.wallets = [
    ...store.value.wallets,
    {
      changeUsed: 0,
      createdAt: Date.now(),
      frozen: [],
      id,
      label: t("bw.import.defaultName"),
      memos: {},
      mnemonic,
      receiveUsed: 0,
    },
  ];
  reset({ name: "wallet", walletId: id });
}
</script>
