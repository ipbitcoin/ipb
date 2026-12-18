<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.send.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <section
        class="rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        :aria-labelledby="`${id}-to`"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 :id="`${id}-to`" class="text-[13px] text-white/60">
            {{ t("blockstream.send.recipient") }}
          </h2>
          <BlockstreamButton size="small" variant="link" @click="app.pop()">
            {{ t("blockstream.common.edit") }}
          </BlockstreamButton>
        </div>
        <BlockstreamAddress class="mt-1" :address="send.address.value" />
      </section>

      <div>
        <div class="flex items-center justify-between gap-2">
          <label
            :for="`${id}-amount`"
            class="text-[13px] font-semibold text-white/70"
          >
            {{ t("blockstream.send.amount") }}
          </label>
          <button
            type="button"
            class="cursor-pointer rounded text-[13px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
            :class="
              draft.max ? 'text-[#00BCFF]' : 'text-white/70 hover:text-white'
            "
            :aria-pressed="draft.max"
            :title="t('blockstream.send.sendAll')"
            @click="toggleMax"
          >
            {{
              t("blockstream.send.available", {
                amount: format.amount(send.available.value, { always: true }),
              })
            }}
          </button>
        </div>
        <div
          class="mt-2 flex items-center gap-2 rounded-lg border bg-[#181818] pr-2 pl-4 focus-within:border-[#00BCFF]"
          :class="amountProblem ? 'border-[#FF6467]' : 'border-[#404040]'"
        >
          <input
            :id="`${id}-amount`"
            :value="draft.max ? maxText : draft.amountText"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            data-autofocus
            :readonly="draft.max"
            :aria-invalid="amountProblem ? 'true' : undefined"
            :aria-describedby="`${id}-fiat`"
            placeholder="0"
            class="h-14 min-w-0 flex-1 bg-transparent text-[24px] font-bold text-white outline-none placeholder:text-white/30"
            @input="onAmount"
          />
          <label :for="`${id}-unit`" class="sr-only">{{
            t("blockstream.settings.unit")
          }}</label>
          <select
            :id="`${id}-unit`"
            :value="draft.unit"
            class="h-9 shrink-0 cursor-pointer rounded-md border border-[#404040] bg-[#262626] px-2 text-[14px] font-semibold text-white outline-none focus-visible:border-[#00BCFF]"
            @change="onUnit"
          >
            <option v-for="unit in BLOCKSTREAM_UNITS" :key="unit" :value="unit">
              {{ UNIT_INFO[unit].label }}
            </option>
            <option value="fiat" :disabled="!send.price.value">
              {{ format.currency.value }}
            </option>
          </select>
        </div>
        <p :id="`${id}-fiat`" class="mt-1.5 text-[13px] text-white/60">
          ≈
          {{
            draft.unit === "fiat"
              ? format.amount(send.sending.value, { always: true })
              : format.fiat(send.sending.value, { always: true })
          }}
        </p>
        <p
          v-if="amountProblem"
          class="mt-1 text-[13px] font-semibold text-[#FF6467]"
          role="alert"
        >
          {{ amountProblem }}
        </p>
      </div>

      <BlockstreamRow
        icon="coins"
        :title="t('blockstream.coins.title')"
        :subtitle="
          draft.coins.length > 0
            ? t(
                'blockstream.coins.some',
                { count: draft.coins.length },
                draft.coins.length
              )
            : t('blockstream.coins.auto')
        "
        @click="app.push({ name: 'coins' })"
      />

      <section
        class="rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        :aria-labelledby="`${id}-fee`"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 :id="`${id}-fee`" class="text-[13px] text-white/60">
            {{ t("blockstream.fee.network") }}
          </h2>
          <BlockstreamButton
            size="small"
            variant="link"
            @click="feeOpen = true"
          >
            {{ t("blockstream.fee.change") }}
          </BlockstreamButton>
        </div>
        <div class="mt-1 flex items-baseline justify-between gap-3">
          <p class="text-[15px] font-semibold">
            {{ speedLabel }} ·
            <span class="font-normal text-white/70">{{
              format.feeRate(send.rate.value)
            }}</span>
          </p>
          <p class="text-right text-[15px] font-semibold">
            {{
              send.ready.value
                ? format.amount(send.ready.value.fee, { always: true })
                : "—"
            }}
          </p>
        </div>
      </section>

      <div class="flex items-baseline justify-between gap-3 px-1">
        <p class="text-[15px] font-semibold">
          {{ t("blockstream.send.total") }}
        </p>
        <p class="text-right">
          <span class="block text-[17px] font-bold">
            {{
              send.ready.value
                ? format.amount(send.sending.value + send.ready.value.fee, {
                    always: true,
                  })
                : "—"
            }}
          </span>
          <span v-if="send.ready.value" class="block text-[13px] text-white/60">
            {{
              format.fiat(send.sending.value + send.ready.value.fee, {
                always: true,
              })
            }}
          </span>
        </p>
      </div>

      <div class="mt-auto pt-2">
        <BlockstreamButton
          block
          :disabled="!send.ready.value"
          @click="app.push({ name: 'confirm' })"
        >
          {{ t("blockstream.common.next") }}
        </BlockstreamButton>
      </div>
    </div>

    <BlockstreamFeeSheet
      v-model:open="feeOpen"
      v-model:speed="draft.speed"
      v-model:custom="draft.customRate"
      :plan-at="send.planAt"
    />
  </div>
</template>

<script setup lang="ts">
import { BLOCKSTREAM_UNITS } from "~/composables/usePlaygroundStore";
import type { BlockstreamUnit } from "~/composables/usePlaygroundStore";
import { UNIT_INFO, unitInput } from "~/utils/blockstream";

/** Send, step two: how much, from which coins, at what fee. */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const format = useBlockstreamFormat();
const layout = useBlockstreamLayout();
const id = useId();
const feeOpen = ref(false);
const draft = computed(() => send.draft.value);

function isUnit(value: string): value is BlockstreamUnit {
  return BLOCKSTREAM_UNITS.some((unit) => unit === value);
}

/** What "send all" leaves for the recipient, in the chosen unit. */
const maxText = computed(() => {
  const sats = send.sending.value;
  if (draft.value.unit === "fiat") {
    const price = send.price.value;
    return price ? ((sats / 100_000_000) * price).toFixed(2) : "";
  }
  return unitInput(sats, draft.value.unit, format.separator.value);
});

function onAmount(event: Event) {
  if (event.target instanceof HTMLInputElement) {
    send.draft.value.amountText = event.target.value;
    send.draft.value.max = false;
    send.draft.value.fromUri = false;
  }
}

/** Switching the unit keeps the amount, written in the new unit. */
function onUnit(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) {
    return;
  }
  const next = event.target.value;
  const sats = send.typedSats.value;
  if (next === "fiat") {
    const price = send.price.value;
    send.draft.value.amountText =
      sats && price ? ((sats / 100_000_000) * price).toFixed(2) : "";
    send.draft.value.unit = "fiat";
  } else if (isUnit(next)) {
    send.draft.value.amountText = sats ? unitInput(sats, next, ".") : "";
    send.draft.value.unit = next;
  }
}

/** Turning "send all" off leaves its amount in the field to edit. */
function toggleMax() {
  if (send.draft.value.max) {
    const text = send.sending.value ? maxText.value : "";
    send.draft.value.max = false;
    send.draft.value.amountText = text;
    return;
  }
  send.draft.value.max = true;
}

const amountProblem = computed(() => {
  const error = send.planError.value;
  if (error === "insufficient") {
    return t("blockstream.send.insufficient");
  }
  if (error === "dust") {
    return t("blockstream.send.dust");
  }
  if (
    !draft.value.max &&
    draft.value.amountText.trim() &&
    !send.typedSats.value
  ) {
    return t("blockstream.send.badAmount");
  }
  return "";
});

const speedLabel = computed(() => {
  const names = {
    desktop: { custom: "custom", high: "fast", low: "slow", medium: "medium" },
    mobile: { custom: "custom", high: "high", low: "low", medium: "medium" },
  } as const;
  return t(`blockstream.fee.${names[layout.value][draft.value.speed]}`);
});
</script>
