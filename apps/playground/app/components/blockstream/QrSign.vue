<template>
  <div class="flex h-full flex-col" :class="light && 'bg-white text-[#0A0A0A]'">
    <BlockstreamHeader
      :title="t('blockstream.qr.signTitle')"
      :light="light"
      :on-back="signing?.step === 2 ? toStepOne : undefined"
    />
    <div
      v-if="signing"
      class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6"
    >
      <p
        class="text-[13px] font-bold tracking-widest uppercase"
        :class="light ? 'text-[#0A0A0A]/60' : 'text-[#00BCFF]'"
      >
        {{ t("blockstream.qr.step", { step: signing.step, steps: 2 }) }}
      </p>

      <template v-if="signing.step === 1">
        <p class="text-[20px] leading-snug font-bold">
          {{ t("blockstream.qr.showTitle") }}
        </p>
        <BlockstreamQr
          :parts="send.qrParts.value"
          :label="t('blockstream.qr.psbtLabel')"
          class="mx-auto w-full max-w-[300px]"
        />
        <ol
          class="list-decimal space-y-1 pl-5 text-[14px] leading-relaxed"
          :class="light ? 'text-[#0A0A0A]/75' : 'text-white/75'"
        >
          <li>{{ t("blockstream.qr.show1") }}</li>
          <li>{{ t("blockstream.qr.show2") }}</li>
          <li>{{ t("blockstream.qr.show3") }}</li>
        </ol>
        <dl
          class="grid gap-1 rounded-lg px-4 py-3 text-[14px]"
          :class="
            light ? 'bg-[#F5F5F5]' : 'border border-[#404040] bg-[#181818]'
          "
        >
          <div class="flex justify-between gap-3">
            <dt :class="light ? 'text-[#0A0A0A]/60' : 'text-white/60'">
              {{ t("blockstream.confirm.youSend") }}
            </dt>
            <dd class="font-semibold">
              {{ format.amount(signing.summary.amount, { always: true }) }}
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt :class="light ? 'text-[#0A0A0A]/60' : 'text-white/60'">
              {{ t("blockstream.fee.network") }}
            </dt>
            <dd class="font-semibold">
              {{ format.amount(signing.summary.fee, { always: true }) }}
            </dd>
          </div>
        </dl>
        <div class="mt-auto pt-2">
          <BlockstreamButton
            block
            :variant="light ? 'dark' : 'primary'"
            @click="toStepTwo"
          >
            {{ t("blockstream.common.next") }}
          </BlockstreamButton>
        </div>
      </template>

      <template v-else>
        <p class="text-[20px] leading-snug font-bold">
          {{ t("blockstream.qr.scanTitle") }}
        </p>
        <p class="text-[14px] leading-relaxed text-white/65">
          {{ t("blockstream.qr.scanBody") }}
        </p>
        <BlockstreamScanner @read="onRead" />
        <p
          v-if="busy"
          class="flex items-center gap-2 text-[14px] text-white/70"
          role="status"
        >
          <BlockstreamSpinner class="size-4" />
          {{ t("blockstream.confirm.sending") }}
        </p>
        <p
          v-if="error"
          class="text-[14px] font-semibold text-[#FF6467]"
          role="alert"
        >
          {{ error }}
        </p>
        <BlockstreamHint>{{ t("blockstream.qr.lesson") }}</BlockstreamHint>
      </template>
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
  </div>
</template>

<script setup lang="ts">
/**
 * Sign transaction via QR: the PSBT as an animated code for Jade's
 * camera, then Jade's signed PSBT read back and broadcast.
 */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const format = useBlockstreamFormat();
const layout = useBlockstreamLayout();

const signing = computed(() => send.qr.value);
/** White for the QR step on the phone, as Android; dark on the desktop. */
const light = computed(
  () => layout.value === "mobile" && signing.value?.step === 1
);
const statusLight = useBlockstreamStatusLight();
watchEffect(() => {
  statusLight.value = light.value;
});
onBeforeUnmount(() => {
  statusLight.value = false;
});
const busy = ref(false);
const error = ref("");

function toStepTwo() {
  if (send.qr.value) {
    send.qr.value.step = 2;
  }
  error.value = "";
}

function toStepOne() {
  if (send.qr.value) {
    send.qr.value.step = 1;
  }
}

async function onRead(parts: string[]) {
  if (busy.value) {
    return;
  }
  busy.value = true;
  error.value = "";
  const outcome = await send
    .takeSigned(parts)
    .catch(() => ({ error: "wrong", ok: false }) as const)
    .finally(() => {
      busy.value = false;
    });
  if (outcome.ok) {
    send.finish(layout.value, outcome.txid, outcome.amount);
    return;
  }
  const known = ["wrong", "mismatch", "unsigned"];
  error.value = known.includes(outcome.error)
    ? t(`blockstream.qr.${outcome.error}`)
    : t(outcome.error);
}
</script>
