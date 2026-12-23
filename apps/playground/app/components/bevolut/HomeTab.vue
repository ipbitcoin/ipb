<template>
  <!-- One page per currency, as wide as the screen. -->
  <div
    ref="pages"
    class="-mx-4 flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
    :class="dragging ? 'cursor-grabbing snap-none' : ''"
    v-on="handlers"
    @scroll.passive="follow"
  >
    <div
      v-for="page in balances"
      :key="page.asset"
      class="flex w-full shrink-0 snap-center flex-col items-center px-4 pt-9 text-center"
    >
      <p class="text-[14px] font-medium text-white/85">{{ page.label }}</p>
      <BevolutMoney
        :cents="page.cents"
        :hidden="hidden"
        class="mt-1 text-[48px] leading-none"
      />
      <p v-if="page.asset === 'btc'" class="mt-2 h-9 text-[14px] text-white/80">
        {{ hidden ? "" : btc(account.sats) }}
      </p>
      <button
        v-else
        type="button"
        class="mt-3.5 h-9 cursor-pointer rounded-full bg-white/18 px-4 text-[14px] font-semibold backdrop-blur-md transition-[background-color,scale] duration-150 hover:bg-white/26 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.96]"
        @click="accountsOpen = true"
      >
        {{ t("bevolut.home.accounts") }}
      </button>
    </div>
  </div>
  <div class="mt-7 flex justify-center gap-1.5" aria-hidden="true">
    <span
      v-for="(page, index) in balances"
      :key="page.asset"
      class="size-1.5 rounded-full transition-colors duration-200"
      :class="shown === index ? 'bg-white' : 'bg-white/35'"
    />
  </div>

  <BevolutActions class="mt-7" :actions="actions" />

  <div class="mt-7 flex flex-col gap-3">
    <BevolutFrozen v-if="account.frozen" />

    <BevolutCard class="bg-white/9 backdrop-blur-2xl">
      <template v-if="account.entries.length > 0">
        <BevolutTxRow
          v-for="entry in account.entries.slice(0, 3)"
          :key="entry.id"
          :entry="entry"
          @click="push({ id: entry.id, name: 'transaction' })"
        />
        <button
          type="button"
          class="h-12 w-full cursor-pointer text-[15px] font-semibold transition-colors duration-100 hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
          @click="push({ name: 'transactions' })"
        >
          {{ t("bevolut.home.seeAll") }}
        </button>
      </template>
      <div v-else class="flex flex-col items-center gap-1 px-6 py-7">
        <p class="text-[16px] font-semibold">{{ t("bevolut.home.empty") }}</p>
        <p class="text-center text-[14px] text-pretty text-white/65">
          {{ t("bevolut.home.emptyHint") }}
        </p>
      </div>
    </BevolutCard>

    <BevolutCard>
      <h2 class="px-4 pt-4 text-[14px] text-bv-muted">
        {{ t("bevolut.home.wealth") }}
      </h2>
      <BevolutMoney
        class="block px-4 pt-0.5 pb-1 text-[26px]"
        :cents="account.cents + cryptoCents"
        :hidden="hidden"
      />
      <BevolutHolding
        asset="eur"
        :title="t('bevolut.home.cash')"
        :value="hidden ? '••••' : euros(account.cents)"
        @click="push({ name: 'details' })"
      />
      <BevolutHolding
        asset="btc"
        :title="t('bevolut.home.crypto')"
        :value="hidden ? '••••' : euros(cryptoCents)"
        @click="tab = 'crypto'"
      />
    </BevolutCard>
  </div>

  <BevolutSheet v-model:open="accountsOpen" :title="t('bevolut.home.accounts')">
    <BevolutCard>
      <BevolutHolding
        asset="eur"
        :title="t('bevolut.home.personal')"
        hint="EUR"
        :value="hidden ? '••••' : euros(account.cents)"
        @click="choose(() => push({ name: 'details' }))"
      />
      <BevolutHolding
        asset="btc"
        title="Bitcoin"
        :hint="hidden ? 'BTC' : btc(account.sats)"
        :value="hidden ? '••••' : euros(cryptoCents)"
        @click="choose(() => push({ name: 'asset' }))"
      />
    </BevolutCard>
  </BevolutSheet>

  <BevolutSheet v-model:open="moreOpen" :title="t('bevolut.home.more')">
    <BevolutCard>
      <BevolutMenuRow
        icon="send"
        :title="t('bevolut.crypto.sendTitle')"
        :hint="t('bevolut.crypto.sendHint')"
        @click="choose(() => push({ name: 'send' }))"
      />
      <BevolutMenuRow
        icon="back"
        :title="t('bevolut.crypto.receiveTitle')"
        :hint="t('bevolut.crypto.receiveHint')"
        @click="choose(() => push({ name: 'receive' }))"
      />
      <BevolutMenuRow
        icon="percent"
        :title="t('bevolut.fees.title')"
        @click="choose(() => push({ name: 'fees' }))"
      />
    </BevolutCard>
  </BevolutSheet>
</template>

<script setup lang="ts">
import { worthCents } from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";
import type { BevolutIcon } from "~/utils/bevolut";

const props = defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { push, tab } = useBevolut();
const { btc, euros } = useBevolutFormat();
const { price } = useBevolutDay();
const store = usePlaygroundStore();
const hidden = computed(() => store.value.bevolut.hideBalance);

const cryptoCents = computed(() =>
  worthCents(props.account.sats, price.value ?? 0)
);
const balances = computed(() => [
  {
    asset: "eur",
    cents: props.account.cents,
    label: `${t("bevolut.home.personal")} · EUR`,
  },
  {
    asset: "btc",
    cents: cryptoCents.value,
    label: `${t("bevolut.home.crypto")} · BTC`,
  },
]);

const pages = useTemplateRef<HTMLElement>("pages");
const { dragging, handlers } = useDragScroll(pages);
/** Which balance is on screen. */
const shown = ref(0);
function follow() {
  const element = pages.value;
  if (element) {
    shown.value = Math.round(element.scrollLeft / element.clientWidth);
  }
}

const accountsOpen = ref(false);
const moreOpen = ref(false);
function choose(go: () => void) {
  accountsOpen.value = false;
  moreOpen.value = false;
  go();
}

const actions = computed<
  { icon: BevolutIcon; label: string; run: () => void }[]
>(() => [
  {
    icon: "plus",
    label: t("bevolut.home.addMoney"),
    run: () => push({ name: "topUp" }),
  },
  {
    icon: "exchange",
    label: t("bevolut.home.exchange"),
    run: () => push({ name: "exchange", side: "buy" }),
  },
  {
    icon: "bank",
    label: t("bevolut.home.details"),
    run: () => push({ name: "details" }),
  },
  {
    icon: "more",
    label: t("bevolut.home.more"),
    run: () => {
      moreOpen.value = true;
    },
  },
]);
</script>
