<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.receive.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <div
        class="flex items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
      >
        <BlockstreamCoinIcon asset="bitcoin" class="size-8 shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="text-[15px] font-semibold">Bitcoin</p>
          <p class="truncate text-[13px] text-white/60">
            {{ app.wallet.value?.name }}
          </p>
        </div>
      </div>

      <template v-if="address">
        <div
          class="flex flex-col items-center gap-4 rounded-lg border border-[#262626] bg-[#181818] px-4 py-5"
        >
          <button
            type="button"
            class="cursor-zoom-in rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4FD1FF]"
            :aria-label="t('blockstream.receive.bigger')"
            @click="big = true"
          >
            <BlockstreamQr
              :parts="[app.receiveText.value]"
              :label="t('blockstream.receive.qrLabel')"
              brackets
              class="w-[220px] max-w-full"
            />
          </button>
          <BlockstreamAddress :address="address" centered />
          <p
            v-if="app.receive.value.amount"
            class="flex items-center gap-2 rounded-full bg-[#062F4A] py-1 pr-1 pl-3 text-[13px] font-semibold text-[#00BCFF]"
          >
            {{
              t("blockstream.receive.requested", {
                amount: format.amount(app.receive.value.amount, {
                  always: true,
                }),
              })
            }}
            <button
              type="button"
              class="grid size-6 cursor-pointer place-items-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
              :aria-label="t('blockstream.receive.clearAmount')"
              @click="app.receive.value.amount = null"
            >
              <BlockstreamIcon name="close" class="size-3.5" />
            </button>
          </p>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="action in actions"
            :key="action.key"
            type="button"
            class="flex h-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-[#262626] bg-[#181818] text-[12px] font-semibold transition-colors duration-100 hover:bg-[#2F2F2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
            @click="action.go()"
          >
            <BlockstreamIcon
              :name="action.icon"
              class="size-5 text-[#00BCFF]"
            />
            {{ action.label }}
          </button>
        </div>

        <template v-if="device">
          <BlockstreamButton
            v-if="device.connection !== 'qr'"
            block
            variant="outline"
            icon="device"
            :loading="verifying"
            @click="verify"
          >
            {{ t("blockstream.receive.verify") }}
          </BlockstreamButton>
          <BlockstreamHint v-else>{{
            t("blockstream.receive.verifyQr")
          }}</BlockstreamHint>
        </template>

        <BlockstreamHint>
          {{ t("blockstream.receive.lesson") }}
          <button
            type="button"
            class="cursor-pointer font-semibold text-[#00BCFF] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
            @click="shell.openFaucet(address)"
          >
            {{ t("blockstream.receive.faucet") }}
          </button>
        </BlockstreamHint>
      </template>
      <div
        v-else
        class="flex flex-1 items-center justify-center gap-2 text-white/60"
        role="status"
      >
        <BlockstreamSpinner class="size-5" />
        {{ t("blockstream.receive.loading") }}
      </div>
    </div>

    <BlockstreamSheet
      v-model:open="big"
      :title="t('blockstream.receive.title')"
    >
      <BlockstreamQr
        :parts="[app.receiveText.value]"
        :label="t('blockstream.receive.qrLabel')"
        class="mx-auto w-full max-w-[340px]"
      />
      <BlockstreamAddress :address="address" centered class="mt-4" />
    </BlockstreamSheet>

    <BlockstreamSheet
      v-model:open="asking"
      :title="t('blockstream.receive.request')"
    >
      <form class="flex flex-col gap-3" @submit.prevent="saveAmount">
        <label
          class="flex flex-col gap-2 text-[13px] font-semibold text-white/70"
        >
          {{
            t("blockstream.receive.amountLabel", { unit: format.unitLabel() })
          }}
          <input
            v-model="amountText"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            data-autofocus
            class="h-12 rounded-lg border border-[#404040] bg-[#181818] px-4 text-[18px] font-semibold text-white outline-none focus:border-[#00BCFF]"
            :aria-invalid="amountText && !requested ? 'true' : undefined"
          />
        </label>
        <p v-if="requested" class="text-[13px] text-white/60">
          {{ format.fiat(requested, { always: true }) }}
        </p>
        <p
          v-else-if="amountText"
          class="text-[13px] text-[#FF6467]"
          role="alert"
        >
          {{ t("blockstream.send.badAmount") }}
        </p>
        <BlockstreamButton
          class="mt-2"
          block
          :disabled="!requested"
          @click="saveAmount"
        >
          {{ t("blockstream.common.save") }}
        </BlockstreamButton>
      </form>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
import { parseUnitAmount, unitInput } from "~/utils/blockstream";
import type { BlockstreamIcon } from "~/utils/blockstream";

/**
 * Receive: a fresh address as QR and text, an amount to ask for, a new
 * address, and checking it on Jade.
 */
const { t } = useI18n();
const app = useBlockstream();
const jade = useBlockstreamJade();
const format = useBlockstreamFormat();
const shell = useShell();

const big = ref(false);
const asking = ref(false);
const amountText = ref("");
const verifying = ref(false);

const address = computed(() => app.receiveEntry.value?.address ?? "");
const device = computed(() => app.wallet.value?.device ?? null);
const requested = computed(() =>
  parseUnitAmount(amountText.value, format.unit.value)
);

function askAmount() {
  const current = app.receive.value.amount;
  amountText.value = current
    ? unitInput(current, format.unit.value, format.separator.value)
    : "";
  asking.value = true;
}

function saveAmount() {
  if (!requested.value) {
    return;
  }
  app.receive.value.amount = requested.value;
  asking.value = false;
}

/** Shows the next unused address, as the real app's refresh does. */
function newAddress() {
  app.receive.value.offset += 1;
  app.toast("blockstream.receive.newAddress");
}

const actions = computed<
  { key: string; label: string; icon: BlockstreamIcon; go: () => void }[]
>(() => [
  {
    go: () => app.copy(app.receiveText.value),
    icon: "copy",
    key: "copy",
    label: t("blockstream.receive.copy"),
  },
  {
    go: askAmount,
    icon: "coins",
    key: "amount",
    label: t("blockstream.receive.request"),
  },
  {
    go: newAddress,
    icon: "refresh",
    key: "new",
    label: t("blockstream.receive.new"),
  },
]);

async function verify() {
  const entry = app.receiveEntry.value;
  const id = app.wallet.value?.id;
  if (!entry || !id) {
    return;
  }
  verifying.value = true;
  const ok = await jade.verifyAddress(id, entry.index, entry.address);
  verifying.value = false;
  if (ok) {
    app.toast("blockstream.receive.verified");
  }
}
</script>
