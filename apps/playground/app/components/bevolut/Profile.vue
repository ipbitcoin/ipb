<template>
  <BevolutScreen :title="t('bevolut.profile.name')" closes @back="pop">
    <p class="mt-1 text-[15px] text-bv-muted">
      {{ t("bevolut.profile.plan") }}
    </p>
    <BevolutCard class="mt-6">
      <button
        type="button"
        role="switch"
        :aria-checked="store.bevolut.hideBalance"
        class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-white/4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
        @click="store.bevolut.hideBalance = !store.bevolut.hideBalance"
      >
        <span
          class="grid size-10 shrink-0 place-items-center rounded-full bg-bv-raised"
        >
          <BevolutIcon name="eyeOff" class="size-5" />
        </span>
        <span class="flex-1 text-[16px] font-medium">{{
          t("bevolut.common.hide")
        }}</span>
        <span
          aria-hidden="true"
          class="flex h-7 w-12 items-center rounded-full p-0.5 transition-colors duration-200"
          :class="store.bevolut.hideBalance ? 'bg-bv-blue' : 'bg-[#48484b]'"
        >
          <span
            class="size-6 rounded-full bg-white transition-transform duration-200 ease-out"
            :class="store.bevolut.hideBalance ? 'translate-x-5' : ''"
          />
        </span>
      </button>
      <BevolutMenuRow
        icon="bank"
        :title="t('bevolut.details.title')"
        @click="push({ name: 'details' })"
      />
      <BevolutMenuRow
        icon="percent"
        :title="t('bevolut.fees.title')"
        @click="push({ name: 'fees' })"
      />
    </BevolutCard>
    <BevolutNotice class="mt-3" icon="shield">
      <strong class="block font-semibold text-white">{{
        t("bevolut.intro.parody.title")
      }}</strong>
      {{ t("bevolut.intro.parody.text") }}
    </BevolutNotice>
    <BevolutNotice class="mt-3">{{
      t("bevolut.profile.device")
    }}</BevolutNotice>
  </BevolutScreen>
</template>

<script setup lang="ts">
import type { BevolutAccount } from "~/composables/useBevolut";

defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { pop, push } = useBevolut();
const store = usePlaygroundStore();
</script>
