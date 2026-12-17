<template>
  <div class="pt-5">
    <MempoolState
      v-if="error && !block"
      kind="error"
      :title="t('mp.error.title')"
      :text="t('mp.error.text')"
    />
    <MempoolState v-else-if="block === undefined" kind="loading" />
    <MempoolState
      v-else-if="block === null"
      kind="missing"
      :title="t('mp.block.missingTitle')"
      :text="t('mp.block.missingText')"
    >
      <p class="max-w-full font-mono text-xs break-all text-(--mp-muted)">
        {{ blockId }}
      </p>
    </MempoolState>

    <article v-else class="flex flex-col gap-4">
      <header class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <!-- Newer to the left, older to the right, as in the strip. -->
        <MempoolLink
          v-if="block.nextHash"
          :to="`/block/${block.height + 1}`"
          class="flex size-8 items-center justify-center rounded-md bg-(--mp-card) text-(--mp-text) transition-colors duration-150 hover:bg-(--mp-raised)"
          :aria-label="
            t('mp.block.newer', { n: formatNumber(block.height + 1, locale) })
          "
          :title="
            t('mp.block.newer', { n: formatNumber(block.height + 1, locale) })
          "
        >
          <svg
            class="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </MempoolLink>
        <span v-else class="size-8" aria-hidden="true" />
        <h1 class="text-2xl font-semibold">
          {{ t("mp.block.title") }}
          <span class="text-(--mp-link)">{{
            formatNumber(block.height, locale)
          }}</span>
        </h1>
        <MempoolLink
          v-if="block.height > 0"
          :to="`/block/${block.height - 1}`"
          class="flex size-8 items-center justify-center rounded-md bg-(--mp-card) text-(--mp-text) transition-colors duration-150 hover:bg-(--mp-raised)"
          :aria-label="
            t('mp.block.older', { n: formatNumber(block.height - 1, locale) })
          "
          :title="
            t('mp.block.older', { n: formatNumber(block.height - 1, locale) })
          "
        >
          <svg
            class="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </MempoolLink>
        <span
          v-if="block.height === 0"
          class="rounded-md bg-(--mp-raised) px-2 py-1 text-xs font-medium text-(--mp-muted)"
        >
          {{ t("mp.block.genesis") }}
        </span>
      </header>

      <section
        :aria-label="t('mp.block.details')"
        class="grid gap-x-8 rounded-lg bg-(--mp-card) px-4 py-2 @2xl:grid-cols-2"
      >
        <dl class="divide-y divide-(--mp-line)">
          <div class="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt class="shrink-0 text-(--mp-muted)">Hash</dt>
            <dd class="flex min-w-0 items-center justify-end gap-1">
              <MempoolHash :value="block.hash" :tail="8" />
              <MempoolCopyButton
                :value="block.hash"
                :label="t('mp.block.copyHash')"
              />
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.time") }}</dt>
            <dd class="text-right">
              <time :datetime="new Date(block.time).toISOString()">
                {{ dateTime(block.time) }}
              </time>
              <span class="block text-xs text-(--mp-muted)">
                {{ relativeTime(block.time, now, locale) }}
              </span>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.size") }}</dt>
            <dd class="text-right">{{ formatVbytes(block.vsize, locale) }}</dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.txs") }}</dt>
            <dd class="text-right">
              {{ formatNumber(block.txCount, locale) }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.confirmations") }}</dt>
            <dd class="text-right">
              {{ formatNumber(block.confirmations, locale) }}
            </dd>
          </div>
        </dl>
        <dl
          class="divide-y divide-(--mp-line) border-t border-(--mp-line) @2xl:border-t-0"
        >
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.medianFee") }}</dt>
            <dd class="text-right">
              <template v-if="block.txCount > 1">
                ~{{ formatNumber(block.feeMedian, locale, 1) }}
                <span class="text-xs text-(--mp-muted)">sat/vB</span>
              </template>
              <template v-else>—</template>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.feeSpan") }}</dt>
            <dd class="text-right">
              <template v-if="block.txCount > 1">
                {{ formatNumber(block.feeMin, locale, 1) }} -
                {{ formatNumber(block.feeMax, locale, 1) }}
                <span class="text-xs text-(--mp-muted)">sat/vB</span>
              </template>
              <template v-else>—</template>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.fees") }}</dt>
            <dd class="text-right">
              <span class="font-mono">{{
                formatBtc(block.fees, { fixed: true, locale })
              }}</span>
              <span class="text-xs text-(--mp-muted)"> BTC</span>
              <span class="block text-xs text-(--mp-green)">{{
                fiat(block.fees)
              }}</span>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">
              {{
                block.height === 0
                  ? t("mp.block.premine")
                  : t("mp.block.reward")
              }}
            </dt>
            <dd class="text-right">
              <span class="font-mono">{{
                formatBtc(block.subsidy + block.fees, { fixed: true, locale })
              }}</span>
              <span class="text-xs text-(--mp-muted)"> BTC</span>
              <span class="block text-xs text-(--mp-green)">{{
                fiat(block.subsidy + block.fees)
              }}</span>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.block.miners") }}</dt>
            <dd class="text-right">
              {{ formatNumber(block.miners, locale) }}
              <span
                v-if="block.height > 0"
                class="block text-xs text-(--mp-muted)"
              >
                {{
                  block.miners > 0
                    ? t("mp.block.minersHint")
                    : t("mp.block.faucetOnly")
                }}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section :aria-labelledby="`${id}-txs`">
        <h2 :id="`${id}-txs`" class="mb-3 text-lg font-semibold">
          {{
            t(
              "mp.block.txCount",
              { n: formatNumber(block.txCount, locale) },
              block.txCount
            )
          }}
        </h2>
        <MempoolState v-if="firstTxs === undefined" kind="loading" />
        <ul v-else class="flex flex-col gap-3">
          <li
            v-for="row in rows"
            :key="row.txid"
            class="rounded-lg bg-(--mp-card) p-4"
          >
            <div
              class="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
            >
              <MempoolLink
                :to="`/tx/${row.txid}`"
                class="flex min-w-0 flex-1 basis-56 text-sm text-(--mp-link) hover:text-(--mp-link-hover)"
              >
                <MempoolHash :value="row.txid" :tail="8" />
              </MempoolLink>
              <span class="text-xs text-(--mp-muted)">
                <template v-if="row.kind === 'coinbase'">Coinbase</template>
                <template v-else>
                  {{ formatNumber(row.feeRate, locale, 1) }} sat/vB ·
                  {{ formatSats(row.fee, locale) }} sats
                </template>
              </span>
            </div>
            <MempoolTxFlow :inputs="row.inputs" :outputs="row.outputs" />
            <div class="mt-3 flex justify-end">
              <span
                class="rounded-md bg-(--mp-raised) px-3 py-1.5 font-mono text-[13px]"
              >
                {{ formatBtc(sum(row.outputs), { fixed: true, locale }) }}
                <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
              </span>
            </div>
          </li>
        </ul>
        <div v-if="hasMore" class="mt-4 flex flex-col items-center gap-2">
          <button
            type="button"
            class="rounded-md bg-(--mp-raised) px-4 py-2 text-sm font-medium transition-colors duration-150 hover:bg-[#2e3661] disabled:opacity-60"
            :disabled="loadingMore"
            @click="loadMore"
          >
            {{ loadingMore ? t("mp.loading") : t("mp.loadMore") }}
          </button>
          <p class="text-xs text-(--mp-muted)">
            {{
              t("mp.block.shown", {
                n: formatNumber(rows.length, locale),
                total: formatNumber(block.txCount, locale),
              })
            }}
          </p>
          <p v-if="moreFailed" class="text-xs text-(--mp-red)" role="alert">
            {{ t("mp.error.title") }}
          </p>
        </div>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import type { FunctionReturnType } from "convex/server";

import type { Currency } from "~/utils/format";

type TxRow = FunctionReturnType<typeof api.explorer.blockTxs>[number];

const props = defineProps<{ blockId: string }>();

const { t, locale } = useI18n();
const id = useId();
const now = useNow();
const chain = useChainStatus();
const { $convex } = useNuxtApp();
const currency = useState<Currency>("mempool-currency", () => "EUR");

const { data: block, error } = useLiveQuery(api.explorer.block, () => ({
  id: props.blockId,
}));
const height = computed(() => block.value?.height);
const { data: firstTxs } = useLiveQuery(api.explorer.blockTxs, () =>
  height.value === undefined ? null : { height: height.value }
);

const more = shallowRef<TxRow[]>([]);
const loadingMore = ref(false);
const moreFailed = ref(false);

const rows = computed(() => [...(firstTxs.value ?? []), ...more.value]);
const hasMore = computed(
  () =>
    block.value !== undefined &&
    block.value !== null &&
    firstTxs.value !== undefined &&
    rows.value.length < block.value.txCount
);

function fiat(sats: number): string {
  const price = chain.value?.prices[currency.value];
  return formatFiat(sats, price, currency.value, locale.value);
}

function dateTime(time: number): string {
  return new Intl.DateTimeFormat(locale.value, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(time);
}

function sum(outputs: { value: number }[]): number {
  return outputs.reduce((total, output) => total + output.value, 0);
}

async function loadMore() {
  const after = rows.value.at(-1)?.blockIndex;
  const at = height.value;
  if (at === undefined || after === undefined || loadingMore.value) {
    return;
  }
  loadingMore.value = true;
  moreFailed.value = false;
  try {
    const page = await $convex.query(api.explorer.blockTxs, {
      after,
      height: at,
    });
    more.value = [...more.value, ...page];
  } catch {
    moreFailed.value = true;
  } finally {
    loadingMore.value = false;
  }
}
</script>
