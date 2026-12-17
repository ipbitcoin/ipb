<template>
  <!-- Inputs on the left flow into outputs on the right; stacked on
       narrow screens. -->
  <div
    class="grid gap-2 @3xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @3xl:gap-3"
  >
    <div class="min-w-0">
      <h3 class="mb-1.5 text-xs font-medium text-(--mp-muted)">
        {{ t("mp.flow.inputs", { n: inputs.length || 1 }) }}
      </h3>
      <ul class="flex flex-col gap-1">
        <li
          v-if="inputs.length === 0"
          class="flex items-center gap-2 rounded-md bg-(--mp-raised) px-2.5 py-2"
        >
          <span
            class="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#2f6b4a] text-white"
            aria-hidden="true"
          >
            <svg class="size-3" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M12 2l2.6 6.9L22 9.3l-5.8 4.6L18.2 21 12 17l-6.2 4 2-7.1L2 9.3l7.4-.4z"
              />
            </svg>
          </span>
          <span class="min-w-0 flex-1 text-sm">
            <span class="font-medium">Coinbase</span>
            <span class="text-(--mp-muted)">
              · {{ t("mp.flow.newCoins") }}</span
            >
          </span>
          <span class="shrink-0 font-mono text-[13px] whitespace-nowrap">
            {{ formatBtc(outputTotal, { fixed: true, locale }) }}
            <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
          </span>
        </li>
        <li
          v-for="input in inputs"
          :key="`${input.txid}:${input.vout}`"
          :class="[
            'flex items-center gap-2 rounded-md bg-(--mp-raised) px-2.5 py-2',
            input.address === focus ? 'ring-1 ring-(--mp-link)/70' : '',
          ]"
        >
          <MempoolLink
            :to="`/tx/${input.txid}`"
            class="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#7c2d3d] text-white transition-colors duration-150 hover:bg-[#9a3a4e]"
            :aria-label="
              t('mp.flow.previous', {
                outpoint: `${shortHash(input.txid, 6)}:${input.vout}`,
              })
            "
            :title="`${input.txid}:${input.vout}`"
          >
            <svg
              class="size-3"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M14 6l-6 6 6 6" />
            </svg>
          </MempoolLink>
          <span class="flex min-w-0 flex-1">
            <MempoolLink
              :to="`/address/${input.address}`"
              :class="[
                'flex min-w-0 text-sm text-(--mp-link) hover:text-(--mp-link-hover)',
                input.address === focus ? 'font-semibold' : '',
              ]"
            >
              <MempoolHash :value="input.address" />
            </MempoolLink>
          </span>
          <span class="shrink-0 font-mono text-[13px] whitespace-nowrap">
            {{ formatBtc(input.value, { fixed: true, locale }) }}
            <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
          </span>
        </li>
      </ul>
    </div>

    <div class="flex justify-center @3xl:pt-8" aria-hidden="true">
      <svg
        class="size-5 rotate-90 text-(--mp-muted) @3xl:rotate-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.25"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </div>

    <div class="min-w-0">
      <h3 class="mb-1.5 text-xs font-medium text-(--mp-muted)">
        {{ t("mp.flow.outputs", { n: outputs.length }) }}
      </h3>
      <ul class="flex flex-col gap-1">
        <li
          v-for="(output, vout) in outputs"
          :key="vout"
          :class="[
            'flex items-center gap-2 rounded-md bg-(--mp-raised) px-2.5 py-2',
            output.address === focus ? 'ring-1 ring-(--mp-link)/70' : '',
          ]"
        >
          <span class="flex min-w-0 flex-1">
            <MempoolLink
              :to="`/address/${output.address}`"
              :class="[
                'flex min-w-0 text-sm text-(--mp-link) hover:text-(--mp-link-hover)',
                output.address === focus ? 'font-semibold' : '',
              ]"
            >
              <MempoolHash :value="output.address" />
            </MempoolLink>
          </span>
          <span class="shrink-0 font-mono text-[13px] whitespace-nowrap">
            {{ formatBtc(output.value, { fixed: true, locale }) }}
            <span class="font-sans text-xs text-(--mp-muted)">BTC</span>
          </span>
          <template v-if="outspends">
            <MempoolLink
              v-if="spender(vout)"
              :to="`/tx/${spender(vout)}`"
              class="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#7c2d3d] text-white transition-colors duration-150 hover:bg-[#9a3a4e]"
              :aria-label="
                t('mp.flow.spentIn', { txid: shortHash(spender(vout), 6) })
              "
              :title="t('mp.flow.spentIn', { txid: spender(vout) })"
            >
              <svg
                class="size-3"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M10 6l6 6-6 6" />
              </svg>
            </MempoolLink>
            <span
              v-else
              role="img"
              class="flex size-5 shrink-0 items-center justify-center"
              :aria-label="t('mp.flow.unspent')"
              :title="t('mp.flow.unspent')"
            >
              <span
                class="size-3.5 rounded-full border-2 border-(--mp-green)"
              />
            </span>
          </template>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Input {
  address: string;
  txid: string;
  value: number;
  vout: number;
}

interface Output {
  address: string;
  value: number;
}

const props = defineProps<{
  inputs: Input[];
  outputs: Output[];
  /** The tx spending each output; given only when it is known. */
  outspends?: (string | null)[];
  /** An address to highlight, on its own page. */
  focus?: string;
}>();

const { t, locale } = useI18n();

const outputTotal = computed(() =>
  props.outputs.reduce((sum, output) => sum + output.value, 0)
);

function spender(vout: number): string {
  return props.outspends?.[vout] ?? "";
}
</script>
