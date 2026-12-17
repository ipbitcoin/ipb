<template>
  <SparrowDialog
    title="Settings"
    :width="640"
    @close="dialogs.preferences.close(null)"
  >
    <div class="flex h-[360px]">
      <div
        class="sp-list-menu w-[130px]!"
        role="tablist"
        aria-orientation="vertical"
        aria-label="Settings"
      >
        <button
          v-for="page in PAGES"
          :key="page.id"
          type="button"
          role="tab"
          class="sp-list-item max-h-24"
          :aria-selected="current === page.id"
          @click="current = page.id"
        >
          <SparrowIcon :name="page.icon" class="text-[20px]" />
          {{ page.label }}
        </button>
      </div>
      <div
        class="min-w-0 flex-1 overflow-y-auto px-[25px] py-5"
        role="tabpanel"
      >
        <template v-if="current === 'general'">
          <h3 class="sp-legend pb-3">Bitcoin Unit</h3>
          <div class="sp-field [--sp-label-width:130px]">
            <label for="sp-pref-unit" class="sp-label">Display unit:</label>
            <select
              id="sp-pref-unit"
              class="sp-select w-40"
              :value="settings.unit"
              @change="setUnit"
            >
              <option value="auto">Auto</option>
              <option value="btc">BTC</option>
              <option value="sats">sats</option>
            </select>
          </div>
          <h3 class="sp-legend pt-4 pb-3">Fiat</h3>
          <div class="sp-field [--sp-label-width:130px]">
            <label for="sp-pref-currency" class="sp-label">Currency:</label>
            <select
              id="sp-pref-currency"
              class="sp-select w-40"
              :value="settings.currency"
              @change="setCurrency"
            >
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div class="sp-field [--sp-label-width:130px]">
            <span class="sp-label">Exchange rate:</span>
            <span>{{ rate }}</span>
          </div>
        </template>
        <template v-else>
          <h3 class="sp-legend pb-3">Server</h3>
          <div class="sp-field [--sp-label-width:130px]">
            <span class="sp-label">Type:</span>
            <span class="sp-segmented">
              <span class="sp-btn" aria-checked="true">Public Server</span>
              <span class="sp-btn opacity-40">Bitcoin Core</span>
              <span class="sp-btn opacity-40">Private Electrum</span>
            </span>
          </div>
          <div class="sp-field [--sp-label-width:130px]">
            <span class="sp-label">URL:</span>
            <span class="sp-mono">{{ t("sparrow.server") }}</span>
          </div>
          <div class="sp-field [--sp-label-width:130px]">
            <span class="sp-label">Status:</span>
            <span class="flex items-center gap-1.5">
              <SparrowIcon
                :name="settings.online ? 'success' : 'error'"
                :class="
                  settings.online ? 'text-(--sp-green)' : 'text-(--sp-red)'
                "
              />
              {{ settings.online ? "Connected" : "Disconnected" }}
            </span>
          </div>
          <p class="mt-3 text-[12px] text-[#6b6b6b]" :lang="locale">
            {{ t("sparrow.serverNote") }}
          </p>
        </template>
      </div>
    </div>
    <template #buttons>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.preferences.close(null)"
      >
        Close
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const { t, locale } = useI18n();
const { dialogs } = useSparrow();
const store = usePlaygroundStore();
const format = useSparrowFormat();
const settings = computed(() => store.value.sparrow);
const current = ref<"general" | "server">("general");

const PAGES = [
  { icon: "cog", id: "general", label: "General" },
  { icon: "broadcast", id: "server", label: "Server" },
] as const;

const rate = computed(() =>
  format.price.value ? `${format.fiat(100_000_000)} / BTC` : "Unavailable"
);

function setUnit(event: Event) {
  const { value } =
    event.target instanceof HTMLSelectElement ? event.target : { value: "" };
  if (value === "auto" || value === "btc" || value === "sats") {
    store.value.sparrow.unit = value;
  }
}

function setCurrency(event: Event) {
  const { value } =
    event.target instanceof HTMLSelectElement ? event.target : { value: "" };
  if (value === "EUR" || value === "USD") {
    store.value.sparrow.currency = value;
  }
}
</script>
