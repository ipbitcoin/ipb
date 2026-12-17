<template>
  <div class="grid flex-1 place-items-center p-6">
    <div
      class="flex h-[230px] w-full max-w-[450px] flex-col items-center justify-center gap-[15px] rounded-[25px] border border-dashed border-(--sp-muted) text-[20px] text-(--sp-muted)"
    >
      <p>
        File menu →
        <button type="button" class="sp-link" @click="actions.newWallet()">
          New Wallet
        </button>
        or
      </p>
      <p>
        File menu →
        <button type="button" class="sp-link" @click="actions.openWallet()">
          Open Wallet
        </button>
        or
      </p>
      <p>
        File menu →
        <button type="button" class="sp-link" @click="actions.importWallet()">
          Import Wallet
        </button>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
const actions = useSparrowActions();
</script>
