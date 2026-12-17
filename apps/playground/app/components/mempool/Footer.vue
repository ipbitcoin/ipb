<template>
  <footer class="border-t border-(--mp-line) bg-(--mp-header)">
    <div
      class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-6 text-sm text-(--mp-muted) @lg:px-5 @3xl:flex-row @3xl:items-center @3xl:justify-between"
    >
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <label for="mp-language" class="text-xs">{{
            t("mp.footer.language")
          }}</label>
          <MempoolSelect
            id="mp-language"
            v-model="language"
            :options="[
              { label: 'Português', value: 'pt' },
              { label: 'English', value: 'en' },
            ]"
          />
        </div>
        <div class="flex items-center gap-2">
          <label for="mp-currency" class="text-xs">{{
            t("mp.footer.currency")
          }}</label>
          <MempoolSelect
            id="mp-currency"
            v-model="currencyChoice"
            :options="[
              { label: 'EUR', value: 'EUR' },
              { label: 'USD', value: 'USD' },
            ]"
          />
        </div>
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

const language = computed({
  get: () => locale.value,
  set: (value: string) => {
    if (value === "pt" || value === "en") {
      void setLocale(value);
    }
  },
});

const currencyChoice = computed({
  get: () => currency.value,
  set: (value: string) => {
    if (value === "EUR" || value === "USD") {
      currency.value = value;
    }
  },
});
</script>
