<template>
  <form class="h-full" novalidate @submit.prevent="next(text)">
    <BevolutScreen
      :title="t('bevolut.crypto.sendTitle')"
      :lead="t('bevolut.send.lead')"
      @back="pop"
    >
      <BevolutFrozen v-if="account.frozen" class="mt-5" />
      <div
        class="mt-5 flex items-center gap-2 rounded-2xl bg-bv-card pr-2 pl-4 ring-1 transition-shadow duration-150 focus-within:ring-bv-link"
        :class="problem ? 'ring-bv-down' : 'ring-transparent'"
      >
        <label class="min-w-0 flex-1 py-2.5">
          <span class="block text-[13px] text-bv-muted">{{
            t("bevolut.send.address")
          }}</span>
          <input
            v-model="text"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            placeholder="bc1q…"
            class="mt-0.5 w-full bg-transparent text-[16px] outline-none placeholder:text-white/55"
            :aria-invalid="problem ? 'true' : undefined"
            :aria-describedby="problemId"
          />
        </label>
        <BevolutRoundButton
          icon="scan"
          :label="t('bevolut.send.scan')"
          @click="scanning = true"
        />
      </div>
      <p
        :id="problemId"
        class="mt-2 min-h-5 px-1 text-[14px] text-pretty text-bv-down"
        aria-live="polite"
      >
        {{ problem }}
      </p>

      <template v-if="own.length > 0">
        <h2 class="mt-3 mb-2 px-1 text-[15px] text-bv-muted">
          {{ t("bevolut.send.own") }}
        </h2>
        <BevolutCard>
          <BevolutMenuRow
            v-for="wallet in own"
            :key="wallet.id"
            :title="wallet.label"
            :hint="shortHash(wallet.address)"
            @click="next(wallet.address, wallet)"
          >
            <template #icon
              ><PlayAppIcon
                :app="wallet.app"
                class="size-10 shrink-0 rounded-full"
            /></template>
          </BevolutMenuRow>
        </BevolutCard>
      </template>
      <template v-if="recent.length > 0">
        <h2 class="mt-5 mb-2 px-1 text-[15px] text-bv-muted">
          {{ t("bevolut.send.recent") }}
        </h2>
        <BevolutCard>
          <BevolutMenuRow
            v-for="address in recent"
            :key="address"
            icon="bitcoin"
            :title="shortHash(address)"
            :hint="
              account.verified.includes(address)
                ? t('bevolut.check.passed')
                : ''
            "
            @click="next(address)"
          />
        </BevolutCard>
      </template>
      <BevolutNotice
        v-if="own.length === 0 && recent.length === 0"
        class="mt-2"
        icon="bitcoin"
      >
        {{ t("bevolut.send.noWallet") }}
        <button
          type="button"
          class="mt-1.5 block cursor-pointer rounded font-semibold text-bv-link focus-visible:outline-2 focus-visible:outline-bv-link"
          @click="openApp('bluewallet')"
        >
          {{ t("bevolut.send.openWallet") }}
        </button>
      </BevolutNotice>
      <template #footer>
        <div class="flex">
          <BevolutButton
            type="submit"
            :disabled="!text.trim() || account.frozen"
          >
            {{ t("bevolut.common.continue") }}
          </BevolutButton>
        </div>
      </template>
    </BevolutScreen>
  </form>

  <BevolutSheet v-model:open="scanning" :title="t('bevolut.send.scan')">
    <BevolutScanner @read="scanned" />
  </BevolutSheet>
</template>

<script setup lang="ts">
import {
  isTestnetAddress,
  isValidAddress,
} from "@ipb/playground-backend/shared/address";
import { parsePaymentRequest } from "@ipb/playground-backend/shared/bip21";

import type { BevolutAccount, BevolutTransfer } from "~/composables/useBevolut";

const props = defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { place, pop, push } = useBevolut();
const { openApp } = useShell();
const own = useOwnAddresses();
const problemId = useId();

const here = place();
const text = ref(here.text);
const problem = ref("");
const scanning = ref(false);
watch(text, (value) => {
  here.text = value;
  problem.value = "";
});

/** Addresses paid before, newest first, that no wallet above lists. */
const recent = computed(() => {
  const listed = new Set(own.value.map((wallet) => wallet.address));
  const addresses = props.account.entries.flatMap((entry) =>
    entry.kind === "withdrawal" && entry.address ? [entry.address] : []
  );
  return [...new Set(addresses)]
    .filter((address) => !listed.has(address))
    .slice(0, 4);
});

function next(
  input: string,
  wallet: Pick<BevolutTransfer, "app" | "label"> = {}
) {
  if (props.account.frozen) {
    problem.value = t("errors.bank-frozen");
    return;
  }
  const { address, amount } = parsePaymentRequest(input);
  if (isTestnetAddress(address)) {
    problem.value = t("faucet.testnet");
  } else if (!isValidAddress(address)) {
    problem.value = t("errors.invalid-address");
  } else if (address === props.account.address) {
    problem.value = t("bevolut.send.self");
  } else {
    const { app, label } = wallet;
    push({
      name: "sendAmount",
      transfer: { address, app, asked: amount, label },
    });
  }
}

function scanned(parts: string[]) {
  const [first = ""] = parts;
  scanning.value = false;
  text.value = first;
  void nextTick(() => next(first));
}
</script>
