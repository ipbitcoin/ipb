<template>
  <div class="flex flex-col gap-2">
    <label :for="inputId" class="text-[13px] font-medium text-neutral-950">{{
      label
    }}</label>
    <div
      class="flex items-center rounded-xl bg-white shadow-border transition-shadow duration-150 ease-out focus-within:shadow-[0_0_0_1px_var(--color-brand),0_0_0_4px_oklch(0.77_0.17_65/0.18)]"
      :class="error ? 'shadow-[0_0_0_1px_var(--color-red-600)]' : ''"
    >
      <input
        :id="inputId"
        v-model="model"
        type="text"
        inputmode="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="bc1q…"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        :disabled="disabled"
        class="min-w-0 flex-1 bg-transparent px-3.5 py-3 font-mono text-[13px] text-neutral-950 outline-none placeholder:text-neutral-400 disabled:opacity-60"
      />
      <button
        v-if="model && !disabled"
        type="button"
        class="mr-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-neutral-400 transition-colors duration-100 hover:bg-black/5 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand"
        :aria-label="t('shell.clear')"
        @click="model = ''"
      >
        <IconClose class="size-3.5" />
      </button>
    </div>
    <p v-if="error" :id="errorId" class="text-[13px] text-red-700">
      {{ error }}
    </p>
    <div v-if="wallets.length && !disabled" class="flex flex-wrap gap-1.5">
      <button
        v-for="option in wallets"
        :key="option.id"
        type="button"
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-black/4 py-1 pr-3 pl-1 text-[12px] font-medium text-neutral-700 transition-[background-color,scale] duration-150 ease-out hover:bg-black/8 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand motion-safe:active:scale-[0.97]"
        :aria-pressed="model === option.address"
        @click="model = option.address"
      >
        <PlayAppIcon :app="option.app" class="size-5" />
        <span class="max-w-40 truncate">{{ option.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{ label: string; error?: string; disabled?: boolean }>(),
  { disabled: false, error: "" }
);
const model = defineModel<string>({ required: true });
const { t } = useI18n();
const inputId = useId();
const errorId = useId();
const { list } = useWallets();
const sparrow = useSparrowWallets();
const blockstream = useBlockstreamWallets();

/** Each wallet's next receive address, one tap away: BlueWallet's, the
 * wallets open in Sparrow, then the Blockstream App's. */
const wallets = computed(() => [
  ...list.value.flatMap((wallet) => {
    const address = wallet.receiveAddress.value;
    const label = wallet.stored.value?.label;
    return address && label
      ? [{ address, app: "bluewallet" as const, id: wallet.id, label }]
      : [];
  }),
  ...sparrow.list.value.flatMap((wallet) => {
    const address = wallet.receiveAddress.value;
    const label = wallet.stored.value?.name;
    return address && label
      ? [{ address, app: "sparrow" as const, id: wallet.id, label }]
      : [];
  }),
  ...blockstream.list.value.flatMap((wallet) => {
    const address = wallet.receiveAddress.value;
    const label = wallet.stored.value?.name;
    return address && label
      ? [{ address, app: "blockstream" as const, id: wallet.id, label }]
      : [];
  }),
]);
</script>
