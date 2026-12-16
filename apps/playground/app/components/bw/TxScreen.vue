<template>
  <div class="flex h-full flex-col">
    <BwHeader :title="t('bw.tx.title')" />
    <div v-if="tx" class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-8">
      <div class="flex flex-col items-center text-center">
        <span
          class="grid size-16 place-items-center rounded-full"
          :class="ballClass"
        >
          <BwIcon :name="icon" class="size-8" />
        </span>
        <p
          class="mt-4 text-[32px] leading-tight font-bold tabular-nums"
          :class="tx.amount >= 0 ? 'text-bw-in' : ''"
        >
          {{ signed(tx.amount) }}
        </p>
        <p class="mt-1 text-[14px] text-bw-gray tabular-nums">
          {{ fiatOf(Math.abs(tx.amount)) }}
        </p>
        <p
          class="mt-4 rounded-full px-3 py-1 text-[14px] font-semibold"
          :class="
            tx.pending
              ? 'bg-bw-change-bg text-[#8a4b16]'
              : 'bg-bw-in-bg text-[#1e7a63]'
          "
        >
          {{ statusText }}
        </p>
      </div>

      <div
        v-if="tx.replaceable && tx.direction !== 'in'"
        class="mt-6 flex flex-col gap-2.5"
      >
        <BwButton @click="openReplace('bump')">{{ t("bw.tx.bump") }}</BwButton>
        <BwButton variant="danger" @click="openReplace('cancel')">{{
          t("bw.tx.cancel")
        }}</BwButton>
        <p class="text-center text-[12px] leading-snug text-bw-gray">
          {{ t("bw.tx.rbfHint") }}
        </p>
      </div>

      <dl
        class="mt-7 flex flex-col divide-y divide-bw-border border-y border-bw-border"
      >
        <div class="py-3">
          <dt class="text-[13px] font-semibold text-bw-gray">
            {{ t("bw.tx.note") }}
          </dt>
          <dd class="mt-1">
            <label for="bw-tx-note" class="sr-only">{{
              t("bw.tx.note")
            }}</label>
            <input
              id="bw-tx-note"
              :value="tx.memo"
              maxlength="80"
              :placeholder="t('bw.tx.notePlaceholder')"
              class="h-9 w-full rounded-md bg-transparent text-[15px] outline-none placeholder:text-bw-gray focus:bg-bw-field focus:px-2"
              @change="saveMemo"
            />
          </dd>
        </div>
        <div class="flex justify-between gap-4 py-3">
          <dt class="text-[15px] text-bw-muted">{{ t("bw.tx.date") }}</dt>
          <dd class="text-right text-[15px]">
            {{ new Date(tx.time).toLocaleString(locale) }}
          </dd>
        </div>
        <div
          v-if="tx.direction !== 'in'"
          class="flex justify-between gap-4 py-3"
        >
          <dt class="text-[15px] text-bw-muted">{{ t("bw.confirm.fee") }}</dt>
          <dd class="text-right text-[15px] tabular-nums">
            {{ tx.fee }} sats
            <span class="block text-[13px] text-bw-gray"
              >{{
                t("bw.fee.rate", { rate: Math.round(tx.feeRate * 10) / 10 })
              }}
              · {{ tx.vsize }} vB</span
            >
          </dd>
        </div>
        <div class="py-3">
          <dt
            class="flex items-center justify-between text-[13px] font-semibold text-bw-gray"
          >
            {{ t("bw.tx.txid") }}
            <button
              type="button"
              class="flex cursor-pointer items-center gap-1 rounded px-1 text-bw-blue focus-visible:outline-2 focus-visible:outline-bw-link"
              @click="copy(tx.txid)"
            >
              <BwIcon name="copy" class="size-4" />{{
                copied ? t("bw.common.copied") : t("bw.common.copy")
              }}
            </button>
          </dt>
          <dd class="mt-1 font-mono text-[13px] leading-relaxed break-all">
            {{ tx.txid }}
          </dd>
        </div>
        <div class="py-3">
          <dt class="text-[13px] font-semibold text-bw-gray">
            {{ t("bw.tx.inputs") }}
          </dt>
          <dd>
            <p v-if="tx.coinbase" class="mt-1 text-[14px]">
              {{ t("bw.tx.coinbase") }}
            </p>
            <ul v-else class="mt-1 flex flex-col gap-1.5">
              <li
                v-for="input in tx.raw.inputs"
                :key="`${input.txid}:${input.vout}`"
                class="flex justify-between gap-3 text-[13px]"
              >
                <span
                  class="min-w-0 truncate font-mono"
                  :class="
                    own(input.address)
                      ? 'font-semibold text-bw-navy'
                      : 'text-bw-muted'
                  "
                  >{{ input.address }}</span
                >
                <span class="shrink-0 tabular-nums">{{
                  formatBtc(input.value)
                }}</span>
              </li>
            </ul>
          </dd>
        </div>
        <div class="py-3">
          <dt class="text-[13px] font-semibold text-bw-gray">
            {{ t("bw.tx.outputs") }}
          </dt>
          <dd>
            <ul class="mt-1 flex flex-col gap-1.5">
              <li
                v-for="(output, index) in tx.raw.outputs"
                :key="index"
                class="flex justify-between gap-3 text-[13px]"
              >
                <span
                  class="min-w-0 truncate font-mono"
                  :class="
                    own(output.address)
                      ? 'font-semibold text-bw-navy'
                      : 'text-bw-muted'
                  "
                  >{{ output.address }}</span
                >
                <span class="shrink-0 tabular-nums">{{
                  formatBtc(output.value)
                }}</span>
              </li>
            </ul>
            <p class="mt-2 text-[12px] text-bw-gray">
              {{ t("bw.tx.ownHint") }}
            </p>
          </dd>
        </div>
      </dl>

      <div class="mt-6">
        <BwButton @click="openExplorer(`/tx/${tx.txid}`)">{{
          t("bw.tx.explorer")
        }}</BwButton>
      </div>
    </div>
    <div
      v-else
      class="flex flex-1 flex-col items-center justify-center px-8 text-center"
    >
      <p class="text-[17px] font-semibold">{{ t("bw.tx.goneTitle") }}</p>
      <p class="mt-2 text-[14px] leading-relaxed text-bw-gray">
        {{ t("bw.tx.goneBody") }}
      </p>
    </div>

    <BwFeeSheet
      v-if="tx"
      v-model:open="replaceOpen"
      v-model:rate="replaceRate"
      :vsize="tx.vsize"
      :minimum="Math.floor(tx.feeRate) + 1"
      :min-fee="tx.fee + tx.vsize + 1"
      :title="replaceMode === 'bump' ? t('bw.tx.bump') : t('bw.tx.cancel')"
      @picked="confirmOpen = true"
    />
    <BwSheet
      v-model:open="confirmOpen"
      :title="replaceMode === 'bump' ? t('bw.tx.bump') : t('bw.tx.cancel')"
    >
      <p class="text-[15px] leading-relaxed text-bw-muted">
        {{
          replaceMode === "bump"
            ? t("bw.tx.bumpBody", { rate: replaceRate })
            : t("bw.tx.cancelBody", { rate: replaceRate })
        }}
      </p>
      <p
        v-if="replacement && typeof replacement !== 'string'"
        class="mt-3 text-[15px] font-semibold tabular-nums"
      >
        {{ t("bw.tx.newFee", { fee: amount(replacement.fee, "sats") }) }}
      </p>
      <p class="mt-3 min-h-5 text-[13px] text-bw-out" role="alert">
        {{ replaceError }}
      </p>
      <BwButton
        class="mt-2"
        :loading="replacing"
        :disabled="!replacement || typeof replacement === 'string'"
        @click="broadcastReplacement"
      >
        {{ t("bw.confirm.send") }}
      </BwButton>
    </BwSheet>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

import { planReplacement, signPlan } from "~/utils/wallet";

const props = defineProps<{ walletId: string; txid: string }>();
const { t, locale } = useI18n();
const store = usePlaygroundStore();
const { replace } = useBlueWallet();
const { wallet: walletById } = useWallets();
const { openExplorer } = useShell();
const { amount, signed, fiatOf } = useBwFormat();

const wallet = computed(() => walletById(props.walletId));
const tx = computed(() =>
  wallet.value?.txs.value.find((entry) => entry.txid === props.txid)
);
const copied = ref(false);

const ballClass = computed(() => {
  if (tx.value?.pending) {
    return "bg-bw-light text-bw-blue";
  }
  return (tx.value?.amount ?? 0) >= 0
    ? "bg-bw-in-bg text-bw-in"
    : "bg-bw-out-bg text-bw-out";
});

const icon = computed(() => {
  if (tx.value?.pending) {
    return "clock";
  }
  return (tx.value?.amount ?? 0) >= 0 ? "receive" : "send";
});

const statusText = computed(() => {
  if (!tx.value) {
    return "";
  }
  if (tx.value.pending) {
    return t("bw.tx.pendingLong");
  }
  return t(
    "bw.tx.confirmations",
    { count: tx.value.confirmations },
    tx.value.confirmations
  );
});

function own(address: string): boolean {
  return wallet.value?.ownPath(address) !== undefined;
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 1800);
}

function saveMemo(event: Event) {
  const stored = store.value.wallets.find(
    (entry) => entry.id === props.walletId
  );
  if (stored && event.target instanceof HTMLInputElement) {
    stored.memos = { ...stored.memos, [props.txid]: event.target.value.trim() };
  }
}

// Bump fee / cancel: pick a rate first, then confirm.
const replaceMode = ref<"bump" | "cancel">("bump");
const replaceOpen = ref(false);
const confirmOpen = ref(false);
const replaceRate = ref(1);
const replacing = ref(false);
const replaceError = ref("");

function openReplace(mode: "bump" | "cancel") {
  replaceMode.value = mode;
  replaceRate.value = Math.floor(tx.value?.feeRate ?? 1) + 1;
  replaceError.value = "";
  replaceOpen.value = true;
}

const replacement = computed(() => {
  if (!tx.value || !wallet.value) {
    return null;
  }
  const spentHere = new Set(
    tx.value.raw.inputs.map((input) => `${input.txid}:${input.vout}`)
  );
  return planReplacement({
    changeAddress: wallet.value.changeAddress.value,
    extraCoins: wallet.value.spendable.value.filter(
      (coin) =>
        coin.confirmations > 0 && !spentHere.has(`${coin.txid}:${coin.vout}`)
    ),
    feeRate: replaceRate.value,
    mode: replaceMode.value,
    original: tx.value.raw,
    ownPath: (address) => wallet.value?.ownPath(address),
  });
});

async function broadcastReplacement() {
  const plan = replacement.value;
  const account = wallet.value?.account.value;
  if (!plan || typeof plan === "string" || !account) {
    replaceError.value = t("bw.send.insufficient");
    return;
  }
  replacing.value = true;
  replaceError.value = "";
  try {
    const result = signPlan(account, plan);
    await useConvexClient().mutation(api.txs.broadcast, { hex: result.hex });
    const stored = store.value.wallets.find(
      (entry) => entry.id === props.walletId
    );
    const memo = tx.value?.memo;
    if (stored && memo) {
      stored.memos = { ...stored.memos, [result.txid]: memo };
    }
    confirmOpen.value = false;
    // A cancel pays this wallet back; a bump still pays the recipients.
    const paid = plan.outputs
      .filter(
        (output) => replaceMode.value === "cancel" || !own(output.address)
      )
      .reduce((sum, output) => sum + output.value, 0);
    replace({
      amount: paid,
      fee: plan.fee,
      name: "success",
      txid: result.txid,
      walletId: props.walletId,
    });
  } catch (error) {
    replaceError.value = t(`errors.${errorCode(error)}`);
  } finally {
    replacing.value = false;
  }
}
</script>
