<template>
  <!-- The bank's other businesses, left out and saying so. -->
  <div class="flex flex-1 flex-col items-center pt-16 text-center">
    <span
      class="grid size-16 place-items-center rounded-full bg-white/18 backdrop-blur-md"
    >
      <BevolutIcon
        :name="tab === 'payments' ? 'exchange' : tab"
        class="size-8"
      />
    </span>
    <h2 class="mt-5 text-[26px] font-bold tracking-[-0.02em]">
      {{ t(`bevolut.tabs.${tab}`) }}
    </h2>
    <p
      class="mt-2 max-w-[290px] text-[15px] leading-snug text-pretty text-white/80"
    >
      {{ t(`bevolut.other.${tab}`) }}
    </p>
    <div class="mt-6 flex w-full max-w-[240px]">
      <BevolutButton variant="white" @click="open = 'crypto'">
        {{ t("bevolut.other.action") }}
      </BevolutButton>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ tab: "invest" | "payments" | "points" }>();
const { t } = useI18n();
const { tab: open } = useBevolut();
</script>
