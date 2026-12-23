<template>
  <div v-if="wallet" class="relative flex h-full flex-col">
    <BwHeader :title="t('bw.send.title')">
      <template #right>
        <BwHeaderButton
          icon="more"
          :label="t('bw.send.options')"
          @click="menuOpen = true"
        />
      </template>
    </BwHeader>

    <form
      class="flex min-h-0 flex-1 flex-col overflow-y-auto pb-6"
      @submit.prevent="next"
    >
      <BwAmountInput v-model="amount" :max="max" />
      <p class="-mt-3 text-center text-[13px] text-bw-gray tabular-nums">
        {{ t("bw.send.available", { amount: formatAvailable }) }}
      </p>
      <p
        class="mt-1 mb-2 min-h-5 px-5 text-center text-[13px] text-bw-out"
        role="status"
      >
        {{ planError }}
      </p>

      <div class="px-5">
        <label for="bw-send-to" class="text-[15px] font-semibold">{{
          t("bw.send.address")
        }}</label>
        <div
          class="mt-2 flex items-center gap-1 rounded-md border bg-bw-field pr-1 focus-within:border-bw-link"
          :class="addressError ? 'border-bw-out' : 'border-bw-border'"
        >
          <input
            id="bw-send-to"
            v-model="to"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            :placeholder="t('bw.send.addressPlaceholder')"
            class="h-11 min-w-0 flex-1 bg-transparent px-3 font-mono text-[14px] text-bw-navy outline-none placeholder:font-system placeholder:text-bw-gray"
            :aria-invalid="addressError ? 'true' : undefined"
            aria-describedby="bw-send-to-error"
          />
          <button
            type="button"
            class="grid size-9 cursor-pointer place-items-center rounded-full text-bw-blue hover:bg-bw-light focus-visible:outline-2 focus-visible:outline-bw-link"
            :aria-label="t('bw.send.paste')"
            @click="paste"
          >
            <BwIcon name="paste" class="size-5" />
          </button>
          <button
            type="button"
            class="grid size-9 cursor-pointer place-items-center rounded-full text-bw-blue hover:bg-bw-light focus-visible:outline-2 focus-visible:outline-bw-link"
            :aria-label="t('bw.scan.title')"
            @click="scanning = true"
          >
            <BwIcon name="scan" class="size-5" />
          </button>
        </div>
        <p
          id="bw-send-to-error"
          class="mt-1.5 min-h-5 text-[13px] text-bw-out"
          role="alert"
        >
          {{ addressError }}
        </p>

        <button
          type="button"
          class="mt-2 flex w-full cursor-pointer items-center justify-between border-y border-bw-border py-3.5 text-left focus-visible:outline-2 focus-visible:outline-bw-link"
          @click="feeOpen = true"
        >
          <span class="text-[15px] font-semibold">{{ t("bw.send.fee") }}</span>
          <span
            class="flex items-center gap-1.5 text-[15px] text-bw-muted tabular-nums"
          >
            {{ plan && typeof plan !== "string" ? `${plan.fee} sats` : "" }}
            <span
              class="rounded-full bg-bw-light px-2.5 py-1 font-semibold text-bw-navy"
              >{{ t("bw.fee.rate", { rate: feeRate }) }}</span
            >
            <BwIcon name="chevron" class="size-4" />
          </span>
        </button>

        <button
          v-if="selection.length > 0"
          type="button"
          class="flex w-full cursor-pointer items-center justify-between border-b border-bw-border py-3.5 text-left focus-visible:outline-2 focus-visible:outline-bw-link"
          @click="push({ name: 'coins', walletId })"
        >
          <span class="text-[15px] font-semibold">{{
            t("bw.coins.title")
          }}</span>
          <span class="flex items-center gap-1.5 text-[14px] text-bw-muted">
            {{ t("bw.send.coinsSelected", { count: selection.length }) }}
            <BwIcon name="chevron" class="size-4" />
          </span>
        </button>

        <label
          for="bw-send-memo"
          class="mt-5 block text-[15px] font-semibold"
          >{{ t("bw.send.memo") }}</label
        >
        <input
          id="bw-send-memo"
          v-model="memo"
          maxlength="80"
          class="mt-2 h-11 w-full rounded-md border border-bw-border bg-bw-field px-3 text-[16px] outline-none placeholder:text-bw-gray focus:border-bw-link"
          :placeholder="t('bw.send.memoPlaceholder')"
        />
      </div>

      <div class="mt-auto px-5 pt-6">
        <BwButton type="submit" :disabled="!ready">{{
          t("bw.send.next")
        }}</BwButton>
      </div>
    </form>

    <BwFeeSheet
      v-model:open="feeOpen"
      v-model:rate="feeRate"
      :vsize="plan && typeof plan !== 'string' ? plan.vsize : 141"
    />

    <BwSheet v-model:open="menuOpen" :title="t('bw.send.options')">
      <ul class="flex flex-col">
        <li>
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-between py-3.5 text-left text-[16px] focus-visible:outline-2 focus-visible:outline-bw-link"
            :aria-pressed="max"
            @click="toggleMax"
          >
            {{ t("bw.send.useMax") }}
            <BwIcon v-if="max" name="check" class="size-5 text-bw-link" />
          </button>
        </li>
        <li class="border-t border-bw-border">
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-between py-3.5 text-left text-[16px] focus-visible:outline-2 focus-visible:outline-bw-link"
            @click="openCoins"
          >
            {{ t("bw.coins.title") }}<BwIcon name="chevron" class="size-4" />
          </button>
        </li>
      </ul>
    </BwSheet>

    <BwScanner v-if="scanning" @close="scanning = false" @result="onScan" />
  </div>
</template>

<script setup lang="ts">
import {
  addressKind,
  isTestnetAddress,
} from "@ipb/playground-backend/shared/address";
import { parsePaymentRequest } from "@ipb/playground-backend/shared/bip21";
import type { PaymentRequest } from "@ipb/playground-backend/shared/bip21";

import { outpointOf, planPayment } from "~/utils/wallet";

const props = defineProps<{ walletId: string; request?: PaymentRequest }>();
const { t } = useI18n();
const { push, coinSelection } = useBlueWallet();
const { wallet: walletById } = useWallets();
const fees = useFees();
const { amount: formatAmount } = useBwFormat();

const wallet = computed(() => walletById(props.walletId));
const to = ref(props.request?.address ?? "");
const amount = ref<number | null>(props.request?.amount ?? null);
const memo = ref(props.request?.label ?? props.request?.message ?? "");
const max = ref(false);
const feeRate = ref(fees.value?.estimates.medium ?? 1);
const feeOpen = ref(false);
const menuOpen = ref(false);
const scanning = ref(false);

// Until the user picks a rate, follow the network's medium estimate.
let feeTouched = false;
watch(feeOpen, (open) => {
  if (open) {
    feeTouched = true;
  }
});
watch(
  () => fees.value?.estimates.medium,
  (medium) => {
    if (medium && !feeTouched) {
      feeRate.value = medium;
    }
  }
);

const selection = computed(() => coinSelection.value[props.walletId] ?? []);
const coins = computed(() => {
  const all = wallet.value?.coins.value ?? [];
  if (selection.value.length > 0) {
    const picked = new Set(selection.value);
    return all.filter((coin) => picked.has(outpointOf(coin)) && !coin.immature);
  }
  return wallet.value?.spendable.value ?? [];
});
const available = computed(() =>
  coins.value.reduce((sum, coin) => sum + coin.value, 0)
);
const formatAvailable = computed(() => formatAmount(available.value));

const addressError = computed(() => {
  const value = to.value.trim();
  if (!value) {
    return "";
  }
  if (isTestnetAddress(value)) {
    return t("bw.send.testnet");
  }
  return addressKind(value) ? "" : t("bw.send.invalidAddress");
});

const plan = computed(() => {
  const value = to.value.trim();
  if (!value || addressError.value || !wallet.value) {
    return null;
  }
  if (!max.value && !amount.value) {
    return null;
  }
  return planPayment({
    amount: max.value ? "max" : (amount.value ?? 0),
    changeAddress: wallet.value.changeAddress.value,
    coins: coins.value,
    feeRate: feeRate.value,
    to: value,
  });
});

const planError = computed(() => {
  if (typeof plan.value !== "string") {
    return "";
  }
  return plan.value === "dust" ? t("bw.send.dust") : t("bw.send.insufficient");
});

const ready = computed(
  () => plan.value !== null && typeof plan.value !== "string"
);

watch(
  () =>
    max.value && plan.value && typeof plan.value !== "string"
      ? plan.value.outputs[0]?.value
      : null,
  (value) => {
    if (value) {
      amount.value = value;
    }
  }
);

function toggleMax() {
  max.value = !max.value;
  if (!max.value) {
    amount.value = null;
  }
  menuOpen.value = false;
}

function openCoins() {
  menuOpen.value = false;
  push({ name: "coins", walletId: props.walletId });
}

function applyRequest(text: string) {
  const request = parsePaymentRequest(text);
  to.value = request.address;
  if (request.amount) {
    max.value = false;
    amount.value = request.amount;
  }
  if (request.label || request.message) {
    memo.value = request.label ?? request.message ?? "";
  }
}

// A "bitcoin:" link pasted straight into the field reads as the paste
// button and the scanner read it.
watch(to, (value) => {
  if (
    /^bitcoin:/i.test(value.trim()) &&
    addressKind(parsePaymentRequest(value).address)
  ) {
    applyRequest(value);
  }
});

async function paste() {
  try {
    applyRequest(await navigator.clipboard.readText());
  } catch {
    document.querySelector<HTMLInputElement>("#bw-send-to")?.focus();
  }
}

function onScan(text: string) {
  scanning.value = false;
  applyRequest(text);
}

function next() {
  if (!ready.value) {
    return;
  }
  push({
    draft: {
      amount: max.value ? "max" : (amount.value ?? 0),
      coins: [...selection.value],
      feeRate: feeRate.value,
      memo: memo.value.trim(),
      to: to.value.trim(),
    },
    name: "confirm",
    walletId: props.walletId,
  });
}
</script>
