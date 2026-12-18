<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.tx.title')" />
    <div
      v-if="tx"
      class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6"
    >
      <section
        class="flex flex-col items-center gap-2 rounded-lg border border-[#262626] bg-[#181818] px-4 py-5 text-center"
      >
        <span
          class="grid size-12 place-items-center rounded-full"
          :class="
            tx.direction === 'in'
              ? 'bg-[#032E15] text-[#05DF72]'
              : 'bg-[#262626] text-white/85'
          "
          aria-hidden="true"
        >
          <BlockstreamIcon
            :name="
              tx.direction === 'in'
                ? 'receive'
                : tx.direction === 'out'
                  ? 'send'
                  : 'refresh'
            "
            class="size-6"
          />
        </span>
        <p class="text-[15px] font-semibold">{{ kind }}</p>
        <p
          class="text-[26px] leading-tight font-bold break-all"
          :class="tx.direction === 'in' && 'text-[#05DF72]'"
        >
          {{ format.amount(tx.amount, { signed: true }) }}
        </p>
        <p class="text-[14px] text-white/60">
          {{ format.fiat(Math.abs(tx.amount)) }}
        </p>
        <BlockstreamTxStatus :tx="tx" />
        <p class="text-[13px] text-white/50">{{ format.dateTime(tx.time) }}</p>
      </section>

      <dl
        class="grid gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3 text-[14px]"
      >
        <div v-if="counterpart">
          <dt class="text-[13px] text-white/60">
            {{
              tx.direction === "in"
                ? t("blockstream.tx.receivedAt")
                : t("blockstream.tx.sentTo")
            }}
          </dt>
          <dd class="mt-1"><BlockstreamAddress :address="counterpart" /></dd>
        </div>
        <div v-if="tx.direction !== 'in'" class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.fee.network") }}</dt>
          <dd class="text-right">
            {{ format.amount(tx.fee, { always: true }) }}
          </dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.tx.feeRate") }}</dt>
          <dd class="text-right">{{ format.feeRate(tx.feeRate) }}</dd>
        </div>
        <div>
          <dt class="text-[13px] text-white/60">
            {{ t("blockstream.tx.id") }}
          </dt>
          <dd class="mt-1 flex items-start gap-2">
            <span
              class="min-w-0 flex-1 font-mono text-[12px] leading-relaxed break-all"
              >{{ tx.txid }}</span
            >
            <button
              type="button"
              class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#00BCFF] transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
              :aria-label="t('blockstream.tx.copyId')"
              @click="app.copy(tx.txid)"
            >
              <BlockstreamIcon name="copy" class="size-4" />
            </button>
          </dd>
        </div>
      </dl>

      <section
        class="rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        :aria-labelledby="`${id}-note`"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 :id="`${id}-note`" class="text-[13px] text-white/60">
            {{ t("blockstream.confirm.note") }}
          </h2>
          <BlockstreamButton
            v-if="!editing"
            size="small"
            variant="link"
            @click="startNote"
          >
            {{
              tx.memo
                ? t("blockstream.common.edit")
                : t("blockstream.confirm.addNote")
            }}
          </BlockstreamButton>
        </div>
        <p
          v-if="!editing"
          class="mt-1 text-[14px]"
          :class="!tx.memo && 'text-white/40'"
        >
          {{ tx.memo || t("blockstream.tx.noNote") }}
        </p>
        <form
          v-else
          class="mt-2 flex flex-col gap-2"
          @submit.prevent="saveNote"
        >
          <label :for="`${id}-note-field`" class="sr-only">{{
            t("blockstream.confirm.note")
          }}</label>
          <textarea
            :id="`${id}-note-field`"
            ref="noteField"
            v-model="note"
            rows="2"
            maxlength="200"
            class="resize-none rounded-lg border border-[#404040] bg-[#101115] px-3 py-2 text-[14px] text-white outline-none focus:border-[#00BCFF]"
          />
          <div class="flex justify-end gap-2">
            <BlockstreamButton
              size="small"
              variant="link"
              @click="editing = false"
              >{{ t("blockstream.common.cancel") }}</BlockstreamButton
            >
            <BlockstreamButton size="small" @click="saveNote">{{
              t("blockstream.common.save")
            }}</BlockstreamButton>
          </div>
        </form>
      </section>

      <template v-if="canSpeedUp">
        <BlockstreamButton
          block
          variant="outline"
          icon="gauge"
          @click="openSpeedUp"
        >
          {{ t("blockstream.tx.speedUp") }}
        </BlockstreamButton>
        <BlockstreamHint>{{
          t("blockstream.tx.speedUpLesson")
        }}</BlockstreamHint>
      </template>
      <p
        v-if="error"
        class="text-center text-[14px] font-semibold text-[#FF6467]"
        role="alert"
      >
        {{ error }}
      </p>

      <BlockstreamButton
        class="mt-auto"
        block
        variant="outlineWhite"
        icon="arrowUpRight"
        @click="shell.openExplorer(`/tx/${tx.txid}`)"
      >
        {{ t("blockstream.tx.explorer") }}
      </BlockstreamButton>
    </div>
    <div
      v-else
      class="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <p class="text-[15px] text-white/65">{{ t("blockstream.tx.gone") }}</p>
      <BlockstreamButton @click="app.pop()">{{
        t("blockstream.common.back")
      }}</BlockstreamButton>
    </div>

    <BlockstreamFeeSheet
      v-model:open="feeOpen"
      v-model:speed="speed"
      v-model:custom="custom"
      :plan-at="planAt"
      :minimum="minimum"
      @done="review = true"
    />

    <BlockstreamSheet
      v-model:open="review"
      :title="t('blockstream.tx.speedUp')"
    >
      <dl v-if="bump" class="grid gap-2 text-[14px]">
        <div class="flex justify-between gap-3">
          <dt class="text-white/60">{{ t("blockstream.tx.oldFee") }}</dt>
          <dd>
            {{ format.amount(tx?.fee ?? 0, { always: true }) }} ·
            {{ format.feeRate(tx?.feeRate ?? 0) }}
          </dd>
        </div>
        <div class="flex justify-between gap-3 font-semibold">
          <dt>{{ t("blockstream.tx.newFee") }}</dt>
          <dd>
            {{ format.amount(bump.fee, { always: true }) }} ·
            {{ format.feeRate(rate) }}
          </dd>
        </div>
      </dl>
      <p v-else class="text-[14px] text-[#FF6467]" role="alert">
        {{ t("blockstream.send.insufficient") }}
      </p>
      <BlockstreamButton
        class="mt-5"
        block
        :disabled="!bump"
        :loading="busy"
        @click="confirmBump"
      >
        {{
          device
            ? t("blockstream.confirm.onDevice")
            : t("blockstream.confirm.button")
        }}
      </BlockstreamButton>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
import type { FeeSpeed } from "~/composables/useBlockstreamSend";

/** A transaction: status, amounts, its note, Speed up and the explorer. */
const props = defineProps<{ txid: string }>();
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const format = useBlockstreamFormat();
const fees = useFees();
const shell = useShell();
const id = useId();
const noteField = useTemplateRef("noteField");

const tx = computed(() =>
  app.runtime.value?.txs.value.find((entry) => entry.txid === props.txid)
);
const device = computed(() => app.wallet.value?.device ?? null);

const kind = computed(() => {
  if (tx.value?.direction === "in") {
    return t("blockstream.tx.received");
  }
  return tx.value?.direction === "out"
    ? t("blockstream.tx.sent")
    : t("blockstream.tx.moved");
});

/** Who got it: the outside address for a payment, ours for a receipt. */
const counterpart = computed(() => {
  const view = app.runtime.value;
  const outputs = tx.value?.raw.outputs ?? [];
  if (!view || !tx.value) {
    return "";
  }
  const ours = tx.value.direction === "in";
  return (
    outputs.find((output) => Boolean(view.ownPath(output.address)) === ours)
      ?.address ??
    outputs[0]?.address ??
    ""
  );
});

// The note, kept with the wallet.

const editing = ref(false);
const note = ref("");

async function startNote() {
  note.value = tx.value?.memo ?? "";
  editing.value = true;
  await nextTick();
  noteField.value?.focus();
}

function saveNote() {
  const stored = app.wallet.value;
  if (!stored) {
    return;
  }
  const others = Object.entries(stored.memos).filter(
    ([txid]) => txid !== props.txid
  );
  const text = note.value.trim();
  stored.memos = Object.fromEntries(
    text ? [...others, [props.txid, text]] : others
  );
  editing.value = false;
}

// Speed up: the same payment again at a higher fee rate.

const canSpeedUp = computed(() =>
  Boolean(tx.value?.replaceable && tx.value.direction !== "in")
);
const feeOpen = ref(false);
const review = ref(false);
const busy = ref(false);
const error = ref("");
const speed = ref<FeeSpeed>("high");
const custom = ref(1);
/** A replacement pays at least one sat per vbyte more. */
const minimum = computed(() => Math.ceil((tx.value?.feeRate ?? 0) + 1));

const rate = computed(() => {
  const estimates = fees.value?.estimates;
  const chosen =
    speed.value === "custom" ? custom.value : (estimates?.[speed.value] ?? 1);
  return Math.max(minimum.value, chosen);
});

function planAt(feeRate: number) {
  return send.replacementFor(props.txid, feeRate);
}

const bump = computed(() => {
  const plan = planAt(rate.value);
  return plan && typeof plan !== "string" ? plan : null;
});

function openSpeedUp() {
  error.value = "";
  custom.value = minimum.value;
  feeOpen.value = true;
}

async function confirmBump() {
  const plan = bump.value;
  if (!plan || busy.value) {
    return;
  }
  busy.value = true;
  error.value = "";
  const outcome = await send.speedUp(props.txid, plan);
  busy.value = false;
  review.value = false;
  if (outcome.ok === "qr") {
    app.push({ name: "qrSign" });
    return;
  }
  if (outcome.ok) {
    app.replace({ name: "tx", txid: outcome.txid });
    app.toast("blockstream.tx.bumped");
    return;
  }
  error.value = outcome.error ? t(outcome.error) : "";
}
</script>
