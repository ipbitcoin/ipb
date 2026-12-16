<template>
  <div class="flex h-full flex-col">
    <BwHeader :title="t('bw.add.title')" />
    <form
      class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-4 pb-6"
      @submit.prevent="create"
    >
      <label for="bw-wallet-name" class="text-[15px] font-semibold">
        {{ t("bw.add.name") }}
      </label>
      <input
        id="bw-wallet-name"
        v-model="label"
        maxlength="40"
        autocomplete="off"
        :placeholder="t('bw.add.namePlaceholder')"
        class="mt-2 h-11 rounded-md border border-bw-border bg-bw-field px-3 text-[16px] text-bw-navy outline-none placeholder:text-bw-gray focus:border-bw-link"
      />

      <p class="mt-6 text-[15px] font-semibold">{{ t("bw.add.type") }}</p>
      <div
        class="mt-2 grid grid-cols-3 gap-2"
        role="radiogroup"
        :aria-label="t('bw.add.type')"
      >
        <button
          type="button"
          role="radio"
          aria-checked="true"
          class="flex cursor-pointer flex-col items-start gap-1 rounded-lg border-2 border-[#68bbe1] bg-[#ecf9ff] p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bw-link"
        >
          <span class="text-[15px] font-bold">Bitcoin</span>
          <span class="text-[12px] leading-tight text-bw-muted">{{
            t("bw.add.bitcoin")
          }}</span>
        </button>
        <div
          v-for="kind in OTHER_KINDS"
          :key="kind.name"
          role="radio"
          aria-checked="false"
          aria-disabled="true"
          class="flex flex-col items-start gap-1 rounded-lg border-2 border-transparent bg-bw-field p-3 opacity-55"
        >
          <span class="flex items-center gap-1 text-[15px] font-bold">
            <BwIcon :name="kind.icon" class="size-4" />{{ kind.name }}
          </span>
          <span class="text-[12px] leading-tight text-bw-muted">{{
            t("bw.add.soon")
          }}</span>
        </div>
      </div>

      <div class="mt-auto flex flex-col items-center gap-4 pt-8">
        <BwButton type="submit" :loading="creating">{{
          t("bw.add.create")
        }}</BwButton>
        <button
          type="button"
          class="cursor-pointer rounded px-2 py-1 text-[15px] font-semibold text-bw-blue focus-visible:outline-2 focus-visible:outline-bw-link"
          @click="replace({ name: 'import' })"
        >
          {{ t("bw.add.import") }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { newMnemonic } from "~/utils/wallet";

const OTHER_KINDS = [
  { icon: "bolt", name: "Lightning" },
  { icon: "vault", name: "Vault" },
] as const;

const { t } = useI18n();
const store = usePlaygroundStore();
const { replace } = useBlueWallet();
const label = ref("");
const creating = ref(false);

function addWallet() {
  const id = crypto.randomUUID();
  store.value.wallets = [
    ...store.value.wallets,
    {
      changeUsed: 0,
      createdAt: Date.now(),
      frozen: [],
      id,
      label: label.value.trim() || t("bw.add.defaultName"),
      memos: {},
      mnemonic: newMnemonic(),
      receiveUsed: 0,
    },
  ];
  replace({ fresh: true, name: "backup", walletId: id });
}

function create() {
  creating.value = true;
  // Let the spinner paint: generating the seed blocks for a moment.
  setTimeout(addWallet, 30);
}
</script>
