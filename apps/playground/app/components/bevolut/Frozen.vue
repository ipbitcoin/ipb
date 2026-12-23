<template>
  <!-- What customers of a bank in trouble get to read. -->
  <div class="rounded-[20px] bg-[#3a1519] p-4">
    <div class="flex items-start gap-3">
      <BevolutIcon name="snow" class="mt-0.5 size-5 shrink-0 text-bv-down" />
      <div class="min-w-0 flex-1">
        <h2 class="text-[16px] leading-snug font-semibold">
          {{ t("bevolut.frozen.title") }}
        </h2>
        <p class="mt-1 text-[14px] leading-snug text-pretty text-[#ffc9ce]">
          {{ t("bevolut.frozen.text") }}
        </p>
        <button
          type="button"
          class="mt-2 cursor-pointer rounded text-[14px] font-semibold underline decoration-white/40 underline-offset-4 focus-visible:outline-2 focus-visible:outline-white"
          :aria-expanded="explained"
          @click="explained = !explained"
        >
          {{ t("bevolut.frozen.why") }}
        </button>
        <p
          v-if="explained"
          class="mt-2 text-[14px] leading-snug text-pretty text-white"
        >
          {{ t("bevolut.frozen.lesson") }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n();
const explained = ref(false);
</script>
