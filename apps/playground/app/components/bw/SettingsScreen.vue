<template>
  <div class="flex h-full flex-col">
    <BwHeader :title="t('bw.settings.title')" />
    <div class="min-h-0 flex-1 overflow-y-auto px-5 pb-8">
      <section v-for="group in groups" :key="group.label" class="mt-4">
        <h2
          :id="`bw-setting-${group.key}`"
          class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
        >
          {{ group.label }}
        </h2>
        <div
          class="mt-2 flex rounded-lg bg-bw-light p-1"
          role="radiogroup"
          :aria-labelledby="`bw-setting-${group.key}`"
        >
          <button
            v-for="option in group.options"
            :key="option.value"
            type="button"
            role="radio"
            :aria-checked="option.active"
            class="flex-1 cursor-pointer rounded-md py-2 text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-bw-link"
            :class="
              option.active
                ? 'bg-white text-bw-navy shadow-[0_1px_3px_rgb(0_0_0/0.12)]'
                : 'text-bw-muted'
            "
            @click="option.select"
          >
            {{ option.label }}
          </button>
        </div>
      </section>

      <section class="mt-7">
        <h2
          class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
        >
          {{ t("bw.settings.network") }}
        </h2>
        <p class="mt-2 flex items-center gap-2 text-[15px]">
          <span
            class="size-2 rounded-full"
            :class="status ? 'bg-bw-in' : 'bg-bw-gray'"
            aria-hidden="true"
          />
          {{ t("bw.settings.node") }}
        </p>
        <p v-if="status" class="mt-1 text-[14px] text-bw-muted tabular-nums">
          {{ t("bw.settings.height", { height: status.tipHeight }) }}
        </p>
      </section>

      <section class="mt-7">
        <h2
          class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
        >
          {{ t("bw.settings.about") }}
        </h2>
        <p class="mt-2 text-[14px] leading-relaxed text-bw-muted">
          {{ t("bw.settings.aboutBody") }}
        </p>
        <a
          href="https://github.com/BlueWallet/BlueWallet"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-2 inline-block rounded text-[14px] font-semibold text-bw-blue focus-visible:outline-2 focus-visible:outline-bw-link"
        >
          github.com/BlueWallet/BlueWallet
        </a>
        <p class="mt-3 text-[12px] leading-relaxed text-bw-gray">
          {{ t("bw.settings.license") }}
        </p>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
const { t, locale, setLocale } = useI18n();
const store = usePlaygroundStore();
const status = useChainStatus();

const groups = computed(() => [
  {
    key: "language",
    label: t("bw.settings.language"),
    options: (["pt", "en"] as const).map((code) => ({
      active: locale.value === code,
      label: code === "pt" ? "Português" : "English",
      select: () => setLocale(code),
      value: code,
    })),
  },
  {
    key: "currency",
    label: t("bw.settings.currency"),
    options: (["EUR", "USD"] as const).map((currency) => ({
      active: store.value.bluewallet.currency === currency,
      label: currency,
      select: () => {
        store.value.bluewallet.currency = currency;
      },
      value: currency,
    })),
  },
  {
    key: "unit",
    label: t("bw.settings.unit"),
    options: (["btc", "sats", "fiat"] as const).map((unit) => ({
      active: store.value.bluewallet.unit === unit,
      label:
        unit === "fiat"
          ? store.value.bluewallet.currency
          : unit === "btc"
            ? "BTC"
            : "sats",
      select: () => {
        store.value.bluewallet.unit = unit;
      },
      value: unit,
    })),
  },
]);
</script>
