<template>
  <div class="absolute inset-0 flex flex-col overflow-y-auto pt-(--bv-top)">
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[linear-gradient(180deg,#7f92f1_0%,#6879d1_8%,#5465b5_17%,#42509b_25%,#354384_33%,#232e64_42%,#19204c_50%,#121639_58%,#070a1d_75%,#000_100%)]"
    />
    <div class="relative flex min-h-full flex-1 flex-col px-5 pb-6">
      <PlayAppIcon
        app="bevolut"
        class="mt-14 size-[76px] shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)]"
      />
      <h1
        class="mt-6 text-[34px] leading-[1.08] font-bold tracking-[-0.03em] text-balance"
      >
        {{ t("bevolut.intro.title") }}
      </h1>
      <p class="mt-3 text-[16px] leading-snug text-pretty text-white/80">
        {{ t("bevolut.intro.lead") }}
      </p>
      <ul class="mt-7 flex flex-col gap-4">
        <li
          v-for="point in POINTS"
          :key="point.key"
          class="flex items-start gap-3.5"
        >
          <span
            class="grid size-10 shrink-0 place-items-center rounded-full bg-white/12"
          >
            <BevolutIcon :name="point.icon" class="size-[22px]" />
          </span>
          <p class="pt-0.5 text-[15px] leading-snug text-pretty text-white/80">
            <strong class="block font-semibold text-white">{{
              t(`bevolut.intro.${point.key}.title`)
            }}</strong>
            {{ t(`bevolut.intro.${point.key}.text`) }}
          </p>
        </li>
      </ul>
      <div
        class="mt-auto flex flex-col gap-3 pt-8 pb-(--phone-bottom,0px)"
        aria-live="polite"
      >
        <p
          v-if="failure && !waiting"
          class="text-center text-[14px] text-pretty text-bv-down"
        >
          {{ t(`errors.${failure}`) }}
        </p>
        <p v-else-if="waiting" class="text-center text-[14px] text-white/70">
          {{ t("bevolut.intro.opening") }}
        </p>
        <div class="flex">
          <BevolutButton variant="white" :loading="waiting" @click="start">
            {{ t(failure ? "bevolut.intro.retry" : "bevolut.intro.start") }}
          </BevolutButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

/** What Bevolut is and isn't, before its account opens. */
const { t } = useI18n();
const store = usePlaygroundStore();
const { account, introduced, loadError, open, openFailure, opening } =
  useBevolut();

const POINTS: { icon: BevolutIcon; key: string }[] = [
  { icon: "shield", key: "parody" },
  { icon: "bitcoin", key: "real" },
  { icon: "warning", key: "keys" },
];

/** The code of what went wrong, or "". */
const failure = computed(
  () => openFailure.value || (loadError.value ? "unknown" : "")
);
/** There is no account yet, and nothing has stopped it from opening. */
const waiting = computed(
  () =>
    opening.value ||
    (introduced.value && account.value === null && !failure.value)
);

function start() {
  if (introduced.value) {
    void open();
  } else {
    store.value.bevolut.introduced = true;
  }
}
</script>
