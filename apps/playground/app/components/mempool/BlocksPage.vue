<template>
  <div class="pt-5">
    <h1 class="mb-4 text-2xl font-semibold">{{ t("mp.blocks.title") }}</h1>
    <MempoolState
      v-if="error && !first"
      kind="error"
      :title="t('mp.error.title')"
      :text="t('mp.error.text')"
    />
    <MempoolState v-else-if="first === undefined" kind="loading" />
    <section v-else class="min-w-0 rounded-lg bg-(--mp-card) p-4">
      <table class="w-full text-sm">
        <caption class="sr-only">
          {{
            t("mp.blocks.title")
          }}
        </caption>
        <thead>
          <tr class="text-left text-xs text-(--mp-muted)">
            <th scope="col" class="py-2 pr-3 font-medium">
              {{ t("mp.blocks.height") }}
            </th>
            <th scope="col" class="py-2 pr-3 font-medium">
              {{ t("mp.blocks.mined") }}
            </th>
            <th
              scope="col"
              class="hidden py-2 pr-3 font-medium @2xl:table-cell"
            >
              {{ t("mp.blocks.miners") }}
            </th>
            <th
              scope="col"
              class="hidden py-2 pr-3 text-right font-medium @xl:table-cell"
            >
              {{ t("mp.blocks.medianFee") }}
            </th>
            <th
              scope="col"
              class="hidden py-2 pr-3 text-right font-medium @3xl:table-cell"
            >
              {{ t("mp.blocks.reward") }}
            </th>
            <th scope="col" class="py-2 pr-3 text-right font-medium">
              {{ t("mp.blocks.txs") }}
            </th>
            <th scope="col" class="hidden w-32 py-2 font-medium @md:table-cell">
              {{ t("mp.blocks.size") }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="block in rows"
            :key="block.hash"
            class="border-t border-(--mp-line)"
          >
            <td class="py-2.5 pr-3">
              <MempoolLink
                :to="`/block/${block.height}`"
                class="font-medium text-(--mp-link) hover:text-(--mp-link-hover)"
              >
                {{ formatNumber(block.height, locale) }}
              </MempoolLink>
            </td>
            <td class="py-2.5 pr-3 whitespace-nowrap text-(--mp-muted)">
              <time :datetime="new Date(block.time).toISOString()">
                {{ relativeTime(block.time, now, locale) }}
              </time>
            </td>
            <td class="hidden py-2.5 pr-3 text-(--mp-muted) @2xl:table-cell">
              {{
                block.height === 0 ? "—" : formatNumber(block.miners, locale)
              }}
            </td>
            <td
              class="hidden py-2.5 pr-3 text-right whitespace-nowrap @xl:table-cell"
            >
              <template v-if="block.txCount > 1">
                ~{{ formatNumber(block.feeMedian, locale, 0) }}
                <span class="text-xs text-(--mp-muted)">sat/vB</span>
              </template>
              <template v-else>—</template>
            </td>
            <td
              class="hidden py-2.5 pr-3 text-right font-mono text-[13px] whitespace-nowrap @3xl:table-cell"
            >
              {{
                formatBtc(block.subsidy + block.fees, { fixed: true, locale })
              }}
            </td>
            <td class="py-2.5 pr-3 text-right tabular-nums">
              {{ formatNumber(block.txCount, locale) }}
            </td>
            <td class="hidden py-2.5 @md:table-cell">
              <MempoolFillBar
                :ratio="block.vsize / maxVsize"
                :label="formatVbytes(block.vsize, locale)"
              />
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="canLoadMore" class="mt-4 flex flex-col items-center gap-2">
        <button
          type="button"
          class="rounded-md bg-(--mp-raised) px-4 py-2 text-sm font-medium transition-colors duration-150 hover:bg-[#2e3661] disabled:opacity-60"
          :disabled="loading"
          @click="loadMore"
        >
          {{ loading ? t("mp.loading") : t("mp.loadMore") }}
        </button>
        <p v-if="failed" class="text-xs text-(--mp-red)" role="alert">
          {{ t("mp.error.title") }}
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import type { FunctionReturnType } from "convex/server";

type Block = FunctionReturnType<typeof api.explorer.blocks>[number];

const { t, locale } = useI18n();
const now = useNow();
const { $convex } = useNuxtApp();
const { data: first, error } = useLiveQuery(api.explorer.blocks, () => ({}));
const { data: overview } = useLiveQuery(api.explorer.overview, () => ({}));

/** The newest page is live; older pages load on demand and stay. */
const older = shallowRef<Block[]>([]);
const loading = ref(false);
const failed = ref(false);

const maxVsize = computed(() => overview.value?.maxBlockVsize ?? 1_000_000);

const rows = computed(() => {
  const byHeight = new Map<number, Block>();
  for (const block of [...older.value, ...(first.value ?? [])]) {
    byHeight.set(block.height, block);
  }
  return [...byHeight.values()].toSorted((a, b) => b.height - a.height);
});

const canLoadMore = computed(() => (rows.value.at(-1)?.height ?? 0) > 0);

async function fetchBefore(before: number) {
  const page = await $convex.query(api.explorer.blocks, { before });
  older.value = [...older.value, ...page];
}

async function loadMore() {
  const lowest = rows.value.at(-1)?.height;
  if (lowest === undefined || lowest === 0 || loading.value) {
    return;
  }
  loading.value = true;
  failed.value = false;
  try {
    await fetchBefore(lowest);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

// New blocks push the live page up; once older pages are loaded, fill the
// gap that leaves between them so the list stays continuous.
watch(first, async (page) => {
  const newestOlder = older.value.reduce(
    (highest, block) => Math.max(highest, block.height),
    -1
  );
  const lowestLive = page?.at(-1)?.height;
  if (newestOlder < 0 || lowestLive === undefined) {
    return;
  }
  if (lowestLive - newestOlder > 1) {
    try {
      await fetchBefore(lowestLive);
    } catch {
      failed.value = true;
    }
  }
});
</script>
