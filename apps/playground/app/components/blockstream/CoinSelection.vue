<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.coins.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <p class="text-[14px] leading-relaxed text-white/65">
        {{ t("blockstream.coins.lead") }}
      </p>
      <p
        v-if="coins.length === 0"
        class="rounded-lg border border-dashed border-[#404040] px-6 py-10 text-center text-[14px] text-white/60"
      >
        {{ t("blockstream.coins.none") }}
      </p>
      <fieldset v-else>
        <legend class="sr-only">{{ t("blockstream.coins.title") }}</legend>
        <ul class="flex flex-col gap-2">
          <li v-for="coin in coins" :key="outpointOf(coin)">
            <label
              class="flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-[#4FD1FF]"
              :class="[
                picked.has(outpointOf(coin))
                  ? 'border-[#00BCFF] bg-[#00BCFF]/8'
                  : 'border-[#262626] bg-[#181818]',
                coin.immature
                  ? 'cursor-not-allowed opacity-45'
                  : 'cursor-pointer hover:bg-[#2F2F2F]',
              ]"
            >
              <input
                type="checkbox"
                class="size-5 shrink-0 cursor-pointer accent-[#00BCFF]"
                :checked="picked.has(outpointOf(coin))"
                :disabled="coin.immature"
                @change="toggle(outpointOf(coin))"
              />
              <span class="min-w-0 flex-1">
                <span
                  class="block truncate font-mono text-[12px] text-white/80"
                  >{{ coin.address }}</span
                >
                <span class="block text-[12px] text-white/50">
                  {{
                    coin.confirmations > 0
                      ? t("blockstream.tx.confirmations", {
                          count: coin.confirmations,
                        })
                      : t("blockstream.tx.unconfirmed")
                  }}
                </span>
              </span>
              <span class="shrink-0 text-[14px] font-semibold">{{
                format.amount(coin.value, { always: true })
              }}</span>
            </label>
          </li>
        </ul>
      </fieldset>
      <div class="mt-auto flex flex-col gap-2 pt-2">
        <p class="text-center text-[13px] text-white/60" aria-live="polite">
          {{
            picked.size > 0
              ? t("blockstream.coins.selected", {
                  amount: format.amount(send.available.value, { always: true }),
                })
              : t("blockstream.coins.auto")
          }}
        </p>
        <BlockstreamButton block @click="app.pop()">{{
          t("blockstream.common.done")
        }}</BlockstreamButton>
        <BlockstreamButton
          v-if="picked.size > 0"
          block
          variant="link"
          @click="send.draft.value.coins = []"
        >
          {{ t("blockstream.coins.clear") }}
        </BlockstreamButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { outpointOf } from "~/utils/wallet";

/** Coin Selection: pick which coins pay, or leave it to the app. */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const format = useBlockstreamFormat();

const coins = computed(() => app.runtime.value?.coins.value ?? []);
const picked = computed(() => new Set(send.draft.value.coins));

function toggle(outpoint: string) {
  const next = new Set(picked.value);
  if (next.has(outpoint)) {
    next.delete(outpoint);
  } else {
    next.add(outpoint);
  }
  send.draft.value.coins = [...next];
}
</script>
