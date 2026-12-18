<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.confirm.title')" />
    <div
      v-if="plan"
      class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6"
    >
      <section
        class="rounded-lg border border-[#262626] bg-[#181818] px-4 py-4 text-center"
        :aria-labelledby="`${id}-amount`"
      >
        <h2 :id="`${id}-amount`" class="text-[13px] text-white/60">
          {{ t("blockstream.confirm.youSend") }}
        </h2>
        <p class="mt-1 text-[26px] leading-tight font-bold break-all">
          {{ format.amount(send.sending.value, { always: true }) }}
        </p>
        <p class="text-[14px] text-white/60">
          {{ format.fiat(send.sending.value, { always: true }) }}
        </p>
      </section>

      <section
        class="rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        :aria-labelledby="`${id}-to`"
      >
        <h2 :id="`${id}-to`" class="text-[13px] text-white/60">
          {{ t("blockstream.send.recipient") }}
        </h2>
        <BlockstreamAddress class="mt-1" :address="send.address.value" />
      </section>

      <dl
        class="grid gap-2 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3 text-[14px]"
      >
        <div class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.fee.network") }}</dt>
          <dd class="text-right">
            {{ format.amount(plan.fee, { always: true }) }}
            <span class="block text-[12px] text-white/50">{{
              format.feeRate(send.rate.value)
            }}</span>
          </dd>
        </div>
        <div class="flex justify-between gap-3 border-t border-[#262626] pt-2">
          <dt class="font-semibold">{{ t("blockstream.send.total") }}</dt>
          <dd class="text-right font-semibold">
            {{ format.amount(send.sending.value + plan.fee, { always: true }) }}
            <span class="block text-[12px] font-normal text-white/50">
              {{ format.fiat(send.sending.value + plan.fee, { always: true }) }}
            </span>
          </dd>
        </div>
      </dl>

      <div>
        <BlockstreamButton
          v-if="!noting && !send.draft.value.memo"
          size="small"
          variant="link"
          icon="note"
          @click="noting = true"
        >
          {{ t("blockstream.confirm.addNote") }}
        </BlockstreamButton>
        <label
          v-else
          class="flex flex-col gap-2 text-[13px] font-semibold text-white/70"
        >
          {{ t("blockstream.confirm.note") }}
          <textarea
            v-model="send.draft.value.memo"
            rows="2"
            maxlength="200"
            class="resize-none rounded-lg border border-[#404040] bg-[#181818] px-3 py-2 text-[14px] font-normal text-white outline-none focus:border-[#00BCFF]"
          />
        </label>
      </div>

      <template v-if="device">
        <div
          v-if="device.connection !== 'qr' && !jade.linked.value"
          class="rounded-lg border border-[#262626] bg-[#181818] p-4"
        >
          <p class="flex items-center gap-2 text-[15px] font-semibold">
            <BlockstreamIcon name="device" class="size-5 text-[#00BCFF]" />
            {{ t("blockstream.confirm.connectTitle") }}
          </p>
          <p class="mt-1 text-[13px] leading-relaxed text-white/65">
            {{
              device.connection === "usb"
                ? t("blockstream.confirm.connectUsb")
                : t("blockstream.confirm.connectBluetooth")
            }}
          </p>
          <BlockstreamButton
            v-if="device.connection === 'bluetooth'"
            class="mt-3"
            block
            size="medium"
            variant="outline"
            icon="bluetooth"
            @click="jade.reconnect()"
          >
            {{ t("blockstream.confirm.connect") }}
          </BlockstreamButton>
        </div>
        <BlockstreamHint v-else-if="device.connection === 'qr'">{{
          t("blockstream.confirm.qrLesson")
        }}</BlockstreamHint>
        <BlockstreamHint v-else>{{
          t("blockstream.confirm.jadeLesson")
        }}</BlockstreamHint>
      </template>

      <p
        v-if="error"
        class="text-center text-[14px] font-semibold text-[#FF6467]"
        role="alert"
      >
        {{ error }}
      </p>

      <div class="mt-auto pt-2">
        <BlockstreamButton
          v-if="device?.connection === 'qr'"
          block
          icon="qr"
          :loading="busy"
          @click="go"
        >
          {{ t("blockstream.confirm.qr") }}
        </BlockstreamButton>
        <BlockstreamButton
          v-else-if="desktop || device"
          block
          :loading="busy"
          :disabled="
            Boolean(device) &&
            device?.connection === 'usb' &&
            !jade.linked.value
          "
          @click="go"
        >
          {{
            device
              ? t("blockstream.confirm.onDevice")
              : t("blockstream.confirm.button")
          }}
        </BlockstreamButton>
        <BlockstreamSlideToSend v-else :busy="busy" @send="go" />
      </div>
    </div>
    <div
      v-else
      class="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <p class="text-[15px] text-white/65">
        {{ t("blockstream.confirm.gone") }}
      </p>
      <BlockstreamButton @click="app.pop()">{{
        t("blockstream.common.back")
      }}</BlockstreamButton>
    </div>

    <BlockstreamSheet
      v-model:open="qrChoice"
      :title="t('blockstream.qr.modeTitle')"
    >
      <p class="text-[14px] leading-relaxed text-white/70">
        {{ t("blockstream.qr.modeBody") }}
      </p>
      <div class="mt-4 flex flex-col gap-2">
        <BlockstreamRow
          icon="lock"
          :title="t('blockstream.qr.unlocked')"
          :subtitle="t('blockstream.qr.unlockedBody')"
          @click="toSign"
        />
        <BlockstreamRow
          icon="password"
          :title="t('blockstream.qr.pinUnlock')"
          :subtitle="t('blockstream.qr.pinUnlockBody')"
          @click="toUnlock"
        />
      </div>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
/**
 * Confirm: what leaves the wallet, then Slide to Send on the phone or
 * Confirm on the computer. A Jade wallet signs on the Jade.
 */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const jade = useBlockstreamJade();
const format = useBlockstreamFormat();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const id = useId();

const plan = computed(() => send.ready.value);
const device = computed(() => app.wallet.value?.device ?? null);
const noting = ref(false);
const busy = ref(false);
const error = ref("");
const qrChoice = ref(false);

async function go() {
  if (busy.value) {
    return;
  }
  busy.value = true;
  error.value = "";
  const amount = send.sending.value;
  const outcome = await send.send();
  busy.value = false;
  if (outcome.ok === "qr") {
    qrChoice.value = true;
    return;
  }
  if (outcome.ok) {
    send.finish(layout.value, outcome.txid, amount);
    return;
  }
  // An empty error means the device sheet already says what happened.
  error.value = outcome.error ? t(outcome.error) : "";
}

/** Jade is unlocked already: straight to the QR steps. */
function toSign() {
  qrChoice.value = false;
  app.push({ name: "qrSign" });
}

/** Unlock Jade by QR first, then sign. */
function toUnlock() {
  qrChoice.value = false;
  jade.startRelay();
  app.push({ name: "qrUnlock", after: "sign" });
}
</script>
