<template>
  <div class="pt-5">
    <MempoolState
      v-if="error && !tx"
      kind="error"
      :title="t('mp.error.title')"
      :text="t('mp.error.text')"
    />
    <MempoolState v-else-if="tx === undefined" kind="loading" />
    <MempoolState
      v-else-if="tx === null"
      kind="missing"
      :title="t('mp.tx.missingTitle')"
      :text="t('mp.tx.missingText')"
    >
      <p class="max-w-full font-mono text-xs break-all text-(--mp-muted)">
        {{ txid }}
      </p>
    </MempoolState>

    <article v-else class="flex flex-col gap-4">
      <header class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 class="text-2xl font-semibold">{{ t("mp.tx.title") }}</h1>
        <div class="flex min-w-0 flex-1 basis-60 items-center gap-1">
          <MempoolHash
            :value="tx.txid"
            :tail="8"
            class="text-sm text-(--mp-link)"
          />
          <MempoolCopyButton :value="tx.txid" :label="t('mp.tx.copy')" />
        </div>
        <span
          :class="[
            'rounded-md px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-white',
            badgeClass,
          ]"
        >
          {{ badge }}
        </span>
      </header>

      <p
        v-if="tx.status === 'replaced'"
        class="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-[#a5283f] bg-[#a5283f]/20 px-4 py-3 text-sm"
        role="status"
      >
        <span>{{ t("mp.tx.replacedBy") }}</span>
        <MempoolLink
          v-if="tx.replacedBy"
          :to="`/tx/${tx.replacedBy}`"
          class="flex min-w-0 font-medium text-(--mp-link) hover:text-(--mp-link-hover)"
        >
          <MempoolHash :value="tx.replacedBy" :tail="8" />
        </MempoolLink>
      </p>
      <p
        v-else-if="tx.status === 'expired'"
        class="rounded-lg border border-(--mp-line) bg-(--mp-card) px-4 py-3 text-sm text-(--mp-muted)"
        role="status"
      >
        {{ t("mp.tx.expiredText") }}
      </p>

      <!-- Details -->
      <section
        :aria-label="t('mp.tx.details')"
        class="grid gap-x-8 rounded-lg bg-(--mp-card) px-4 py-2 @2xl:grid-cols-2"
      >
        <dl class="divide-y divide-(--mp-line)">
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.tx.firstSeen") }}</dt>
            <dd class="text-right">
              <time
                :datetime="new Date(tx.time).toISOString()"
                :title="dateTime(tx.time)"
              >
                {{ relativeTime(tx.time, now, locale) }}
              </time>
            </dd>
          </div>
          <div
            v-if="tx.status === 'confirmed' && tx.height !== undefined"
            class="flex justify-between gap-4 py-2.5 text-sm"
          >
            <dt class="text-(--mp-muted)">{{ t("mp.tx.block") }}</dt>
            <dd class="text-right">
              <MempoolLink
                :to="`/block/${tx.height}`"
                class="text-(--mp-link) hover:text-(--mp-link-hover) hover:underline"
              >
                {{ formatNumber(tx.height, locale) }}
              </MempoolLink>
            </dd>
          </div>
          <div
            v-if="tx.status === 'mempool'"
            class="flex justify-between gap-4 py-2.5 text-sm"
          >
            <dt class="text-(--mp-muted)">{{ t("mp.tx.eta") }}</dt>
            <dd class="text-right">
              <span class="font-medium">{{ etaText }}</span>
              <span
                v-if="tx.blocksAhead !== null"
                class="block text-xs text-(--mp-muted)"
              >
                {{
                  tx.blocksAhead === 0
                    ? t("mp.tx.nextBlock")
                    : t(
                        "mp.tx.blocksAhead",
                        { n: formatNumber(tx.blocksAhead, locale) },
                        tx.blocksAhead
                      )
                }}
              </span>
            </dd>
          </div>
          <div
            v-if="maturity"
            class="flex justify-between gap-4 py-2.5 text-sm"
          >
            <dt class="text-(--mp-muted)">{{ t("mp.tx.maturity") }}</dt>
            <dd
              :class="[
                'text-right',
                maturity.ready ? 'text-(--mp-green)' : 'text-(--mp-amber)',
              ]"
            >
              {{ maturity.text }}
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.tx.total") }}</dt>
            <dd class="text-right">
              <span class="font-mono">{{
                formatBtc(total, { fixed: true, locale })
              }}</span>
              <span class="text-xs text-(--mp-muted)"> BTC</span>
              <span class="block text-xs text-(--mp-green)">{{
                fiat(total)
              }}</span>
            </dd>
          </div>
        </dl>
        <dl
          class="divide-y divide-(--mp-line) border-t border-(--mp-line) @2xl:border-t-0"
        >
          <template v-if="tx.kind !== 'coinbase'">
            <div class="flex justify-between gap-4 py-2.5 text-sm">
              <dt class="text-(--mp-muted)">{{ t("mp.tx.fee") }}</dt>
              <dd class="text-right">
                {{ formatSats(tx.fee, locale) }}
                <span class="text-xs text-(--mp-muted)">sats</span>
                <span class="block text-xs text-(--mp-green)">{{
                  fiat(tx.fee)
                }}</span>
              </dd>
            </div>
            <div class="flex justify-between gap-4 py-2.5 text-sm">
              <dt class="text-(--mp-muted)">{{ t("mp.tx.feeRate") }}</dt>
              <dd class="text-right">
                {{ formatNumber(tx.feeRate, locale, 2) }}
                <span class="text-xs text-(--mp-muted)">sat/vB</span>
              </dd>
            </div>
          </template>
          <div v-else class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.tx.kind") }}</dt>
            <dd class="text-right">Coinbase</dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.tx.vsize") }}</dt>
            <dd class="text-right">
              {{ formatNumber(tx.vsize, locale) }}
              <span class="text-xs text-(--mp-muted)">vB</span>
            </dd>
          </div>
          <div class="flex justify-between gap-4 py-2.5 text-sm">
            <dt class="text-(--mp-muted)">{{ t("mp.tx.size") }}</dt>
            <dd class="text-right">
              {{ formatNumber(tx.hex.length / 2, locale) }}
              <span class="text-xs text-(--mp-muted)">B</span>
            </dd>
          </div>
        </dl>
      </section>

      <!-- RBF history -->
      <section
        v-if="tx.replaces.length > 0 || tx.replacedBy"
        :aria-labelledby="`${id}-rbf`"
        class="rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-rbf`" class="text-base font-semibold">
          {{ t("mp.tx.rbfTitle") }}
        </h2>
        <ol
          class="mt-3 flex flex-col items-stretch gap-2 @2xl:flex-row @2xl:items-center"
        >
          <li
            v-if="tx.replaces.length > 0"
            class="flex min-w-0 flex-col gap-2 @2xl:flex-1"
          >
            <div
              v-for="old in tx.replaces"
              :key="old.txid"
              class="rounded-md border border-(--mp-line) bg-(--mp-raised) px-3 py-2 text-sm"
            >
              <span class="block text-xs text-(--mp-muted)">{{
                t("mp.tx.rbfReplaced")
              }}</span>
              <MempoolLink
                :to="`/tx/${old.txid}`"
                class="flex min-w-0 text-(--mp-link) line-through hover:text-(--mp-link-hover)"
              >
                <MempoolHash :value="old.txid" :tail="4" />
              </MempoolLink>
              <span class="block text-xs text-(--mp-muted)">
                {{ formatNumber(old.feeRate, locale, 1) }} sat/vB ·
                {{ relativeTime(old.time, now, locale) }}
              </span>
            </div>
          </li>
          <li
            v-if="tx.replaces.length > 0"
            aria-hidden="true"
            class="flex justify-center"
          >
            <svg
              class="size-5 rotate-90 text-(--mp-muted) @2xl:rotate-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.25"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </li>
          <li
            class="min-w-0 rounded-md border border-(--mp-link) bg-(--mp-link)/10 px-3 py-2 text-sm @2xl:flex-1"
            aria-current="true"
          >
            <span class="block text-xs text-(--mp-muted)">{{
              t("mp.tx.rbfThis")
            }}</span>
            <MempoolHash :value="tx.txid" :tail="4" class="flex font-medium" />
            <span class="block text-xs text-(--mp-muted)">
              {{ formatNumber(tx.feeRate, locale, 1) }} sat/vB ·
              {{ relativeTime(tx.time, now, locale) }}
            </span>
          </li>
          <li
            v-if="tx.replacedBy"
            aria-hidden="true"
            class="flex justify-center"
          >
            <svg
              class="size-5 rotate-90 text-(--mp-muted) @2xl:rotate-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.25"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </li>
          <li
            v-if="tx.replacedBy"
            class="min-w-0 rounded-md border border-(--mp-line) bg-(--mp-raised) px-3 py-2 text-sm @2xl:flex-1"
          >
            <span class="block text-xs text-(--mp-muted)">{{
              t("mp.tx.rbfBy")
            }}</span>
            <MempoolLink
              :to="`/tx/${tx.replacedBy}`"
              class="flex min-w-0 text-(--mp-link) hover:text-(--mp-link-hover)"
            >
              <MempoolHash :value="tx.replacedBy" :tail="4" />
            </MempoolLink>
          </li>
        </ol>
      </section>

      <!-- Inputs and outputs -->
      <section
        :aria-labelledby="`${id}-flow`"
        class="rounded-lg bg-(--mp-card) p-4"
      >
        <h2 :id="`${id}-flow`" class="mb-3 text-base font-semibold">
          {{ t("mp.tx.flow") }}
        </h2>
        <MempoolTxFlow
          :inputs="tx.inputs"
          :outputs="tx.outputs"
          :outspends="live ? tx.outspends : undefined"
        />
        <div
          class="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"
        >
          <span v-if="tx.kind !== 'coinbase'" class="text-(--mp-muted)">
            {{ t("mp.tx.fee") }}: {{ formatSats(tx.fee, locale) }} sats ·
            {{ formatNumber(tx.feeRate, locale, 1) }} sat/vB
          </span>
          <span v-else />
          <span
            class="rounded-md bg-(--mp-raised) px-3 py-1.5 font-mono text-[13px]"
          >
            {{ formatBtc(total, { fixed: true, locale }) }}
            <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
          </span>
        </div>
      </section>

      <!-- Raw hex -->
      <section class="rounded-lg bg-(--mp-card)">
        <button
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold"
          :aria-expanded="showHex"
          :aria-controls="`${id}-hex`"
          @click="showHex = !showHex"
        >
          {{ t("mp.tx.hex") }}
          <svg
            :class="[
              'size-4 text-(--mp-muted) transition-transform duration-200 motion-reduce:transition-none',
              showHex ? 'rotate-180' : '',
            ]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        <div
          v-show="showHex"
          :id="`${id}-hex`"
          class="border-t border-(--mp-line) px-4 pt-2 pb-4"
        >
          <div class="flex items-center justify-end">
            <MempoolCopyButton :value="tx.hex" :label="t('mp.tx.copyHex')" />
          </div>
          <p
            class="max-h-64 overflow-y-auto rounded-md bg-(--mp-bg) p-3 font-mono text-xs leading-relaxed break-all text-(--mp-muted)"
          >
            {{ tx.hex }}
          </p>
        </div>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

import type { Currency } from "~/utils/format";

const props = defineProps<{ txid: string }>();

const { t, locale } = useI18n();
const id = useId();
const now = useNow();
const chain = useChainStatus();
const currency = useState<Currency>("mempool-currency", () => "EUR");
const { data: tx, error } = useLiveQuery(api.explorer.tx, () => ({
  txid: props.txid,
}));

const showHex = ref(false);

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

/** Replaced and expired transactions' outputs are gone: no spent status. */
const live = computed(
  () => tx.value?.status === "mempool" || tx.value?.status === "confirmed"
);

const total = computed(() =>
  (tx.value?.outputs ?? []).reduce((sum, output) => sum + output.value, 0)
);

const badge = computed(() => {
  const current = tx.value;
  if (!current) {
    return "";
  }
  if (current.status === "confirmed") {
    return t(
      "mp.tx.confirmations",
      { n: formatNumber(current.confirmations, locale.value) },
      current.confirmations
    );
  }
  if (current.status === "mempool") {
    return t("mp.tx.unconfirmed");
  }
  return current.status === "replaced"
    ? t("mp.tx.replaced")
    : t("mp.tx.expired");
});

const BADGE_CLASSES = {
  confirmed: "bg-[#1d7a45]",
  expired: "bg-[#4a5178]",
  mempool: "bg-[#a8530f]",
  replaced: "bg-[#a5283f]",
} as const;

const badgeClass = computed(() =>
  tx.value ? BADGE_CLASSES[tx.value.status] : ""
);

const etaText = computed(() => {
  const current = tx.value;
  if (!current || current.status !== "mempool") {
    return "";
  }
  if (current.blocksAhead === null || current.nextBlockAt === null) {
    return "—";
  }
  const at =
    current.nextBlockAt + current.blocksAhead * current.meanIntervalSec * 1000;
  const minutes = (at - now.value) / 60_000;
  return minutes < 1
    ? t("mp.chain.soon")
    : t("mp.chain.in", { n: Math.round(minutes) });
});

/** Coinbase outputs can be spent 100 blocks on; the premine right away. */
const COINBASE_MATURITY = 100;

const maturity = computed(() => {
  const current = tx.value;
  if (!current || current.kind !== "coinbase" || current.height === undefined) {
    return null;
  }
  if (current.height === 0) {
    return { ready: true, text: t("mp.tx.premine") };
  }
  const left = COINBASE_MATURITY - (current.tipHeight + 1 - current.height);
  if (left <= 0) {
    return { ready: true, text: t("mp.tx.mature") };
  }
  return {
    ready: false,
    text: t("mp.tx.immature", { n: formatNumber(left, locale.value) }, left),
  };
});
</script>
