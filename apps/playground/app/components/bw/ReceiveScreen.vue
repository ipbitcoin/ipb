<template>
  <div v-if="wallet" class="flex h-full flex-col">
    <BwHeader :title="t('bw.receive.title')" />
    <div
      class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pt-4 pb-6"
    >
      <p v-if="request.amount" class="mb-4 text-center">
        <span class="block text-[28px] font-bold tabular-nums"
          >{{ formatBtc(request.amount) }} BTC</span
        >
        <span class="text-[14px] text-bw-gray">{{
          request.label || fiatOf(request.amount)
        }}</span>
      </p>
      <div
        class="relative rounded-2xl bg-white p-3 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_20px_-8px_rgb(12_37_80/0.25)]"
      >
        <!-- An SVG that uqr draws from the address: no user markup. -->
        <div
          class="size-[216px] [&>svg]:size-full"
          role="img"
          :aria-label="t('bw.receive.qr')"
          v-html="qr"
        />
        <span
          aria-hidden="true"
          class="absolute top-1/2 left-1/2 grid size-11 -translate-1/2 place-items-center rounded-xl bg-white shadow-[0_0_0_3px_white]"
        >
          <PlayAppIcon app="bluewallet" class="size-9" />
        </span>
      </div>
      <button
        type="button"
        class="mt-5 max-w-full cursor-pointer rounded-lg px-2 py-1 text-center font-mono text-[14px] leading-relaxed break-all text-bw-navy transition-colors duration-100 hover:bg-bw-field focus-visible:outline-2 focus-visible:outline-bw-link"
        :aria-label="t('bw.receive.copyAddress')"
        @click="copy"
      >
        {{ wallet.receiveAddress.value }}
      </button>
      <p class="mt-1 h-5 text-[13px] font-medium text-bw-in" role="status">
        {{ copied ? t("bw.common.copied") : "" }}
      </p>
      <p
        class="mt-2 flex items-start gap-2 rounded-xl bg-bw-change-bg px-3 py-2 text-[13px] leading-snug text-pretty text-[#8a4b16]"
      >
        <BwIcon name="info" class="mt-px size-4 shrink-0" />
        {{ t("bw.receive.playOnly") }}
      </p>

      <div class="mt-4 flex w-full gap-3">
        <BwButton @click="share">
          <span class="flex items-center gap-2"
            ><BwIcon name="share" class="size-5" />{{
              t("bw.receive.share")
            }}</span
          >
        </BwButton>
        <BwButton @click="amountOpen = true">{{
          t("bw.receive.setAmount")
        }}</BwButton>
      </div>

      <button
        type="button"
        class="mt-6 cursor-pointer rounded px-2 py-1 text-[14px] font-semibold text-bw-blue focus-visible:outline-2 focus-visible:outline-bw-link"
        @click="openFaucet(wallet.receiveAddress.value)"
      >
        {{ t("bw.receive.faucet") }}
      </button>
    </div>

    <BwSheet v-model:open="amountOpen" :title="t('bw.receive.setAmount')">
      <form @submit.prevent="applyAmount">
        <BwAmountInput v-model="draftAmount" />
        <label for="bw-receive-label" class="text-[15px] font-semibold">{{
          t("bw.receive.label")
        }}</label>
        <input
          id="bw-receive-label"
          v-model="draftLabel"
          maxlength="60"
          class="mt-2 mb-5 h-11 w-full rounded-md border border-bw-border bg-bw-field px-3 text-[16px] outline-none focus:border-bw-link"
        />
        <BwButton type="submit">{{ t("bw.receive.create") }}</BwButton>
      </form>
    </BwSheet>
  </div>
</template>

<script setup lang="ts">
import { buildPaymentUri } from "@ipb/playground-backend/shared/bip21";
import { renderSVG } from "uqr";

const props = defineProps<{ walletId: string }>();
const { t } = useI18n();
const { wallet: walletById } = useWallets();
const { openFaucet } = useShell();
const { fiatOf } = useBwFormat();

const wallet = computed(() => walletById(props.walletId));
const request = ref<{ amount?: number; label?: string }>({});
const amountOpen = ref(false);
const draftAmount = ref<number | null>(null);
const draftLabel = ref("");
const copied = ref(false);

const uri = computed(() =>
  request.value.amount || request.value.label
    ? buildPaymentUri(wallet.value?.receiveAddress.value ?? "", request.value)
    : (wallet.value?.receiveAddress.value ?? "")
);

useShownQr(() =>
  uri.value
    ? { app: "bluewallet", label: t("bw.receive.title"), parts: [uri.value] }
    : null
);

const qr = computed(() =>
  renderSVG(uri.value, { border: 0, ecc: "Q", blackColor: "#0c2550" })
);

let copiedTimer: ReturnType<typeof setTimeout> | undefined;
async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
  copied.value = true;
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => {
    copied.value = false;
  }, 1800);
}

function copy() {
  return copyText(wallet.value?.receiveAddress.value ?? "");
}

async function share() {
  if (navigator.share) {
    try {
      await navigator.share({ text: uri.value });
      return;
    } catch {
      // Dismissed, or not allowed here: copy instead.
    }
  }
  // With an amount set, the payment request is what to hand over.
  await copyText(uri.value);
}

function applyAmount() {
  request.value = {
    amount: draftAmount.value ?? undefined,
    label: draftLabel.value.trim() || undefined,
  };
  amountOpen.value = false;
}

onBeforeUnmount(() => clearTimeout(copiedTimer));
</script>
