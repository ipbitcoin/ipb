<template>
  <footer class="border-t border-(--mp-line) bg-(--mp-header)">
    <div
      class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-6 text-sm text-(--mp-muted) @lg:px-5 @3xl:flex-row @3xl:items-center @3xl:justify-between"
    >
      <div class="flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-2">
          <span class="text-xs">{{ t("mp.footer.language") }}</span>
          <select
            :value="locale"
            class="rounded-md border border-(--mp-line) bg-(--mp-bg) px-2 py-1.5 text-sm text-(--mp-text)"
            @change="changeLocale"
          >
            <option value="pt">Português</option>
            <option value="en">English</option>
          </select>
        </label>
        <label class="flex items-center gap-2">
          <span class="text-xs">{{ t("mp.footer.currency") }}</span>
          <select
            v-model="currency"
            class="rounded-md border border-(--mp-line) bg-(--mp-bg) px-2 py-1.5 text-sm text-(--mp-text)"
          >
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
          </select>
        </label>
      </div>
      <div class="flex flex-col gap-1 text-xs @3xl:items-end @3xl:text-right">
        <p>{{ t("mp.footer.playground") }}</p>
        <p>{{ t("mp.footer.credit") }}</p>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import type { Currency } from "~/utils/format";

const { t, locale, setLocale } = useI18n();
const currency = useState<Currency>("mempool-currency", () => "EUR");

async function changeLocale(event: Event) {
  const { target } = event;
  if (!(target instanceof HTMLSelectElement)) {
    return;
  }
  const { value } = target;
  if (value === "pt" || value === "en") {
    await setLocale(value);
  }
}
</script>
