<template>
  <BevolutScreen :title="t('bevolut.transactions.title')" @back="pop">
    <label
      class="mt-4 flex h-11 items-center gap-2.5 rounded-full bg-bv-card px-4 focus-within:outline-2 focus-within:outline-bv-link"
    >
      <BevolutIcon name="search" class="size-[18px] shrink-0 text-bv-muted" />
      <span class="sr-only">{{ t("bevolut.common.search") }}</span>
      <input
        ref="field"
        v-model="query"
        type="search"
        autocomplete="off"
        spellcheck="false"
        class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-bv-muted [&::-webkit-search-cancel-button]:hidden"
        :placeholder="t('bevolut.common.search')"
      />
    </label>
    <section v-for="group in groups" :key="group.day" class="mt-5">
      <h2 class="mb-2 px-1 text-[15px] text-bv-muted">
        {{ group.day }}
      </h2>
      <BevolutCard>
        <BevolutTxRow
          v-for="entry in group.entries"
          :key="entry.id"
          :entry="entry"
          @click="push({ id: entry.id, name: 'transaction' })"
        />
      </BevolutCard>
    </section>
    <p
      v-if="groups.length === 0"
      class="mt-14 text-center text-[15px] text-pretty text-bv-muted"
    >
      {{
        query ? t("bevolut.transactions.none") : t("bevolut.transactions.empty")
      }}
    </p>
  </BevolutScreen>
</template>

<script setup lang="ts">
import type { BevolutAccount, BevolutEntry } from "~/composables/useBevolut";

const props = withDefaults(
  defineProps<{ account: BevolutAccount; search?: boolean }>(),
  { search: false }
);
const { t } = useI18n();
const { place, pop, push } = useBevolut();
const { btc, day, euros } = useBevolutFormat();
const here = place();
const query = ref(here.text);
watch(query, (value) => {
  here.text = value;
});

/** Everything about an entry someone might search for. */
function words(entry: BevolutEntry): string {
  return [
    t(`bevolut.kinds.${entry.kind}`),
    entry.address,
    entry.txid,
    entry.cents ? euros(entry.cents) : "",
    entry.sats ? btc(entry.sats) : "",
  ]
    .join(" ")
    .replaceAll("\u00A0", " ")
    .toLowerCase();
}

const groups = computed(() => {
  const wanted = query.value.trim().toLowerCase();
  const days: { day: string; entries: BevolutEntry[] }[] = [];
  for (const entry of props.account.entries) {
    if (wanted && !words(entry).includes(wanted)) {
      continue;
    }
    const name = day(entry.time);
    const last = days.at(-1);
    if (last && last.day === name) {
      last.entries.push(entry);
    } else {
      days.push({ day: name, entries: [entry] });
    }
  }
  return days;
});

const field = useTemplateRef<HTMLInputElement>("field");
onMounted(() => {
  if (props.search && !here.text) {
    field.value?.focus({ preventScroll: true });
  }
});
</script>
