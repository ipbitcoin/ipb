<template>
  <div class="flex flex-col gap-6">
    <section
      class="rounded-lg border border-[#262626] bg-[#181818] p-4"
      :aria-labelledby="`${id}-level`"
    >
      <div class="flex items-center gap-3">
        <span
          class="grid size-12 shrink-0 place-items-center rounded-full bg-[#062F4A]"
        >
          <BlockstreamIcon
            :name="jadeWallet ? 'device' : 'phone'"
            class="size-6 text-[#00BCFF]"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p
            class="text-[12px] font-semibold tracking-wide text-[#00BCFF] uppercase"
          >
            {{ t("blockstream.security.level", { level: jadeWallet ? 2 : 1 }) }}
          </p>
          <h2 :id="`${id}-level`" class="text-[17px] font-bold">
            {{
              jadeWallet
                ? t("blockstream.security.hardware")
                : t("blockstream.security.mobile")
            }}
          </h2>
        </div>
      </div>
      <p class="mt-3 text-[14px] leading-relaxed text-white/70">
        {{
          jadeWallet
            ? t("blockstream.security.hardwareBody")
            : t("blockstream.security.mobileBody")
        }}
      </p>
      <div class="mt-3 flex flex-wrap gap-2">
        <BlockstreamButton size="small" variant="link" @click="compare = true">
          {{ t("blockstream.security.compare") }}
        </BlockstreamButton>
      </div>
      <BlockstreamButton
        v-if="!jadeWallet"
        class="mt-3"
        block
        size="medium"
        variant="outline"
        @click="app.push({ name: 'jadeIntro' })"
      >
        {{ t("blockstream.security.upgrade") }}
      </BlockstreamButton>
    </section>

    <template v-if="!jadeWallet">
      <section :aria-labelledby="`${id}-unlock`">
        <h2
          :id="`${id}-unlock`"
          class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
        >
          {{ t("blockstream.security.unlock") }}
        </h2>
        <div class="flex flex-col gap-2">
          <BlockstreamRow
            icon="fingerprint"
            :title="t('blockstream.security.biometrics')"
            :subtitle="t('blockstream.security.biometricsBody')"
            unavailable
          />
          <BlockstreamRow
            icon="password"
            :title="t('blockstream.security.pin')"
            :subtitle="t('blockstream.security.pinBody')"
            @click="app.push({ mnemonic: '', name: 'pin', purpose: 'change' })"
          />
        </div>
      </section>
      <section :aria-labelledby="`${id}-recovery`">
        <h2
          :id="`${id}-recovery`"
          class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
        >
          {{ t("blockstream.security.recovery") }}
        </h2>
        <BlockstreamRow
          icon="key"
          :title="t('blockstream.security.phrase')"
          :subtitle="t('blockstream.security.phraseBody')"
          :tag="
            app.wallet.value?.backedUp
              ? ''
              : t('blockstream.security.notBackedUp')
          "
          @click="app.push({ name: 'backup' })"
        />
      </section>
      <BlockstreamHint>{{
        t("blockstream.security.mobileLesson")
      }}</BlockstreamHint>
    </template>

    <template v-else>
      <section :aria-labelledby="`${id}-jade`">
        <h2
          :id="`${id}-jade`"
          class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
        >
          {{ t("blockstream.security.yourJade") }}
        </h2>
        <div class="flex flex-col gap-2">
          <div
            class="flex items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3.5"
          >
            <BlockstreamIcon
              :name="connectionIcon"
              class="size-6 shrink-0 text-white/85"
            />
            <div class="min-w-0 flex-1">
              <p class="text-[15px] font-semibold">{{ deviceName }}</p>
              <p class="text-[13px] text-white/60">{{ connectionText }}</p>
            </div>
            <span
              class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="
                jade.linked.value
                  ? 'bg-[#032E15] text-[#05DF72]'
                  : 'bg-[#262626] text-white/60'
              "
            >
              {{ badge }}
            </span>
          </div>
          <BlockstreamButton
            v-if="!jade.linked.value && device?.connection === 'bluetooth'"
            block
            size="medium"
            variant="outline"
            icon="bluetooth"
            @click="jade.reconnect()"
          >
            {{ t("blockstream.jade.connect") }}
          </BlockstreamButton>
          <BlockstreamRow
            icon="sealCheck"
            :title="t('blockstream.security.genuine')"
            unavailable
          />
          <BlockstreamRow
            icon="cpu"
            :title="t('blockstream.security.firmware')"
            unavailable
          />
        </div>
      </section>
      <BlockstreamHint>
        {{
          device?.connection === "qr"
            ? t("blockstream.security.qrLesson")
            : t("blockstream.security.jadeLesson")
        }}
      </BlockstreamHint>
    </template>

    <BlockstreamSheet
      v-model:open="compare"
      :title="t('blockstream.security.compare')"
    >
      <div class="grid gap-3">
        <div
          v-for="level in LEVELS"
          :key="level.level"
          class="rounded-lg border p-4"
          :class="
            level.level === (jadeWallet ? 2 : 1)
              ? 'border-[#00BCFF]'
              : 'border-[#404040]'
          "
        >
          <p
            class="text-[12px] font-semibold tracking-wide text-[#00BCFF] uppercase"
          >
            {{ t("blockstream.security.level", { level: level.level }) }}
          </p>
          <h3 class="mt-0.5 flex items-center gap-2 text-[16px] font-bold">
            <BlockstreamIcon :name="level.icon" class="size-5" />
            {{ t(level.title) }}
          </h3>
          <p class="mt-2 text-[13px] leading-relaxed text-white/70">
            {{ t(level.body) }}
          </p>
        </div>
      </div>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamIcon } from "~/utils/blockstream";

/** Security: the wallet's level, its PIN and phrase, or its Jade. */
const { t } = useI18n();
const app = useBlockstream();
const jade = useBlockstreamJade();
const id = useId();
const compare = ref(false);

const device = computed(() => app.wallet.value?.device ?? null);
const jadeWallet = computed(() => Boolean(device.value));
const deviceName = computed(() =>
  device.value?.serial ? `Jade ${device.value.serial}` : "Jade"
);

const LEVELS = [
  {
    body: "blockstream.security.mobileBody",
    icon: "phone",
    level: 1,
    title: "blockstream.security.mobile",
  },
  {
    body: "blockstream.security.hardwareBody",
    icon: "device",
    level: 2,
    title: "blockstream.security.hardware",
  },
] as const;

const connectionIcon = computed((): BlockstreamIcon => {
  if (device.value?.connection === "usb") {
    return "usb";
  }
  return device.value?.connection === "qr" ? "qr" : "bluetooth";
});

const badge = computed(() => {
  if (device.value?.connection === "qr") {
    return t("blockstream.jade.airgapped");
  }
  return jade.linked.value
    ? t("blockstream.jade.connected")
    : t("blockstream.jade.disconnected");
});

const connectionText = computed(() => {
  if (device.value?.connection === "usb") {
    return t("blockstream.jade.viaUsb");
  }
  return device.value?.connection === "qr"
    ? t("blockstream.jade.viaQr")
    : t("blockstream.jade.viaBluetooth");
});
</script>
