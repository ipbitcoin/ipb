<template>
  <div class="pt-5">
    <MempoolState
      v-if="error && !info"
      kind="error"
      :title="t('mp.error.title')"
      :text="t('mp.error.text')"
    />
    <MempoolState v-else-if="info === undefined" kind="loading" />
    <MempoolState
      v-else-if="info === null"
      kind="missing"
      :title="t('mp.address.invalidTitle')"
      :text="t('mp.address.invalidText')"
    >
      <p class="max-w-full font-mono text-xs break-all text-(--mp-muted)">
        {{ address }}
      </p>
    </MempoolState>

    <article v-else class="flex flex-col gap-4">
      <header class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 class="text-2xl font-semibold">{{ t("mp.address.title") }}</h1>
        <div class="flex min-w-0 flex-1 basis-60 items-center gap-1">
          <MempoolHash
            :value="info.address"
            :tail="8"
            class="text-sm text-(--mp-link)"
          />
          <MempoolCopyButton
            :value="info.address"
            :label="t('mp.address.copy')"
          />
        </div>
      </header>

      <section
        :aria-label="t('mp.address.summary')"
        class="flex flex-col-reverse gap-4 rounded-lg bg-(--mp-card) p-4 @2xl:flex-row @2xl:items-start"
      >
        <dl
          class="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 text-sm @lg:grid-cols-3"
        >
          <div class="col-span-2 @lg:col-span-3">
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.address.balance") }}
            </dt>
            <dd class="mt-0.5 font-mono text-2xl font-medium">
              <template v-if="info.balance === null">—</template>
              <template v-else>
                {{ formatBtc(info.balance, { fixed: true, locale }) }}
                <span class="font-sans text-sm text-(--mp-muted)">BTC</span>
              </template>
            </dd>
            <dd v-if="info.balance !== null" class="text-sm text-(--mp-green)">
              {{ fiat(info.balance) }}
            </dd>
          </div>
          <div v-if="info.totals">
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.address.received") }}
            </dt>
            <dd class="mt-0.5 font-mono">
              {{ formatBtc(info.totals.received, { fixed: true, locale }) }}
              <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
            </dd>
          </div>
          <div v-if="info.totals">
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.address.sent") }}
            </dt>
            <dd class="mt-0.5 font-mono">
              {{ formatBtc(info.totals.sent, { fixed: true, locale }) }}
              <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
            </dd>
          </div>
          <div v-if="info.totals">
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.address.txCount") }}
            </dt>
            <dd class="mt-0.5">
              {{ formatNumber(info.totals.txCount, locale) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.address.type") }}
            </dt>
            <dd class="mt-0.5">{{ KIND_LABELS[info.kind] }}</dd>
          </div>
          <div v-if="info.totals">
            <dt class="text-xs text-(--mp-muted)">UTXOs</dt>
            <dd class="mt-0.5">
              {{ formatNumber(info.totals.utxoCount, locale) }}
            </dd>
          </div>
          <p
            v-else
            class="col-span-2 text-sm text-pretty text-(--mp-muted) @lg:col-span-3"
          >
            {{ t("mp.address.tooMany") }}
          </p>
        </dl>
        <div
          role="img"
          :aria-label="t('mp.address.qr')"
          class="size-36 shrink-0 self-center rounded-md bg-white p-1.5 @2xl:self-start [&>svg]:size-full"
          v-html="qr"
        />
      </section>

      <!-- Transactions -->
      <section
        :aria-labelledby="`${id}-txs`"
        class="min-w-0 rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-txs`" class="text-base font-semibold">
          {{ t("mp.address.txs") }}
        </h2>
        <p v-if="info.txs.length === 0" class="mt-3 text-sm text-(--mp-muted)">
          {{ t("mp.address.noTxs") }}
        </p>
        <template v-else>
          <table class="mt-2 w-full table-fixed text-sm">
            <thead>
              <tr class="text-left text-xs text-(--mp-muted)">
                <th scope="col" class="py-2 pr-2 font-medium">TXID</th>
                <th
                  scope="col"
                  class="hidden w-36 py-2 pr-2 font-medium @xl:table-cell"
                >
                  {{ t("mp.address.status") }}
                </th>
                <th
                  scope="col"
                  class="hidden w-28 py-2 pr-2 font-medium @2xl:table-cell"
                >
                  {{ t("mp.address.when") }}
                </th>
                <th scope="col" class="w-36 py-2 text-right font-medium">
                  {{ t("mp.address.net") }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in rows"
                :key="row.txid"
                class="border-t border-(--mp-line)"
              >
                <td class="py-2 pr-2">
                  <MempoolLink
                    :to="`/tx/${row.txid}`"
                    class="flex min-w-0 text-(--mp-link) hover:text-(--mp-link-hover)"
                  >
                    <MempoolHash :value="row.txid" :tail="6" />
                  </MempoolLink>
                </td>
                <td class="hidden py-2 pr-2 @xl:table-cell">
                  <MempoolLink
                    v-if="row.height !== undefined"
                    :to="`/block/${row.height}`"
                    class="text-(--mp-link) hover:text-(--mp-link-hover) hover:underline"
                  >
                    {{
                      t("mp.address.inBlock", {
                        n: formatNumber(row.height, locale),
                      })
                    }}
                  </MempoolLink>
                  <span v-else class="text-(--mp-amber)">{{
                    t("mp.tx.unconfirmed")
                  }}</span>
                </td>
                <td
                  class="hidden py-2 pr-2 whitespace-nowrap text-(--mp-muted) @2xl:table-cell"
                >
                  {{ relativeTime(row.time, now, locale) }}
                </td>
                <td
                  :class="[
                    'py-2 text-right font-mono text-[13px] whitespace-nowrap',
                    row.net >= 0 ? 'text-(--mp-green)' : 'text-(--mp-red)',
                  ]"
                >
                  {{ row.net > 0 ? "+" : ""
                  }}{{ formatBtc(row.net, { fixed: true, locale }) }}
                </td>
              </tr>
            </tbody>
          </table>
          <p
            v-if="info.totals && info.totals.txCount > info.txs.length"
            class="mt-3 text-xs text-(--mp-muted)"
          >
            {{
              t("mp.address.latestOnly", {
                n: formatNumber(info.txs.length, locale),
                total: formatNumber(info.totals.txCount, locale),
              })
            }}
          </p>
        </template>
      </section>

      <!-- UTXOs -->
      <section
        :aria-labelledby="`${id}-utxos`"
        class="min-w-0 rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-utxos`" class="text-base font-semibold">
          {{ t("mp.address.utxos") }}
        </h2>
        <p
          v-if="info.utxos.length === 0"
          class="mt-3 text-sm text-(--mp-muted)"
        >
          {{ t("mp.address.noUtxos") }}
        </p>
        <table v-else class="mt-2 w-full table-fixed text-sm">
          <thead>
            <tr class="text-left text-xs text-(--mp-muted)">
              <th scope="col" class="py-2 pr-2 font-medium">
                {{ t("mp.address.outpoint") }}
              </th>
              <th
                scope="col"
                class="hidden w-44 py-2 pr-2 font-medium @xl:table-cell"
              >
                {{ t("mp.address.status") }}
              </th>
              <th scope="col" class="w-36 py-2 text-right font-medium">
                {{ t("mp.address.value") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="coin in coins"
              :key="`${coin.txid}:${coin.vout}`"
              class="border-t border-(--mp-line)"
            >
              <td class="py-2 pr-2">
                <MempoolLink
                  :to="`/tx/${coin.txid}`"
                  class="flex min-w-0 text-(--mp-link) hover:text-(--mp-link-hover)"
                >
                  <MempoolHash :value="`${coin.txid}:${coin.vout}`" :tail="6" />
                </MempoolLink>
                <span :class="['block text-xs @xl:hidden', coin.tone]">{{
                  coin.status
                }}</span>
              </td>
              <td
                :class="['hidden py-2 pr-2 text-xs @xl:table-cell', coin.tone]"
              >
                {{ coin.status }}
              </td>
              <td
                class="py-2 text-right font-mono text-[13px] whitespace-nowrap"
              >
                {{ formatBtc(coin.value, { fixed: true, locale }) }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import { renderSVG } from "uqr";

import type { Currency } from "~/utils/format";

const props = defineProps<{ address: string }>();

const { t, locale } = useI18n();
const id = useId();
const now = useNow();
const chain = useChainStatus();
const currency = useState<Currency>("mempool-currency", () => "EUR");
const { data: info, error } = useLiveQuery(api.explorer.address, () => ({
  address: props.address,
}));

const KIND_LABELS = {
  pkh: "P2PKH",
  sh: "P2SH",
  tr: "P2TR",
  wpkh: "P2WPKH",
  wsh: "P2WSH",
} as const;

/** Coinbase outputs can be spent 100 blocks on. */
const COINBASE_MATURITY = 100;

function fiat(sats: number): string {
  const price = chain.value?.prices[currency.value];
  return formatFiat(sats, price, currency.value, locale.value);
}

const qr = computed(() =>
  info.value
    ? renderSVG(info.value.address, {
        blackColor: "#000",
        border: 1,
        whiteColor: "#fff",
      })
    : ""
);

/** Each transaction's effect on this address: received minus spent. */
const rows = computed(() => {
  const current = info.value;
  if (!current) {
    return [];
  }
  return current.txs.map((tx) => {
    const received = tx.outputs
      .filter((output) => output.address === current.address)
      .reduce((total, output) => total + output.value, 0);
    const spent = tx.inputs
      .filter((input) => input.address === current.address)
      .reduce((total, input) => total + input.value, 0);
    return {
      height: tx.height,
      net: received - spent,
      time: tx.time,
      txid: tx.txid,
    };
  });
});

const coins = computed(() => {
  const current = info.value;
  if (!current) {
    return [];
  }
  const pending = new Set(
    current.txs.filter((tx) => tx.status === "mempool").map((tx) => tx.txid)
  );
  return current.utxos.map((coin) => {
    let status = t("mp.address.confirmed");
    let tone = "text-(--mp-muted)";
    if (coin.coinbaseHeight !== undefined) {
      const left =
        COINBASE_MATURITY - (current.tipHeight + 1 - coin.coinbaseHeight);
      if (left > 0) {
        status = t(
          "mp.address.immature",
          { n: formatNumber(left, locale.value) },
          left
        );
        tone = "text-(--mp-amber)";
      }
    } else if (pending.has(coin.txid)) {
      status = t("mp.tx.unconfirmed");
      tone = "text-(--mp-amber)";
    }
    return { ...coin, status, tone };
  });
});
</script>
