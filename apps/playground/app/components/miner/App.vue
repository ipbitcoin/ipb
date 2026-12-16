<template>
  <div class="flex min-h-full flex-col gap-6 p-5 sm:p-6">
    <div>
      <p class="eyebrow">{{ t("miner.eyebrow") }}</p>
      <h3
        class="mt-3 text-[22px] leading-tight font-semibold tracking-[-0.02em] text-balance text-neutral-950"
      >
        {{ t("miner.title") }}
      </h3>
      <p class="mt-2 text-[14px] leading-relaxed text-pretty text-neutral-600">
        {{ t("miner.lead", { bonus: status?.miner.bonusSec ?? 3 }) }}
      </p>
    </div>

    <div
      class="relative overflow-hidden rounded-2xl bg-neutral-950 p-5 text-white"
      :class="active ? '' : 'opacity-90'"
    >
      <div
        class="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,oklch(1_0_0/0.06)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/0.06)_1px,transparent_1px)] bg-size-[22px_22px]"
        aria-hidden="true"
      />
      <div class="relative flex items-center justify-between gap-3">
        <p
          role="status"
          class="font-mono text-[11px] tracking-[0.14em] text-white/60 uppercase"
        >
          {{ stateLabel }}
        </p>
        <span
          class="size-2 rounded-full"
          :class="
            active && !waiting
              ? 'bg-brand motion-safe:animate-pulse'
              : 'bg-white/25'
          "
          aria-hidden="true"
        />
      </div>
      <p
        class="relative mt-3 font-mono text-[32px] leading-none font-medium tracking-[-0.02em] tabular-nums"
      >
        {{
          formatHashrate(active && !waiting ? pow.hashrate.value : 0, locale)
        }}
      </p>
      <dl class="relative mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-[12px]">
        <div>
          <dt class="text-white/55">{{ t("miner.yourShares") }}</dt>
          <dd class="mt-0.5 font-mono text-[15px] tabular-nums">
            {{ yourShares
            }}<span class="text-white/45">
              / {{ status?.miner.roundShares ?? 0 }}</span
            >
          </dd>
        </div>
        <div>
          <dt class="text-white/55">{{ t("miner.nextBlock") }}</dt>
          <dd class="mt-0.5 font-mono text-[15px] tabular-nums">
            {{
              status
                ? status.paused
                  ? t("shell.paused")
                  : countdown(status.nextBlockAt, now)
                : "—"
            }}
          </dd>
        </div>
        <div>
          <dt class="text-white/55">{{ t("miner.estimate") }}</dt>
          <dd class="mt-0.5 font-mono text-[15px] tabular-nums">
            {{ estimateLabel }}
          </dd>
        </div>
        <div>
          <dt class="text-white/55">{{ t("miner.session") }}</dt>
          <dd class="mt-0.5 font-mono text-[15px] tabular-nums">
            {{ accepted
            }}<span v-if="stale" class="text-white/45">
              · {{ t("miner.stale", { count: stale }) }}</span
            >
          </dd>
        </div>
      </dl>
    </div>

    <form class="flex flex-col gap-4" novalidate @submit.prevent="toggle">
      <PlayAddressField
        v-model="payout"
        :label="t('miner.payout')"
        :error="addressError"
        :disabled="active"
      />
      <UiButton
        type="submit"
        :variant="active ? 'outline' : 'primary'"
        size="lg"
        :arrow="!active"
        class="self-start"
        :disabled="!status"
      >
        {{ active ? t("miner.stop") : t("miner.start") }}
      </UiButton>
    </form>

    <p class="mt-auto text-[13px] leading-relaxed text-pretty text-neutral-500">
      {{ t("miner.maturity") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import {
  isTestnetAddress,
  isValidAddress,
  normalizeAddress,
} from "@ipb/playground-backend/shared/address";
import { blockSubsidy } from "@ipb/playground-backend/shared/policy";
import { minerChallenge } from "@ipb/playground-backend/shared/pow";

const { t, locale } = useI18n();
const status = useChainStatus();
const store = usePlaygroundStore();
const convex = useConvexClient();
const pow = usePow();
const now = useNow();
const { list } = useWallets();

const payout = computed({
  get: () => store.value.minerAddress,
  set: (value: string) => {
    store.value.minerAddress = value;
  },
});

// First visit: pay the first BlueWallet wallet, if there is one.
watchEffect(() => {
  if (!store.value.minerAddress) {
    const address = list.value[0]?.receiveAddress.value;
    if (address) {
      store.value.minerAddress = address;
    }
  }
});

/** The user wants to mine; `waiting` is a pause for the round limit or a hidden tab. */
const active = ref(false);
const limited = ref(false);
const hidden = ref(document.hidden);
const touched = ref(false);
const accepted = ref(0);
const stale = ref(0);
/** Shares accepted for the current tip. */
const roundShares = ref<{ tipHash: string; count: number }>({
  count: 0,
  tipHash: "",
});

const waiting = computed(() => limited.value || hidden.value);
const yourShares = computed(() =>
  status.value && roundShares.value.tipHash === status.value.tipHash
    ? roundShares.value.count
    : 0
);

const stateLabel = computed(() => {
  if (!active.value) {
    return t("miner.idle");
  }
  if (hidden.value) {
    return t("miner.hidden");
  }
  if (limited.value) {
    return t("miner.limit");
  }
  return t("miner.mining");
});

const estimateLabel = computed(() => {
  const chain = status.value;
  if (!chain || yourShares.value === 0) {
    return "—";
  }
  const reward = blockSubsidy(chain.tipHeight + 1) + chain.mempool.fees;
  const pool = reward - Math.floor((reward * chain.miner.cutPct) / 100);
  const share = Math.floor(
    (pool * yourShares.value) / Math.max(chain.miner.roundShares, 1)
  );
  return `${formatBtc(share, { locale: locale.value })} BTC`;
});

watch(payout, () => {
  touched.value = false;
});

function addressProblem(value: string): string {
  if (!value.trim()) {
    return t("miner.needAddress");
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
  touched.value ? addressProblem(payout.value) : ""
);

function toggle() {
  if (active.value) {
    active.value = false;
    return;
  }
  touched.value = true;
  if (!addressProblem(payout.value)) {
    active.value = true;
  }
}

async function submit(address: string, tipHash: string, nonce: number) {
  const result = await convex.mutation(api.miner.submitShare, {
    address,
    nonce,
    tipHash,
  });
  if (result.status === "accepted") {
    accepted.value += 1;
    roundShares.value =
      roundShares.value.tipHash === tipHash
        ? { count: roundShares.value.count + 1, tipHash }
        : { count: 1, tipHash };
  } else if (result.status === "stale") {
    stale.value += 1;
  } else if (result.status === "limit") {
    limited.value = true;
  }
}

// One job per tip: a new block makes the old work stale, so it restarts.
watch(
  () =>
    [
      active.value,
      waiting.value,
      status.value?.tipHash,
      status.value?.miner.bits,
    ] as const,
  ([on, paused, tipHash, bits], previous) => {
    if (previous && previous[2] !== tipHash) {
      limited.value = false;
    }
    if (!on || paused || !tipHash || bits === undefined) {
      pow.stop();
      return;
    }
    const address = normalizeAddress(payout.value);
    pow.start({
      bits,
      challenge: minerChallenge(tipHash, address),
      onFound: (nonce) => {
        submit(address, tipHash, nonce).catch(() => {
          stale.value += 1;
        });
      },
      once: false,
    });
  }
);

function onVisibility() {
  hidden.value = document.hidden;
}
document.addEventListener("visibilitychange", onVisibility);
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", onVisibility);
  pow.stop();
});
</script>
