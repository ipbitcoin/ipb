<template>
  <div v-if="wallet" class="flex h-full flex-col">
    <BwHeader :title="t('bw.confirm.title')" />
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-6 pb-6">
      <template v-if="plan && typeof plan !== 'string'">
        <p class="text-center">
          <span
            class="block text-[36px] leading-tight font-bold tabular-nums"
            >{{ formatBtc(paid) }}</span
          >
          <span class="text-[16px] font-semibold">BTC</span>
          <span class="mt-1 block text-[14px] text-bw-gray tabular-nums">{{
            fiatOf(paid)
          }}</span>
        </p>
        <dl class="mt-8 flex flex-col gap-5">
          <div>
            <dt
              class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
            >
              {{ t("bw.confirm.to") }}
            </dt>
            <dd class="mt-1 font-mono text-[14px] leading-relaxed break-all">
              {{ draft.to }}
            </dd>
          </div>
          <div class="flex justify-between gap-4">
            <dt class="text-[15px] text-bw-muted">{{ t("bw.confirm.fee") }}</dt>
            <dd class="text-right text-[15px] font-semibold tabular-nums">
              {{ plan.fee }} sats
              <span class="block text-[13px] font-normal text-bw-gray"
                >{{ t("bw.fee.rate", { rate: draft.feeRate }) }} ·
                {{ fiatOf(plan.fee) }}</span
              >
            </dd>
          </div>
          <div
            class="flex justify-between gap-4 border-t border-bw-border pt-4"
          >
            <dt class="text-[15px] text-bw-muted">
              {{ t("bw.confirm.total") }}
            </dt>
            <dd class="text-right text-[15px] font-bold tabular-nums">
              {{ formatBtc(paid + plan.fee) }} BTC
            </dd>
          </div>
          <div v-if="draft.memo" class="flex justify-between gap-4">
            <dt class="text-[15px] text-bw-muted">{{ t("bw.send.memo") }}</dt>
            <dd class="text-right text-[15px]">{{ draft.memo }}</dd>
          </div>
        </dl>
      </template>
      <p v-else class="text-center text-[15px] text-bw-out">
        {{ t("bw.send.insufficient") }}
      </p>

      <div class="mt-auto pt-6">
        <p
          class="mb-3 min-h-5 text-center text-[13px] text-bw-out"
          role="alert"
        >
          {{ problem }}
        </p>
        <BwButton
          :disabled="!plan || typeof plan === 'string'"
          :loading="sending"
          @click="send"
        >
          {{ t("bw.confirm.send") }}
        </BwButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

import type { SendDraft } from "~/composables/useBlueWallet";
import { outpointOf, planPayment, signPlan } from "~/utils/wallet";

const props = defineProps<{ walletId: string; draft: SendDraft }>();
const { t } = useI18n();
const { replace, coinSelection } = useBlueWallet();
const { wallet: walletById } = useWallets();
const { fiatOf } = useBwFormat();
const store = usePlaygroundStore();

const wallet = computed(() => walletById(props.walletId));
const sending = ref(false);
const problem = ref("");

const plan = computed(() => {
  if (!wallet.value) {
    return null;
  }
  const all = wallet.value.coins.value;
  const picked = new Set(props.draft.coins);
  const coins =
    picked.size > 0
      ? all.filter((coin) => picked.has(outpointOf(coin)) && !coin.immature)
      : wallet.value.spendable.value;
  return planPayment({
    amount: props.draft.amount,
    changeAddress: wallet.value.changeAddress.value,
    coins,
    feeRate: props.draft.feeRate,
    to: props.draft.to,
  });
});

const paid = computed(() =>
  plan.value && typeof plan.value !== "string"
    ? (plan.value.outputs.find((output) => output.address === props.draft.to)
        ?.value ?? 0)
    : 0
);

async function send() {
  const current = plan.value;
  const account = wallet.value?.account.value;
  if (!current || typeof current === "string" || !account) {
    return;
  }
  sending.value = true;
  problem.value = "";
  try {
    const signed = signPlan(account, current);
    await useConvexClient().mutation(api.txs.broadcast, { hex: signed.hex });
    const stored = store.value.wallets.find(
      (entry) => entry.id === props.walletId
    );
    if (stored && props.draft.memo) {
      stored.memos = { ...stored.memos, [signed.txid]: props.draft.memo };
    }
    coinSelection.value = Object.fromEntries(
      Object.entries(coinSelection.value).filter(
        ([id]) => id !== props.walletId
      )
    );
    replace({
      amount: paid.value,
      fee: current.fee,
      name: "success",
      txid: signed.txid,
      walletId: props.walletId,
    });
  } catch (error) {
    problem.value = t(`errors.${errorCode(error)}`);
  } finally {
    sending.value = false;
  }
}
</script>
