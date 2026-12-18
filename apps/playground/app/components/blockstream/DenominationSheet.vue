<template>
  <BlockstreamSheet
    v-model:open="open"
    :title="t('blockstream.settings.denomination')"
  >
    <fieldset>
      <legend class="mb-2 text-[13px] font-semibold text-white/60">
        {{ t("blockstream.settings.unit") }}
      </legend>
      <div class="flex flex-col gap-1.5">
        <label
          v-for="unit in BLOCKSTREAM_UNITS"
          :key="unit"
          class="flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-[#4FD1FF]"
          :class="
            store.blockstream.unit === unit
              ? 'border-[#00BCFF] bg-[#00BCFF]/8'
              : 'border-[#404040] hover:bg-white/5'
          "
        >
          <input
            v-model="store.blockstream.unit"
            type="radio"
            class="sr-only"
            :name="`${groupId}-unit`"
            :value="unit"
            :data-autofocus="store.blockstream.unit === unit ? '' : undefined"
          />
          <span class="flex-1 text-[15px] font-semibold">{{
            UNIT_INFO[unit].label
          }}</span>
          <BlockstreamIcon
            v-if="store.blockstream.unit === unit"
            name="check"
            class="size-5 text-[#00BCFF]"
          />
        </label>
      </div>
    </fieldset>
    <fieldset class="mt-5">
      <legend class="mb-2 text-[13px] font-semibold text-white/60">
        {{ t("blockstream.settings.currency") }}
      </legend>
      <div class="grid grid-cols-2 gap-1.5">
        <label
          v-for="currency in CURRENCIES"
          :key="currency"
          class="flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-[#4FD1FF]"
          :class="
            store.blockstream.currency === currency
              ? 'border-[#00BCFF] bg-[#00BCFF]/8'
              : 'border-[#404040] hover:bg-white/5'
          "
        >
          <input
            v-model="store.blockstream.currency"
            type="radio"
            class="sr-only"
            :name="`${groupId}-currency`"
            :value="currency"
          />
          <span class="flex-1 text-[15px] font-semibold">{{ currency }}</span>
          <BlockstreamIcon
            v-if="store.blockstream.currency === currency"
            name="check"
            class="size-5 text-[#00BCFF]"
          />
        </label>
      </div>
    </fieldset>
    <BlockstreamButton class="mt-5" block @click="open = false">
      {{ t("blockstream.common.done") }}
    </BlockstreamButton>
  </BlockstreamSheet>
</template>

<script setup lang="ts">
import { BLOCKSTREAM_UNITS } from "~/composables/usePlaygroundStore";
import { UNIT_INFO } from "~/utils/blockstream";

/** The unit amounts show in, and the currency next to them. */
const open = defineModel<boolean>("open", { required: true });
const { t } = useI18n();
const store = usePlaygroundStore();
const groupId = useId();

const CURRENCIES = ["EUR", "USD"] as const;
</script>
