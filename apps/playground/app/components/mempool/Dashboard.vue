<template>
  <div class="pt-5">
    <MempoolState
      v-if="error && !overview"
      kind="error"
      :title="t('mp.error.title')"
      :text="t('mp.error.text')"
    />
    <MempoolState v-else-if="overview === undefined" kind="loading" />
    <MempoolState
      v-else-if="overview === null"
      kind="missing"
      :title="t('mp.dashboard.startingTitle')"
      :text="t('mp.dashboard.startingText')"
    />
    <div v-else class="grid gap-4 @3xl:grid-cols-2">
      <!-- Transaction fees -->
      <section
        :aria-labelledby="`${id}-fees`"
        class="@container rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-fees`" class="text-base font-semibold">
          {{ t("mp.fees.title") }}
        </h2>
        <div
          class="mt-3 h-1.5 rounded-full"
          :style="{ background: feeGradient }"
          aria-hidden="true"
        />
        <ul class="mt-2 grid grid-cols-2 gap-2 @md:grid-cols-4">
          <li
            v-for="fee in fees"
            :key="fee.key"
            class="flex flex-col items-center rounded-md bg-(--mp-raised) px-2 py-3 text-center"
          >
            <span class="text-xs text-(--mp-muted)">{{ fee.label }}</span>
            <span class="mt-1 text-lg leading-tight font-semibold">
              {{ formatNumber(fee.rate, locale, 1) }}
              <span class="text-xs font-normal text-(--mp-muted)">sat/vB</span>
            </span>
            <span class="mt-0.5 text-sm text-(--mp-green)">
              {{ fiat(Math.round(fee.rate * TYPICAL_VSIZE)) }}
            </span>
          </li>
        </ul>
        <p class="mt-2.5 text-xs text-(--mp-muted)">
          {{ t("mp.fees.typical", { n: TYPICAL_VSIZE }) }}
        </p>
      </section>

      <!-- Next block: replaces the real site's difficulty card -->
      <section
        :aria-labelledby="`${id}-next`"
        class="@container rounded-lg bg-(--mp-card) p-4"
      >
        <div class="flex items-baseline justify-between gap-3">
          <h2 :id="`${id}-next`" class="text-base font-semibold">
            {{ t("mp.next.title") }}
          </h2>
          <span class="text-sm text-(--mp-muted)">
            {{
              t("mp.next.height", {
                n: formatNumber(overview.tipHeight + 1, locale),
              })
            }}
          </span>
        </div>
        <div class="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
          <p class="font-mono text-4xl leading-none font-medium tabular-nums">
            <template v-if="overview.paused">—</template>
            <template v-else>{{
              countdown(overview.nextBlockAt, now)
            }}</template>
          </p>
          <p class="pb-0.5 text-sm text-(--mp-muted)">{{ nextLabel }}</p>
        </div>
        <div
          class="mt-4 h-2 overflow-hidden rounded-full bg-(--mp-raised)"
          role="progressbar"
          :aria-label="t('mp.next.progress')"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(progress * 100)"
        >
          <div
            :key="tipTime"
            class="h-full origin-left rounded-full bg-linear-to-r from-[#4f7dff] to-[#9b6bff] transition-transform duration-1000 ease-linear motion-reduce:transition-none"
            :style="{ transform: `scaleX(${progress})` }"
          />
        </div>
        <dl class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt class="text-xs text-(--mp-muted)">{{ t("mp.next.shares") }}</dt>
            <dd class="mt-0.5 font-semibold">
              {{ formatNumber(overview.roundShares, locale) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-(--mp-muted)">{{ t("mp.next.mean") }}</dt>
            <dd class="mt-0.5 font-semibold">
              {{ meanInterval }}
            </dd>
          </div>
        </dl>
        <p class="mt-3 text-xs text-(--mp-muted)">
          {{
            overview.roundShares > 0
              ? t(
                  "mp.next.boosted",
                  { n: formatNumber(overview.roundShares, locale) },
                  overview.roundShares
                )
              : t("mp.next.boost")
          }}
        </p>
      </section>

      <!-- Mempool -->
      <section
        :aria-labelledby="`${id}-mempool`"
        class="@container rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-mempool`" class="text-base font-semibold">
          {{ t("mp.mempool.title") }}
        </h2>
        <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <div>
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.mempool.count") }}
            </dt>
            <dd class="mt-0.5 text-lg font-semibold">
              {{ formatNumber(overview.mempool.count, locale) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.mempool.size") }}
            </dt>
            <dd class="mt-0.5 text-lg font-semibold">
              {{ formatVbytes(overview.mempool.vsize, locale) }}
            </dd>
            <dd class="text-xs text-(--mp-muted)">
              {{
                t(
                  "mp.mempool.blocks",
                  { n: formatNumber(mempoolBlocks, locale) },
                  mempoolBlocks
                )
              }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.mempool.fees") }}
            </dt>
            <dd class="mt-0.5 font-mono text-base font-medium">
              {{ formatBtc(overview.mempool.fees, { fixed: true, locale }) }}
              <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
            </dd>
            <dd class="text-xs text-(--mp-green)">
              {{ fiat(overview.mempool.fees) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-(--mp-muted)">
              {{ t("mp.mempool.price") }}
            </dt>
            <dd class="mt-0.5 text-lg font-semibold">
              {{ fiat(100_000_000) }}
            </dd>
            <dd
              v-if="overview.prices.fetchedAt"
              class="text-xs text-(--mp-muted)"
            >
              {{
                t("mp.mempool.priceAge", {
                  time: relativeTime(overview.prices.fetchedAt, now, locale),
                })
              }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- Recent replacements -->
      <section
        :aria-labelledby="`${id}-rbf`"
        class="min-w-0 @container rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-rbf`" class="text-base font-semibold">
          {{ t("mp.rbf.title") }}
        </h2>
        <p
          v-if="latest && latest.replacements.length === 0"
          class="mt-3 text-sm text-(--mp-muted)"
        >
          {{ t("mp.rbf.none") }}
        </p>
        <table v-else-if="latest" class="mt-2 w-full table-fixed text-sm">
          <thead>
            <tr class="text-left text-xs text-(--mp-muted)">
              <th scope="col" class="py-2 pr-2 font-medium">
                {{ t("mp.rbf.replaced") }}
              </th>
              <th scope="col" class="py-2 pr-2 font-medium">
                {{ t("mp.rbf.by") }}
              </th>
              <th
                scope="col"
                class="hidden w-24 py-2 pr-2 text-right font-medium @md:table-cell"
              >
                {{ t("mp.rbf.oldRate") }}
              </th>
              <th scope="col" class="w-24 py-2 text-right font-medium">
                {{ t("mp.rbf.when") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in latest.replacements"
              :key="row.txid"
              class="border-t border-(--mp-line)"
            >
              <td class="py-2 pr-2">
                <MempoolLink
                  :to="`/tx/${row.txid}`"
                  class="flex min-w-0 text-(--mp-link) hover:text-(--mp-link-hover)"
                >
                  <MempoolHash :value="row.txid" :tail="4" />
                </MempoolLink>
              </td>
              <td class="py-2 pr-2">
                <MempoolLink
                  v-if="row.replacedBy"
                  :to="`/tx/${row.replacedBy}`"
                  class="flex min-w-0 text-(--mp-link) hover:text-(--mp-link-hover)"
                >
                  <MempoolHash :value="row.replacedBy" :tail="4" />
                </MempoolLink>
              </td>
              <td
                class="hidden py-2 pr-2 text-right whitespace-nowrap @md:table-cell"
              >
                {{ formatNumber(row.feeRate, locale, 1) }}
                <span class="text-xs text-(--mp-muted)">sat/vB</span>
              </td>
              <td
                class="py-2 text-right text-xs whitespace-nowrap text-(--mp-muted)"
              >
                {{ relativeTime(row.time, now, locale) }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Latest blocks -->
      <section
        :aria-labelledby="`${id}-blocks`"
        class="min-w-0 @container rounded-lg bg-(--mp-card) p-4"
      >
        <div class="flex items-baseline justify-between gap-3">
          <h2 :id="`${id}-blocks`" class="text-base font-semibold">
            {{ t("mp.blocks.latest") }}
          </h2>
          <MempoolLink
            to="/blocks"
            class="text-sm text-(--mp-link) hover:text-(--mp-link-hover) hover:underline"
          >
            {{ t("mp.blocks.more") }}
          </MempoolLink>
        </div>
        <table class="mt-2 w-full text-sm">
          <thead>
            <tr class="text-left text-xs text-(--mp-muted)">
              <th scope="col" class="py-2 pr-2 font-medium">
                {{ t("mp.blocks.height") }}
              </th>
              <th scope="col" class="py-2 pr-2 font-medium">
                {{ t("mp.blocks.mined") }}
              </th>
              <th
                scope="col"
                class="hidden py-2 pr-2 font-medium @md:table-cell"
              >
                {{ t("mp.blocks.miners") }}
              </th>
              <th scope="col" class="py-2 pr-2 text-right font-medium">
                {{ t("mp.blocks.txs") }}
              </th>
              <th
                scope="col"
                class="hidden w-28 py-2 font-medium @xs:table-cell"
              >
                {{ t("mp.blocks.size") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="block in overview.blocks.slice(0, 6)"
              :key="block.hash"
              class="border-t border-(--mp-line)"
            >
              <td class="py-2 pr-2">
                <MempoolLink
                  :to="`/block/${block.height}`"
                  class="font-medium text-(--mp-link) hover:text-(--mp-link-hover)"
                >
                  {{ formatNumber(block.height, locale) }}
                </MempoolLink>
              </td>
              <td class="py-2 pr-2 whitespace-nowrap text-(--mp-muted)">
                {{ relativeTime(block.time, now, locale) }}
              </td>
              <td class="hidden py-2 pr-2 text-(--mp-muted) @md:table-cell">
                {{
                  block.height === 0 ? "—" : formatNumber(block.miners, locale)
                }}
              </td>
              <td class="py-2 pr-2 text-right tabular-nums">
                {{ formatNumber(block.txCount, locale) }}
              </td>
              <td class="hidden py-2 @xs:table-cell">
                <MempoolFillBar
                  :ratio="block.vsize / overview.maxBlockVsize"
                  :label="formatVbytes(block.vsize, locale)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Latest transactions -->
      <section
        :aria-labelledby="`${id}-txs`"
        class="min-w-0 @container rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-txs`" class="text-base font-semibold">
          {{ t("mp.txs.latest") }}
        </h2>
        <p
          v-if="latest && latest.txs.length === 0"
          class="mt-3 text-sm text-(--mp-muted)"
        >
          {{ t("mp.txs.none") }}
        </p>
        <table v-else-if="latest" class="mt-2 w-full table-fixed text-sm">
          <thead>
            <tr class="text-left text-xs text-(--mp-muted)">
              <th scope="col" class="py-2 pr-2 font-medium">TXID</th>
              <th scope="col" class="w-28 py-2 pr-2 text-right font-medium">
                {{ t("mp.txs.amount") }}
              </th>
              <th
                scope="col"
                class="hidden w-24 py-2 pr-2 text-right font-medium @md:table-cell"
              >
                {{ currency }}
              </th>
              <th scope="col" class="w-20 @xs:w-24 py-2 text-right font-medium">
                {{ t("mp.txs.fee") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in latest.txs"
              :key="row.txid"
              class="border-t border-(--mp-line)"
            >
              <td class="py-2 pr-2">
                <MempoolLink
                  :to="`/tx/${row.txid}`"
                  :class="[
                    'flex min-w-0 text-(--mp-link) hover:text-(--mp-link-hover)',
                    row.status === 'replaced' ? 'line-through' : '',
                  ]"
                >
                  <MempoolHash :value="row.txid" :tail="4" />
                </MempoolLink>
              </td>
              <td
                class="py-2 pr-2 text-right font-mono text-[13px] whitespace-nowrap"
              >
                {{ formatBtc(row.value, { fixed: true, locale }) }}
              </td>
              <td
                class="hidden py-2 pr-2 text-right whitespace-nowrap text-(--mp-green) @md:table-cell"
              >
                {{ fiat(row.value) }}
              </td>
              <td class="py-2 text-right whitespace-nowrap">
                {{ formatNumber(row.feeRate, locale, 1) }}
                <span class="text-xs text-(--mp-muted)">sat/vB</span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

import type { Currency } from "~/utils/format";

import { feeColor } from "./Blockchain.vue";

/** A typical one-input, two-output segwit payment, as the real site uses. */
const TYPICAL_VSIZE = 141;

const { t, locale } = useI18n();
const id = useId();
const now = useNow();
const currency = useState<Currency>("mempool-currency", () => "EUR");
const { data: overview, error } = useLiveQuery(
  api.explorer.overview,
  () => ({})
);
const { data: latest } = useLiveQuery(api.explorer.latest, () => ({}));

function fiat(sats: number): string {
  const prices = overview.value?.prices;
  return formatFiat(
    sats,
    prices?.[currency.value],
    currency.value,
    locale.value
  );
}

const fees = computed(() => {
  const estimates = overview.value?.fees;
  if (!estimates) {
    return [];
  }
  return [
    { key: "none", label: t("mp.fees.none"), rate: estimates.none },
    { key: "low", label: t("mp.fees.low"), rate: estimates.low },
    { key: "medium", label: t("mp.fees.medium"), rate: estimates.medium },
    { key: "high", label: t("mp.fees.high"), rate: estimates.high },
  ];
});

const feeGradient = computed(() => {
  const stops = fees.value.map((fee) => feeColor(fee.rate, 0.62));
  return stops.length > 1
    ? `linear-gradient(to right, ${stops.join(", ")})`
    : (stops[0] ?? "transparent");
});

const tipTime = computed(() => overview.value?.blocks[0]?.time ?? 0);

const progress = computed(() => {
  const current = overview.value;
  if (!current || tipTime.value === 0) {
    return 0;
  }
  const span = current.nextBlockAt - tipTime.value;
  if (span <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0, (now.value - tipTime.value) / span));
});

const nextLabel = computed(() => {
  const current = overview.value;
  if (!current) {
    return "";
  }
  if (current.paused) {
    return t("mp.next.paused");
  }
  if (current.nextBlockAt <= now.value) {
    return t("mp.next.any");
  }
  return t("mp.next.eta", {
    time: relativeTime(current.nextBlockAt, now.value, locale.value),
  });
});

const meanInterval = computed(() => {
  const seconds = overview.value?.meanIntervalSec ?? 0;
  return seconds >= 60
    ? t("mp.next.minutes", { n: formatNumber(seconds / 60, locale.value, 1) })
    : t("mp.next.seconds", { n: formatNumber(seconds, locale.value) });
});

const mempoolBlocks = computed(() => {
  const current = overview.value;
  if (!current || current.mempool.vsize === 0) {
    return 0;
  }
  return Math.ceil(current.mempool.vsize / current.maxBlockVsize);
});
</script>
