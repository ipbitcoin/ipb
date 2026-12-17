<template>
  <div class="grid flex-1 place-items-center p-6">
    <div class="flex w-full max-w-sm flex-col items-center gap-4 text-center">
      <SparrowIcon name="lock" class="text-[44px] text-[#8a8c93]" />
      <p class="text-[17px]">{{ name }} is locked</p>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-24"
        @click="unlock(walletId)"
      >
        <SparrowIcon name="unlock" class="text-[11px]" />
        Unlock
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ walletId: string }>();
const store = usePlaygroundStore();
const { unlock } = useSparrowActions();
const name = computed(
  () =>
    store.value.sparrow.wallets.find((wallet) => wallet.id === props.walletId)
      ?.name ?? ""
);
</script>
