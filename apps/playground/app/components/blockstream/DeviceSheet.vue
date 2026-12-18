<template>
  <BlockstreamSheet
    :open="Boolean(sheet)"
    :title="title"
    :modal="sheet?.kind === 'problem'"
    @update:open="onOpen"
  >
    <template v-if="sheet?.kind === 'pair'">
      <p class="text-[14px] leading-relaxed text-white/75">
        {{ t("blockstream.device.pairBody") }}
      </p>
      <p
        class="mt-4 text-center font-mono text-[34px] font-bold tracking-[0.2em]"
        :aria-label="sheet.code.split('').join(' ')"
      >
        {{ spaced(sheet.code) }}
      </p>
      <p
        class="mt-4 flex items-center justify-center gap-2 text-[13px] text-white/60"
        role="status"
      >
        <BlockstreamSpinner class="size-4" />{{
          t("blockstream.device.waiting")
        }}
      </p>
    </template>

    <template v-else-if="sheet?.kind === 'unlock'">
      <div class="flex flex-col items-center gap-4 text-center">
        <BlockstreamJadeArt class="h-28 w-auto" />
        <p class="text-[14px] leading-relaxed text-white/75">
          {{ t("blockstream.device.unlockBody") }}
        </p>
        <p
          class="flex items-center gap-2 text-[13px] text-white/60"
          role="status"
        >
          <BlockstreamSpinner class="size-4" />{{
            t("blockstream.device.waiting")
          }}
        </p>
      </div>
      <BlockstreamHint class="mt-4">{{
        t("blockstream.device.pinServer")
      }}</BlockstreamHint>
    </template>

    <template v-else-if="sheet?.kind === 'sign'">
      <p class="text-[14px] leading-relaxed text-white/75">
        {{ t("blockstream.device.signBody") }}
      </p>
      <dl
        class="mt-4 grid gap-3 rounded-lg border border-[#404040] bg-[#181818] px-4 py-3 text-[14px]"
      >
        <div>
          <dt class="text-[13px] text-white/60">
            {{ t("blockstream.send.recipient") }}
          </dt>
          <dd class="mt-1">
            <BlockstreamAddress :address="sheet.summary.address" />
          </dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.send.amount") }}</dt>
          <dd class="font-semibold">
            {{ format.amount(sheet.summary.amount, { always: true }) }}
          </dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.fee.network") }}</dt>
          <dd>{{ format.amount(sheet.summary.fee, { always: true }) }}</dd>
        </div>
        <div v-if="sheet.summary.change" class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.device.change") }}</dt>
          <dd>{{ format.amount(sheet.summary.change, { always: true }) }}</dd>
        </div>
      </dl>
      <p
        class="mt-4 flex items-center justify-center gap-2 text-[13px] text-white/60"
        role="status"
      >
        <BlockstreamSpinner class="size-4" />{{
          t("blockstream.device.waiting")
        }}
      </p>
    </template>

    <template v-else-if="sheet?.kind === 'address'">
      <p class="text-[14px] leading-relaxed text-white/75">
        {{ t("blockstream.device.addressBody") }}
      </p>
      <div
        class="mt-4 rounded-lg border border-[#404040] bg-[#181818] px-4 py-3"
      >
        <BlockstreamAddress :address="sheet.address" centered />
      </div>
      <p
        class="mt-4 flex items-center justify-center gap-2 text-[13px] text-white/60"
        role="status"
      >
        <BlockstreamSpinner class="size-4" />{{
          t("blockstream.device.waiting")
        }}
      </p>
    </template>

    <template v-else-if="sheet?.kind === 'problem'">
      <div class="flex flex-col items-center gap-3 text-center" role="alert">
        <BlockstreamIcon name="warning" class="size-10 text-[#FDC700]" />
        <p class="text-[14px] leading-relaxed text-white/80">
          {{ t(`blockstream.problem.${sheet.problem}`) }}
        </p>
      </div>
      <BlockstreamButton class="mt-5" block @click="jade.closeSheet()">
        {{ t("blockstream.common.ok") }}
      </BlockstreamButton>
    </template>

    <!-- The answer is given on Jade, elsewhere on the page. -->
    <BlockstreamButton
      v-if="sheet && sheet.kind !== 'problem'"
      class="mt-5"
      variant="dark"
      size="medium"
      block
      @click="focusJade"
    >
      {{ t("blockstream.device.goToJade") }}
    </BlockstreamButton>
  </BlockstreamSheet>
</template>

<script setup lang="ts">
/** What Jade is asked for right now: pairing, unlock, signing, an address. */
const { t } = useI18n();
const jade = useBlockstreamJade();
const format = useBlockstreamFormat();
const sheet = computed(() => jade.sheet.value);
const { focusJade } = useShell();

const title = computed(() => {
  switch (sheet.value?.kind) {
    case "pair": {
      return t("blockstream.device.pairTitle");
    }
    case "unlock": {
      return t("blockstream.jade.unlockTitle");
    }
    case "sign": {
      return t("blockstream.device.signTitle");
    }
    case "address": {
      return t("blockstream.device.addressTitle");
    }
    default: {
      return "Jade";
    }
  }
});

/** "123 456": two halves are easier to compare. */
function spaced(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/** Closing the sheet calls off whatever Jade was asked. */
function onOpen(open: boolean) {
  if (!open) {
    jade.closeSheet();
  }
}
</script>
