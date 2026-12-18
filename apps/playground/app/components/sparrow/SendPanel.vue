<template>
  <div
    v-if="form"
    class="flex min-h-full flex-col px-[25px] pt-[20px] pb-[20px]"
  >
    <div
      v-if="form.replacing"
      class="mb-3 flex items-center gap-2 rounded-[3px] border border-[#e6cf8a] bg-[#fff8dc] px-3 py-1.5"
    >
      <SparrowIcon name="info" class="text-[12px] text-[#b08a00]" />
      <span class="min-w-0 flex-1 truncate">
        Replacing
        <span class="sp-mono">{{ form.replacing.txid.slice(0, 16) }}...</span>
        (fee {{ form.replacing.fee.toLocaleString("en-US") }} sats,
        {{ form.replacing.feeRate.toFixed(1) }} sats/vB)
      </span>
      <button type="button" class="sp-btn" @click="clear">Don't Replace</button>
    </div>
    <div
      v-else-if="form.required.length > 0"
      class="mb-3 flex items-center gap-2 rounded-[3px] border border-[#b9d7ea] bg-[#eef6fb] px-3 py-1.5"
    >
      <SparrowIcon name="coins" class="text-[12px] text-[#1e88cf]" />
      <span class="flex-1">
        Spending {{ form.required.length }} selected UTXO{{
          form.required.length === 1 ? "" : "s"
        }}
      </span>
      <button type="button" class="sp-btn" @click="form.required = []">
        Clear Selection
      </button>
    </div>

    <!-- As send.fxml: payments across the top, then Fee beside its chart. -->
    <section aria-labelledby="sp-send-title">
      <h2 id="sp-send-title" class="sp-legend pb-1">Send</h2>
      <div
        v-if="form.payments.length > 1"
        class="flex border-b border-[#c8c8c8]"
        role="tablist"
        aria-label="Payments"
      >
        <div
          v-for="(entry, index) in form.payments"
          :key="entry.id"
          class="-mb-px flex items-center border border-[#c8c8c8] px-2.5 py-0.5"
          :class="
            index === active
              ? 'border-b-(--sp-bg) bg-(--sp-bg)'
              : 'bg-[#e4e4e4] text-[#555]'
          "
        >
          <button
            type="button"
            role="tab"
            :aria-selected="index === active"
            :aria-description="paymentProblem(entry) ?? undefined"
            :title="paymentProblem(entry) ?? undefined"
            class="flex items-center gap-1 outline-none focus-visible:underline"
            :class="paymentProblem(entry) && 'text-(--sp-red)'"
            @click="active = index"
          >
            <SparrowIcon
              v-if="paymentProblem(entry)"
              name="warning"
              class="text-[10px]"
            />
            {{ index + 1 }}
          </button>
          <button
            type="button"
            class="ml-1.5 grid size-4 place-items-center rounded-full text-[9px] text-[#777] hover:bg-black/10"
            :aria-label="`Remove payment ${index + 1}`"
            @click="removePayment(index)"
          >
            <SparrowIcon name="times" />
          </button>
        </div>
      </div>
      <div v-if="payment" class="pt-1 [--sp-label-width:80px]">
        <div class="sp-field">
          <label for="sp-pay-to" class="sp-label">Pay to:</label>
          <input
            id="sp-pay-to"
            v-model="payment.address"
            class="sp-input sp-mono flex-1"
            autocomplete="off"
            spellcheck="false"
            :aria-invalid="addressInvalid ? 'true' : undefined"
            :aria-describedby="addressInvalid ? 'sp-pay-to-error' : undefined"
            @change="readUri"
          />
          <span
            v-if="addressInvalid"
            id="sp-pay-to-error"
            class="px-1.5 text-(--sp-red)"
            >Invalid address</span
          >
          <button
            type="button"
            class="sp-btn px-2"
            aria-label="Scan QR Code"
            title="Scan a QR code"
            @click="scan"
          >
            <SparrowIcon name="camera" class="text-[12px]" />
          </button>
        </div>
        <div class="sp-field">
          <label for="sp-pay-label" class="sp-label">Label:</label>
          <input
            id="sp-pay-label"
            v-model="payment.label"
            class="sp-input flex-1"
            placeholder="Required"
            maxlength="80"
            autocomplete="off"
            aria-required="true"
          />
        </div>
        <div class="sp-field">
          <label for="sp-pay-amount" class="sp-label">Amount:</label>
          <input
            id="sp-pay-amount"
            :value="payment.max ? maxAmountText : payment.amount"
            class="sp-input sp-mono w-[150px] text-right"
            inputmode="decimal"
            autocomplete="off"
            :readonly="payment.max"
            :aria-invalid="amountInvalid ? 'true' : undefined"
            :aria-describedby="
              amountInvalid ? 'sp-pay-amount-error' : undefined
            "
            @input="onAmount"
          />
          <select
            :value="payment.unit"
            class="sp-select"
            aria-label="Amount unit"
            @change="onUnit"
          >
            <option value="btc">BTC</option>
            <option value="sats">sats</option>
          </select>
          <span
            v-if="amountInvalid"
            id="sp-pay-amount-error"
            class="min-w-0 flex-1 truncate px-2 text-(--sp-red)"
            >Invalid amount</span
          >
          <span v-else class="min-w-0 flex-1 truncate px-2 text-[#6b6b6b]">{{
            fiat(paymentValue ?? 0)
          }}</span>
          <button
            type="button"
            class="sp-btn"
            :aria-pressed="payment.max"
            :disabled="!payment.max && otherMax"
            title="Send the maximum, after the fee"
            @click="toggleMax"
          >
            Max
          </button>
          <button
            type="button"
            class="sp-btn"
            title="Add another payment"
            @click="addPayment"
          >
            <SparrowIcon name="plus" class="text-[10px]" />
            Add
          </button>
        </div>
      </div>
    </section>

    <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,335px)] gap-x-6 pt-3">
      <section aria-labelledby="sp-fee-title">
        <div class="flex items-center justify-between gap-3 pb-1">
          <h2 id="sp-fee-title" class="sp-legend">Fee</h2>
          <div
            class="sp-segmented"
            role="radiogroup"
            aria-label="Fee selection"
          >
            <button
              v-for="option in FEE_MODES"
              :key="option.id"
              type="button"
              role="radio"
              class="sp-btn"
              :aria-checked="form.feeMode === option.id"
              :aria-disabled="option.id === 'recent' || undefined"
              :aria-description="
                option.id === 'recent' ? t('sparrow.unavailable') : undefined
              "
              :title="
                option.id === 'recent' ? t('sparrow.unavailable') : undefined
              "
              @click="option.id !== 'recent' && setMode(option.id)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <div class="[--sp-label-width:80px]">
          <div class="sp-field">
            <label for="sp-fee-slider" class="sp-label">{{
              form.feeMode === "target" ? "Blocks:" : "Range:"
            }}</label>
            <div class="flex-1">
              <input
                id="sp-fee-slider"
                type="range"
                class="sp-slider"
                min="0"
                :max="steps.length - 1"
                step="1"
                :value="sliderIndex"
                :aria-valuetext="sliderText"
                @input="onSlider"
              />
              <div
                class="flex justify-between px-[3px] text-[10px] text-[#6b6b6b]"
                aria-hidden="true"
              >
                <span v-for="step in steps" :key="step">{{ step }}</span>
              </div>
            </div>
          </div>
          <div class="sp-field">
            <span class="sp-label">Rate:</span>
            <span class="sp-mono">{{ effectiveRate }} sats/vB</span>
            <span
              v-if="form.feeMode === 'target'"
              class="pl-3 text-[#6b6b6b]"
              >{{ eta }}</span
            >
          </div>
          <div class="sp-field">
            <label for="sp-fee-amount" class="sp-label">Fee:</label>
            <input
              id="sp-fee-amount"
              :value="feeText"
              class="sp-input sp-mono w-[150px] text-right"
              inputmode="numeric"
              autocomplete="off"
              @change="onFee"
            />
            <span class="px-1.5">sats</span>
            <span class="text-[#6b6b6b]">{{ plan ? fiat(plan.fee) : "" }}</span>
          </div>
        </div>
      </section>
      <SparrowFeeChart
        class="h-[150px] self-end"
        :mode="form.feeMode === 'target' ? 'target' : 'range'"
        :rates="targetRates"
        :selected="form.target"
        :blocks="projected"
        :max-block-vsize="fees?.maxBlockVsize ?? 1_000_000"
        :rate="effectiveRate"
      />
    </div>

    <div class="sp-separator my-4" />

    <div class="flex min-h-[140px] flex-1 items-center">
      <SparrowTransactionDiagram
        v-if="plan"
        :inputs="diagram.inputs"
        :outputs="diagram.outputs"
        :unit="unit"
      />
      <p
        v-else
        id="sp-send-error"
        class="w-full text-center text-[15px] text-[#6b6b6b]"
        role="status"
      >
        {{ problem }}
      </p>
    </div>

    <div class="flex items-center gap-2.5 pt-4">
      <span>Optimize:</span>
      <div class="sp-segmented" role="radiogroup" aria-label="Optimize">
        <button type="button" role="radio" class="sp-btn" aria-checked="true">
          Efficiency
        </button>
        <button
          type="button"
          role="radio"
          class="sp-btn"
          aria-checked="false"
          aria-disabled="true"
          :aria-description="t('sparrow.unavailable')"
          :title="t('sparrow.unavailable')"
        >
          Privacy
        </button>
      </div>
      <span class="flex-1 text-right text-(--sp-red)">{{ createHint }}</span>
      <button type="button" class="sp-btn" @click="clear">
        <SparrowIcon name="times" class="text-[10px]" />
        Clear
      </button>
      <button
        type="button"
        class="sp-btn sp-btn-default"
        :disabled="!canCreate"
        @click="create"
      >
        Create Transaction
        <SparrowIcon name="next" class="text-[11px]" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  addressKind,
  normalizeAddress,
} from "@ipb/playground-backend/shared/address";

import type { PaymentDraft, SendForm } from "~/composables/useSparrow";
import type { SparrowRuntime } from "~/composables/useSparrowWallets";
import { createPsbt } from "~/utils/psbt";
import {
  formatAmount,
  parseAmount,
  parseUriAmount,
  TARGET_BLOCKS,
  targetFeeRate,
} from "~/utils/sparrow";
import { outpointOf, planSpend } from "~/utils/wallet";
import type { Coin, Payment } from "~/utils/wallet";

const props = defineProps<{ wallet: SparrowRuntime }>();
const { t } = useI18n();
const store = usePlaygroundStore();
const sparrow = useSparrow();
const { openTransaction } = useSparrowActions();
const { fiat, unitFor } = useSparrowFormat();
const fees = useFees();

const FEE_MODES: { id: SendForm["feeMode"]; label: string }[] = [
  { id: "target", label: "Target Blocks" },
  { id: "range", label: "Mempool Size" },
  { id: "recent", label: "Recent Blocks" },
];

/** Fee rates the Mempool Size slider stops at, in sats/vB. */
const RATE_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50, 75, 100, 150, 200];

// The form lives in session state, so it survives switching tabs; Clear
// and broadcasting drop it and a fresh one takes its place.
const unit = computed(() => unitFor(props.wallet.balance.value));
watchEffect(() => {
  if (!sparrow.sends.value[props.wallet.id]) {
    sparrow.sendForm(props.wallet.id, unit.value);
  }
});
const form = computed(() => sparrow.sends.value[props.wallet.id]);
const format = computed(() => store.value.sparrow.unitFormat);

function amountOf(entry: { amount: string; unit: "btc" | "sats" }) {
  return entry.amount.trim()
    ? parseAmount(entry.amount, entry.unit, format.value)
    : null;
}

// Typed amounts are kept as typed: when View → Unit Format changes, they
// are rewritten in the new format so they keep their value.
watch(format, (next, previous) => {
  for (const entry of form.value?.payments ?? []) {
    const value = entry.amount.trim()
      ? parseAmount(entry.amount, entry.unit, previous)
      : null;
    if (value !== null) {
      entry.amount = formatAmount(value, entry.unit, next);
    }
  }
});

// View → Bitcoin Unit moves the amounts to the new unit, as Sparrow does.
watch(
  () => store.value.sparrow.unit,
  () => {
    for (const entry of form.value?.payments ?? []) {
      const value = amountOf(entry);
      entry.unit = unit.value;
      if (value !== null) {
        entry.amount = formatAmount(value, unit.value, format.value);
      }
    }
  }
);

const active = ref(0);
const payment = computed(() => form.value?.payments[active.value]);
watch(
  () => form.value?.payments.length ?? 0,
  (length) => {
    if (active.value >= length) {
      active.value = Math.max(0, length - 1);
    }
  }
);

function addPayment() {
  const current = form.value;
  if (!current) {
    return;
  }
  current.payments.push(newPayment(payment.value?.unit ?? "sats"));
  active.value = current.payments.length - 1;
}

function removePayment(index: number) {
  form.value?.payments.splice(index, 1);
}

// Pay to: an address, or a "bitcoin:" link with its amount and label.
function readUri() {
  const current = payment.value;
  const text = current?.address.trim() ?? "";
  if (!current || !/^bitcoin:/i.test(text)) {
    return;
  }
  const [path = "", query = ""] = text.slice(8).split("?");
  const params = new URLSearchParams(query);
  current.address = path;
  const btc = params.get("amount");
  const sats = btc ? parseUriAmount(btc) : null;
  if (sats !== null) {
    current.max = false;
    current.amount = formatAmount(sats, current.unit, format.value);
  }
  const label = params.get("label") ?? params.get("message");
  if (label && !current.label) {
    current.label = label;
  }
}

async function scan() {
  const parts = await sparrow.dialogs.scan.open(null);
  const text = parts?.[0];
  if (text && payment.value) {
    payment.value.address = text.trim();
    readUri();
  }
}

/** What is wrong with a payment, to mark its tab; blanks are not wrong yet. */
function paymentProblem(entry: PaymentDraft): string | null {
  const address = entry.address.trim();
  if (address && !addressKind(address)) {
    return "Invalid address";
  }
  if (!entry.max && entry.amount.trim() && amountOf(entry) === null) {
    return "Invalid amount";
  }
  return null;
}

const addressInvalid = computed(() => {
  const address = payment.value?.address.trim() ?? "";
  return Boolean(address) && !addressKind(address);
});

// Fees.

const projected = computed(() => fees.value?.projected ?? []);
const targetRates = computed(() =>
  TARGET_BLOCKS.map((target) => ({
    label: String(target),
    rate: targetFeeRate(
      projected.value,
      fees.value?.maxBlockVsize ?? 1,
      target
    ),
  }))
);

const targetRate = computed(
  () => targetRates.value[form.value?.target ?? 0]?.rate ?? 1
);

const chosenRate = computed(() =>
  form.value?.feeMode === "target" ? targetRate.value : (form.value?.rate ?? 1)
);

const steps = computed(() =>
  form.value?.feeMode === "target" ? TARGET_BLOCKS : RATE_STEPS
);

const sliderIndex = computed(() => {
  const current = form.value;
  if (!current) {
    return 0;
  }
  if (current.feeMode === "target") {
    return current.target;
  }
  const index = RATE_STEPS.findIndex((rate) => rate >= current.rate);
  return index === -1 ? RATE_STEPS.length - 1 : index;
});

const sliderText = computed(() =>
  form.value?.feeMode === "target"
    ? `${TARGET_BLOCKS[form.value.target] ?? 1} blocks`
    : `${form.value?.rate ?? 1} sats/vB`
);

function onSlider(event: Event) {
  const current = form.value;
  if (!current || !(event.target instanceof HTMLInputElement)) {
    return;
  }
  const index = Number(event.target.value);
  current.fee = null;
  if (current.feeMode === "target") {
    current.target = index;
  } else {
    current.rate = RATE_STEPS[index] ?? 1;
  }
}

function setMode(mode: SendForm["feeMode"]) {
  const current = form.value;
  if (!current || mode === "recent") {
    return;
  }
  if (mode === "range" && current.feeMode === "target") {
    current.rate = targetRate.value;
  }
  current.feeMode = mode;
  current.fee = null;
}

const eta = computed(() => {
  const blocks = TARGET_BLOCKS[form.value?.target ?? 0] ?? 1;
  const minutes = Math.round(
    (blocks * (fees.value?.meanIntervalSec ?? 120)) / 60
  );
  return minutes < 60 ? `~${minutes} min` : `~${Math.round(minutes / 60)} h`;
});

// Coins: picked in UTXOs or the replaced transaction's, then the rest.

const replaced = computed(() => {
  const replacing = form.value?.replacing;
  return replacing
    ? props.wallet.txs.value.find((tx) => tx.txid === replacing.txid)
    : undefined;
});

const requiredCoins = computed<Coin[]>(() => {
  const byOutpoint = new Map(
    props.wallet.coins.value.map((coin) => [outpointOf(coin), coin])
  );
  return (form.value?.required ?? []).flatMap((outpoint): Coin[] => {
    const known = byOutpoint.get(outpoint);
    if (known) {
      return [known];
    }
    const input = replaced.value?.raw.inputs.find(
      (entry) => outpointOf(entry) === outpoint
    );
    const path = input ? props.wallet.ownPath(input.address) : undefined;
    return input && path
      ? [
          {
            ...input,
            chain: path.chain,
            confirmations: 0,
            frozen: false,
            immature: false,
            index: path.index,
          },
        ]
      : [];
  });
});

const extraCoins = computed(() => {
  const current = form.value;
  if (!current) {
    return [];
  }
  // Picked coins are all a Send Selected spends.
  if (current.required.length > 0 && !current.replacing) {
    return [];
  }
  return props.wallet.spendable.value.filter(
    (coin) => coin.txid !== current.replacing?.txid
  );
});

/**
 * The plan for the form's payments. With `forMax`, payments not filled
 * in yet are left out, so Max can show what it would send; `included`
 * maps the plan's outputs back to the form's payments.
 */
function plannedWith(forMax: boolean) {
  const current = form.value;
  if (!current) {
    return null;
  }
  const payments: Payment[] = [];
  const included: number[] = [];
  for (const [index, entry] of current.payments.entries()) {
    const address = normalizeAddress(entry.address);
    const value = entry.max ? "max" : amountOf(entry);
    if (!address || value === null) {
      if (forMax) {
        continue;
      }
      return null;
    }
    payments.push({ address, amount: value });
    included.push(index);
  }
  const result = planSpend({
    changeAddress: props.wallet.changeAddress.value,
    coins: extraCoins.value,
    fee: current.fee,
    feeRate: chosenRate.value,
    payments,
    replaced: current.replacing,
    required: requiredCoins.value,
  });
  return { included, result };
}

const outcome = computed(() => plannedWith(false)?.result ?? null);
const plan = computed(() =>
  outcome.value && typeof outcome.value !== "string" ? outcome.value : null
);

/** What Max sends, shown in its amount field. */
const maxValue = computed(() => {
  const index = form.value?.payments.findIndex((entry) => entry.max) ?? -1;
  const planned = index === -1 ? null : plannedWith(true);
  if (!planned || typeof planned.result === "string") {
    return null;
  }
  const output = planned.included.indexOf(index);
  return planned.result.outputs[output]?.value ?? null;
});
const maxAmountText = computed(() =>
  maxValue.value === null || !payment.value
    ? ""
    : formatAmount(maxValue.value, payment.value.unit, format.value)
);

const paymentValue = computed(() => {
  const current = payment.value;
  if (!current) {
    return null;
  }
  if (current.max) {
    return maxValue.value;
  }
  return amountOf(current);
});

const amountInvalid = computed(() => {
  const current = payment.value;
  return Boolean(
    current &&
    !current.max &&
    current.amount.trim() &&
    amountOf(current) === null
  );
});

const otherMax = computed(
  () =>
    form.value?.payments.some(
      (entry, index) => entry.max && index !== active.value
    ) ?? false
);

function onAmount(event: Event) {
  if (payment.value && event.target instanceof HTMLInputElement) {
    payment.value.amount = event.target.value;
    if (form.value) {
      form.value.fee = null;
    }
  }
}

function onUnit(event: Event) {
  const current = payment.value;
  if (!current || !(event.target instanceof HTMLSelectElement)) {
    return;
  }
  const next = event.target.value === "btc" ? "btc" : "sats";
  const value = amountOf(current);
  current.unit = next;
  if (value !== null) {
    current.amount = formatAmount(value, next, format.value);
  }
}

function toggleMax() {
  const current = payment.value;
  if (!current) {
    return;
  }
  // Turning Max off keeps the amount it showed, read before it changes.
  const shown = maxValue.value;
  current.max = !current.max;
  if (!current.max && shown !== null) {
    current.amount = formatAmount(shown, current.unit, format.value);
  }
}

const effectiveRate = computed(() =>
  plan.value
    ? Math.round((plan.value.fee / plan.value.vsize) * 100) / 100
    : chosenRate.value
);

const feeText = computed(() =>
  plan.value
    ? String(plan.value.fee)
    : form.value?.fee
      ? String(form.value.fee)
      : ""
);

function onFee(event: Event) {
  const current = form.value;
  if (!current || !(event.target instanceof HTMLInputElement)) {
    return;
  }
  const value = parseAmount(event.target.value, "sats", format.value);
  current.fee = value !== null && value > 0 ? value : null;
}

const problem = computed(() => {
  if (replaced.value === undefined && form.value?.replacing) {
    return "The transaction to replace is no longer in the mempool";
  }
  if (replaced.value && !replaced.value.pending) {
    return "The transaction to replace has confirmed";
  }
  if (replaced.value && !replaced.value.replaceable) {
    return "The transaction to replace has been spent by another, which it would also replace";
  }
  if (!props.wallet.loaded.value) {
    return "Loading wallet...";
  }
  switch (outcome.value) {
    case "insufficient": {
      return "Insufficient Inputs";
    }
    case "dust": {
      return "Amount below the dust limit";
    }
    case "invalid-address": {
      return "Invalid address";
    }
    default: {
      return addressInvalid.value
        ? "Invalid address"
        : amountInvalid.value
          ? "Invalid amount"
          : "Enter an address and amount to pay";
    }
  }
});

const labelsMissing = computed(
  () => form.value?.payments.some((entry) => !entry.label.trim()) ?? true
);

const canCreate = computed(
  () =>
    plan.value !== null &&
    !labelsMissing.value &&
    !(form.value?.replacing && !replaced.value?.replaceable)
);

const createHint = computed(() =>
  plan.value && labelsMissing.value ? "Every payment needs a label" : ""
);

const diagram = computed(() => {
  const current = plan.value;
  if (!current) {
    return { inputs: [], outputs: [] };
  }
  const labels = props.wallet.stored.value?.labels ?? {};
  const paymentLabel = new Map(
    (form.value?.payments ?? []).map((entry) => [
      normalizeAddress(entry.address),
      entry.label,
    ])
  );
  return {
    inputs: current.inputs.map((coin) => ({
      label:
        labels[outpointOf(coin)] ??
        labels[coin.txid] ??
        `${coin.txid.slice(0, 8)}..:${coin.vout}`,
      title: `${coin.txid}:${coin.vout}`,
      value: coin.value,
    })),
    outputs: [
      ...current.outputs.map((output) => {
        const path = props.wallet.ownPath(output.address);
        const change = path?.chain === 1 && !paymentLabel.has(output.address);
        return {
          kind: change
            ? ("change" as const)
            : path
              ? ("consolidation" as const)
              : ("payment" as const),
          label: change
            ? "Change"
            : paymentLabel.get(output.address) || output.address,
          title: output.address,
          value: output.value,
        };
      }),
      { kind: "fee" as const, label: "Fee", title: "Fee", value: current.fee },
    ],
  };
});

function clear() {
  sparrow.clearSend(props.wallet.id);
  active.value = 0;
}

function create() {
  const current = plan.value;
  const account = props.wallet.account.value;
  const stored = props.wallet.stored.value;
  if (!current || !account || !stored || !canCreate.value) {
    return;
  }
  const labels: Record<string, string> = {};
  for (const entry of form.value?.payments ?? []) {
    labels[normalizeAddress(entry.address)] = entry.label.trim();
  }
  const psbt = createPsbt(
    account,
    stored.keystore.fingerprint,
    current,
    (address) => props.wallet.ownPath(address)
  );
  openTransaction({
    finalized: false,
    fromSend: true,
    labels,
    name: form.value?.payments[0]?.label.trim() || stored.name,
    psbt,
    walletId: props.wallet.id,
  });
}
</script>
