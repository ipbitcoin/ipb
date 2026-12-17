<template>
  <SparrowDialog
    title="Open Wallet"
    :width="520"
    @close="dialogs.open.close(null)"
  >
    <div class="px-4 py-4">
      <p class="sp-mono mb-2 text-[12px] text-[#555]">~/.sparrow/wallets</p>
      <div class="sp-table-box h-56">
        <table class="sp-table" aria-label="Wallets">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col" class="w-36">Date Created</th>
              <th scope="col" class="w-20">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="wallet in wallets"
              :key="wallet.id"
              :aria-selected="picked === wallet.id"
              @click="picked = wallet.id"
              @dblclick="dialogs.open.close(wallet.id)"
            >
              <td>
                <button
                  type="button"
                  class="w-full truncate text-left outline-none"
                  @focus="picked = wallet.id"
                  @keydown.enter.prevent="dialogs.open.close(wallet.id)"
                >
                  {{ wallet.name }}.mv.db
                </button>
              </td>
              <td>{{ format.date(wallet.createdAt) }}</td>
              <td>{{ openIds.includes(wallet.id) ? "Open" : "" }}</td>
            </tr>
            <tr v-if="wallets.length === 0">
              <td colspan="3" class="text-center text-(--sp-muted)">
                No wallets yet
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <template #buttons>
      <button type="button" class="sp-btn" @click="dialogs.open.close(null)">
        Cancel
      </button>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        :disabled="!picked"
        @click="dialogs.open.close(picked)"
      >
        Open
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const { dialogs } = useSparrow();
const store = usePlaygroundStore();
const format = useSparrowFormat();
const wallets = computed(() =>
  store.value.sparrow.wallets.toSorted((a, b) => a.name.localeCompare(b.name))
);
const openIds = computed(() => store.value.sparrow.open);
const picked = ref<string | null>(null);
</script>
