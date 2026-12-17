<template>
  <SparrowDialog
    :title="`Seed Words - ${wallet}`"
    :width="680"
    @close="dialogs.seed.close(null)"
  >
    <section class="m-4 border border-[#e5e5e6] bg-white">
      <div class="flex items-center gap-2.5 py-2.5 pr-5 pl-2.5">
        <img src="/sparrow/seed.svg" alt="" class="size-[50px]" />
        <div>
          <h3>Mnemonic Words (BIP39)</h3>
          <p class="mt-1 text-(--sp-muted)">
            {{ passphrase ? "Passphrase entered" : "No passphrase" }}
          </p>
        </div>
      </div>
      <div class="border-t border-[#e5e5e6] px-[30px] py-4">
        <SparrowWordGrid :words="mnemonic.split(' ')" readonly />
        <div v-if="passphrase" class="mt-4 flex items-center gap-3">
          <span>Passphrase:</span>
          <input
            class="sp-input w-64"
            :value="passphrase"
            readonly
            aria-label="Passphrase"
          />
        </div>
      </div>
    </section>
    <template #buttons>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.seed.close(null)"
      >
        Close
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
defineProps<{ mnemonic: string; passphrase: string; wallet: string }>();
const { dialogs } = useSparrow();
</script>
