<template>
  <div class="flex flex-col gap-6">
    <section
      v-if="!desktop"
      class="pt-2"
      :aria-label="t('blockstream.home.total')"
    >
      <p class="text-[14px] text-white/60">{{ t("blockstream.home.total") }}</p>
      <p
        class="mt-1 text-[32px] leading-tight font-bold break-all"
        aria-live="polite"
      >
        <template v-if="runtime?.loaded.value || format.hidden.value">
          {{ format.amount(runtime?.balance.value ?? 0) }}
        </template>
        <span
          v-else
          class="inline-block h-9 w-48 animate-pulse rounded-md bg-white/8 align-middle motion-reduce:animate-none"
        />
      </p>
      <p class="mt-0.5 text-[15px] text-white/60">
        {{ format.fiat(runtime?.balance.value ?? 0) }}
      </p>
      <p
        v-if="pending > 0 && !format.hidden.value"
        class="mt-1 text-[13px] text-[#FDC700]"
      >
        {{ t("blockstream.home.pending", { amount: format.amount(pending) }) }}
      </p>
    </section>

    <BlockstreamBackupBanner v-if="needsBackup" />

    <BlockstreamActionTiles v-if="!desktop" />

    <section :aria-labelledby="`${id}-assets`">
      <h2 :id="`${id}-assets`" class="mb-2 text-[17px] font-bold">
        {{ t("blockstream.home.assets") }}
      </h2>
      <ul class="flex flex-col gap-2">
        <li>
          <button
            type="button"
            class="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3.5 text-left transition-colors duration-100 hover:bg-[#2F2F2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
            @click="app.openTab('transact')"
          >
            <BlockstreamCoinIcon asset="bitcoin" class="size-9 shrink-0" />
            <span class="min-w-0 flex-1">
              <span class="block text-[15px] font-semibold">Bitcoin</span>
              <span class="block text-[13px] text-white/60">{{
                t("blockstream.home.onchain")
              }}</span>
            </span>
            <span class="shrink-0 text-right">
              <span class="block text-[15px] font-semibold">{{
                format.amount(runtime?.balance.value ?? 0)
              }}</span>
              <span class="block text-[13px] text-white/60">{{
                format.fiat(runtime?.balance.value ?? 0)
              }}</span>
            </span>
          </button>
        </li>
        <li v-for="other in OTHER_ASSETS" :key="other.asset">
          <button
            type="button"
            class="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3.5 text-left opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
            aria-disabled="true"
            :aria-description="t('blockstream.unavailable')"
            :title="t('blockstream.unavailable')"
            @click="app.toast('blockstream.unavailable')"
          >
            <BlockstreamCoinIcon :asset="other.asset" class="size-9 shrink-0" />
            <span class="min-w-0 flex-1">
              <span class="block text-[15px] font-semibold">{{
                t(other.name)
              }}</span>
              <span class="block text-[13px] text-white/60">{{
                t(other.note)
              }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <BlockstreamHint
      v-if="runtime?.loaded.value && (runtime?.txs.value.length ?? 0) === 0"
    >
      {{
        app.wallet.value?.device
          ? t("blockstream.home.emptyJade")
          : t("blockstream.home.empty")
      }}
    </BlockstreamHint>

    <BlockstreamPriceCard />
  </div>
</template>

<script setup lang="ts">
/** Home: the balance, the backup reminder, actions, assets and the price. */
const { t } = useI18n();
const app = useBlockstream();
const format = useBlockstreamFormat();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const id = useId();
const runtime = computed(() => app.runtime.value);

const OTHER_ASSETS = [
  {
    asset: "liquid",
    name: "blockstream.home.liquid",
    note: "blockstream.home.liquidNote",
  },
  {
    asset: "lightning",
    name: "blockstream.home.lightning",
    note: "blockstream.home.lightningNote",
  },
] as const;

const pending = computed(() => runtime.value?.pendingBalance.value ?? 0);
const needsBackup = computed(
  () =>
    app.wallet.value && !app.wallet.value.device && !app.wallet.value.backedUp
);
</script>
