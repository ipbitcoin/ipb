<template>
  <div class="flex min-h-full flex-col gap-6 p-5 sm:p-6">
    <div>
      <p class="eyebrow">{{ t("faucet.eyebrow") }}</p>
      <h3
        class="mt-3 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-balance text-neutral-950"
      >
        {{ t("faucet.title") }}
      </h3>
      <p class="mt-2 text-[14px] leading-relaxed text-pretty text-neutral-600">
        {{ t("faucet.lead") }}
      </p>
    </div>

    <div
      v-if="status && !status.faucet.enabled"
      class="rounded-xl bg-neutral-100 p-4 text-[14px] text-neutral-700"
    >
      {{ t("faucet.off") }}
    </div>

    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="claim">
      <PlayAddressField
        v-model="address"
        :label="t('faucet.address')"
        :error="addressError"
        :disabled="busy"
      />
      <UiButton
        type="submit"
        variant="brand"
        size="lg"
        :arrow="!cooling"
        class="self-start"
        :loading="busy"
        :disabled="!status || cooling"
      >
        {{
          cooling
            ? t("faucet.readyAt", { time: formatClock(readyAt, locale) })
            : t("faucet.claim", { amount: amountLabel })
        }}
      </UiButton>
    </form>

    <div class="flex flex-col gap-3 empty:hidden">
      <p
        v-if="phase === 'working'"
        class="flex items-center gap-2 text-[13px] text-neutral-600 tabular-nums"
      >
        <span
          class="size-1.5 animate-pulse rounded-full bg-brand"
          aria-hidden="true"
        />
        <span role="status">{{ t("faucet.working") }}</span>
        <span aria-hidden="true">{{ formatHashrate(hashrate, locale) }}</span>
      </p>
      <p
        v-else-if="phase === 'sending'"
        role="status"
        class="text-[13px] text-neutral-600"
      >
        {{ t("faucet.sending") }}
      </p>
      <p
        v-if="failure"
        role="alert"
        class="rounded-xl bg-red-50 p-4 text-[14px] text-pretty text-red-800"
      >
        {{ failure }}
      </p>
      <div v-if="result" role="status" class="rounded-xl bg-brand-soft p-4">
        <p class="text-[14px] font-semibold text-neutral-950">
          {{
            t("faucet.sent", { amount: formatBtc(result.amount, { locale }) })
          }}
        </p>
        <p class="mt-1 text-[13px] text-pretty text-neutral-700">
          {{ t("faucet.sentHint") }}
        </p>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <UiButton
            size="sm"
            variant="primary"
            @click="openExplorer(`/tx/${result.txid}`)"
          >
            {{ t("faucet.viewTx") }}
          </UiButton>
          <span class="font-mono text-[12px] text-neutral-500">{{
            shortHash(result.txid)
          }}</span>
        </div>
      </div>
    </div>

    <dl
      class="mt-auto grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-black/6 text-[12px]"
    >
      <div class="bg-white p-3">
        <dt class="text-neutral-500">{{ t("faucet.perClaim") }}</dt>
        <dd
          class="mt-1 font-mono text-[13px] font-medium text-neutral-950 tabular-nums"
        >
          {{ amountLabel }}
        </dd>
      </div>
      <div class="bg-white p-3">
        <dt class="text-neutral-500">{{ t("faucet.cooldownLabel") }}</dt>
        <dd
          class="mt-1 font-mono text-[13px] font-medium text-neutral-950 tabular-nums"
        >
          {{
            status
              ? t("faucet.minutes", {
                  count: Math.round(status.faucet.addressCooldownSec / 60),
                })
              : "—"
          }}
        </dd>
      </div>
      <div class="bg-white p-3">
        <dt class="text-neutral-500">{{ t("faucet.proof") }}</dt>
        <dd
          class="mt-1 font-mono text-[13px] font-medium text-neutral-950 tabular-nums"
        >
          {{ status ? t("faucet.bits", { count: status.faucet.bits }) : "—" }}
        </dd>
      </div>
    </dl>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import {
  isTestnetAddress,
  isValidAddress,
  normalizeAddress,
} from "@ipb/playground-backend/shared/address";
import { faucetChallenge } from "@ipb/playground-backend/shared/pow";

type Phase = "idle" | "working" | "sending";

const { t, locale } = useI18n();
const status = useChainStatus();
const store = usePlaygroundStore();
const { faucetAddress, openExplorer } = useShell();
const convex = useConvexClient();
const pow = usePow();
const hashrate = pow.hashrate;
const now = useNow();

const address = ref(faucetAddress.value);
const touched = ref(false);
const phase = ref<Phase>("idle");
const result = ref<{ amount: number; txid: string } | null>(null);
const failure = ref("");
const busy = computed(() => phase.value !== "idle");

// Another app (BlueWallet's empty state) can hand over an address.
watch(faucetAddress, (value) => {
  if (value && !busy.value) {
    address.value = value;
    failure.value = "";
  }
});
watch(address, () => {
  touched.value = false;
});

// Ask before any work is done whether this address and device may claim yet.
const { data: readyData } = useLiveQuery(api.faucet.readyAt, () =>
  isValidAddress(address.value)
    ? {
        address: normalizeAddress(address.value),
        deviceId: store.value.deviceId,
      }
    : null
);
const readyAt = computed(() => readyData.value ?? 0);
const cooling = computed(() => readyAt.value > now.value);

const amountLabel = computed(() =>
  status.value
    ? `${formatBtc(status.value.faucet.amount, { locale: locale.value })} BTC`
    : "—"
);

function addressProblem(value: string): string {
  if (!value.trim()) {
    return t("faucet.needAddress");
  }
  if (isTestnetAddress(value)) {
    return t("faucet.testnet");
  }
  if (!isValidAddress(value)) {
    return t("errors.invalid-address");
  }
  return "";
}

const addressError = computed(() =>
  touched.value ? addressProblem(address.value) : ""
);

async function send(target: string, tipHash: string, nonce: number) {
  phase.value = "sending";
  try {
    result.value = await convex.mutation(api.faucet.claim, {
      address: target,
      deviceId: store.value.deviceId,
      nonce,
      tipHash,
    });
  } catch (error) {
    const code = errorCode(error);
    const retryAt = errorRetryAt(error);
    const time = retryAt ? formatClock(retryAt, locale.value) : "";
    if (code === "cooldown" && retryAt) {
      failure.value = t("faucet.cooldown", { time });
    } else if (code === "faucet-busy" && retryAt) {
      failure.value = t("faucet.busy", { time });
    } else {
      failure.value = t(`errors.${code}`);
    }
  } finally {
    phase.value = "idle";
  }
}

function claim() {
  touched.value = true;
  failure.value = "";
  const chain = status.value;
  if (!chain || cooling.value || addressProblem(address.value)) {
    return;
  }
  const target = normalizeAddress(address.value);
  const tipHash = chain.tipHash;
  phase.value = "working";
  pow.start({
    bits: chain.faucet.bits,
    challenge: faucetChallenge(tipHash, target),
    onFound: (nonce) => {
      void send(target, tipHash, nonce);
    },
    once: true,
  });
}

onBeforeUnmount(() => pow.stop());
</script>
