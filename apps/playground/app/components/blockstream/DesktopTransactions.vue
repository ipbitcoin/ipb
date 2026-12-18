<template>
  <div class="flex flex-col gap-4">
    <div
      role="tablist"
      class="flex gap-1 border-b border-[#262626]"
      :aria-label="t('blockstream.desktop.transactions')"
      @keydown.left.prevent="move(-1)"
      @keydown.right.prevent="move(1)"
    >
      <button
        v-for="item in VIEWS"
        :id="`${id}-${item}`"
        :key="item"
        :ref="(element) => keep(item, element)"
        type="button"
        role="tab"
        class="relative h-11 cursor-pointer px-4 text-[14px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4FD1FF]"
        :class="view === item ? 'text-white' : 'text-white/55 hover:text-white'"
        :aria-selected="view === item"
        :aria-controls="`${id}-panel`"
        :tabindex="view === item ? 0 : -1"
        @click="view = item"
      >
        {{ t(`blockstream.desktop.${item}`) }}
        <span
          v-if="view === item"
          aria-hidden="true"
          class="absolute inset-x-3 -bottom-px h-0.5 rounded bg-[#00BCFF]"
        />
      </button>
    </div>

    <div :id="`${id}-panel`" role="tabpanel" :aria-labelledby="`${id}-${view}`">
      <BlockstreamTransactTab v-if="view === 'transactions'" />

      <div
        v-else-if="view === 'addresses'"
        class="overflow-x-auto rounded-lg border border-[#262626]"
      >
        <table class="w-full text-left text-[13px]">
          <thead class="bg-[#181818] text-white/55">
            <tr>
              <th scope="col" class="px-4 py-2.5 font-semibold">#</th>
              <th scope="col" class="px-4 py-2.5 font-semibold">
                {{ t("blockstream.desktop.address") }}
              </th>
              <th scope="col" class="px-4 py-2.5 font-semibold">
                {{ t("blockstream.desktop.kind") }}
              </th>
              <th scope="col" class="px-4 py-2.5 text-right font-semibold">
                {{ t("blockstream.desktop.balance") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in addresses"
              :key="entry.address"
              class="border-t border-[#262626]"
            >
              <td class="px-4 py-2.5 text-white/55">{{ entry.index }}</td>
              <td class="px-4 py-2.5 font-mono text-[12px] break-all">
                {{ entry.address }}
              </td>
              <td class="px-4 py-2.5 whitespace-nowrap text-white/70">
                {{
                  entry.chain === 0
                    ? t("blockstream.desktop.receiving")
                    : t("blockstream.desktop.change")
                }}
                <span v-if="entry.used" class="text-white/45">
                  · {{ t("blockstream.desktop.used") }}</span
                >
              </td>
              <td class="px-4 py-2.5 text-right whitespace-nowrap">
                {{ format.amount(entry.balance) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else>
        <p
          v-if="coins.length === 0"
          class="rounded-lg border border-dashed border-[#404040] px-6 py-10 text-center text-[14px] text-white/60"
        >
          {{ t("blockstream.coins.none") }}
        </p>
        <ul v-else class="flex flex-col gap-2">
          <li
            v-for="coin in coins"
            :key="`${coin.txid}:${coin.vout}`"
            class="flex items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
          >
            <BlockstreamCoinIcon asset="bitcoin" class="size-8 shrink-0" />
            <div class="min-w-0 flex-1">
              <p class="truncate font-mono text-[12px] text-white/75">
                {{ coin.address }}
              </p>
              <p class="text-[12px] text-white/50">
                {{
                  coin.confirmations > 0
                    ? t("blockstream.tx.confirmations", {
                        count: coin.confirmations,
                      })
                    : t("blockstream.tx.unconfirmed")
                }}
              </p>
            </div>
            <p class="shrink-0 text-[14px] font-semibold">
              {{ format.amount(coin.value) }}
            </p>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/** The computer's Transactions page: transactions, addresses and coins. */
const { t } = useI18n();
const app = useBlockstream();
const format = useBlockstreamFormat();
const id = useId();

const VIEWS = ["transactions", "addresses", "coins"] as const;
type View = (typeof VIEWS)[number];
const view = ref<View>("transactions");
const tabs = new Map<View, HTMLElement>();

function keep(item: View, element: unknown) {
  if (element instanceof HTMLElement) {
    tabs.set(item, element);
  } else {
    tabs.delete(item);
  }
}

/** Arrow keys move between the tabs, as a tab list should. */
function move(step: number) {
  const index = VIEWS.indexOf(view.value);
  const next =
    VIEWS[(index + step + VIEWS.length) % VIEWS.length] ?? "transactions";
  view.value = next;
  tabs.get(next)?.focus();
}

const addresses = computed(() =>
  (app.runtime.value?.addresses.value ?? []).filter(
    (entry) => entry.used || entry.chain === 0
  )
);
const coins = computed(() => app.runtime.value?.coins.value ?? []);
</script>
