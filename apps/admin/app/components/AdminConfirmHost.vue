<template>
  <AlertDialogRoot :open="confirmState.open" @update:open="onOpenChange">
    <AlertDialogPortal>
      <AlertDialogOverlay
        class="fixed inset-0 z-60 bg-black/30 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
      />
      <!-- z-60: must sit above an editor Dialog that opened it -->
      <AlertDialogContent
        class="fixed top-1/2 left-1/2 z-60 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-xl bg-white p-6 shadow-popover data-[state=closed]:animate-scale-out data-[state=open]:animate-scale-in"
      >
        <div class="flex flex-col gap-1">
          <AlertDialogTitle class="text-xl font-light">
            {{ confirmState.options.title }}
          </AlertDialogTitle>
          <AlertDialogDescription
            v-if="confirmState.options.description"
            class="text-sm text-neutral-500"
          >
            {{ confirmState.options.description }}
          </AlertDialogDescription>
        </div>
        <AdminField
          v-if="confirmState.options.typed"
          :label="`Escreva “${confirmState.options.typed}” para confirmar`"
          html-for="confirm-typed"
        >
          <input
            id="confirm-typed"
            v-model="typed"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            class="field-input"
            @keydown.enter="submit"
          />
        </AdminField>
        <!-- Plain buttons: Reka's Action/Cancel close the dialog before their
             child's click runs, which settled every confirm as a cancel. -->
        <div class="flex items-center justify-end gap-3">
          <UiButton type="button" variant="outline" @click="cancel">
            {{ confirmState.options.cancelLabel ?? "Cancelar" }}
          </UiButton>
          <UiButton
            type="button"
            :variant="confirmState.options.danger ? 'danger' : 'primary'"
            :disabled="!unlocked"
            @click="submit"
          >
            {{ confirmState.options.confirmLabel ?? "Confirmar" }}
          </UiButton>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>

<script setup lang="ts">
import { confirmState, useConfirm } from "~/composables/useConfirm";

const { accept, cancel } = useConfirm();

const typed = ref("");
const unlocked = computed(() => {
  const word = confirmState.options.typed;
  return !word || typed.value.trim().toLowerCase() === word.toLowerCase();
});

watch(
  () => confirmState.options,
  () => {
    typed.value = "";
  }
);

function submit() {
  if (unlocked.value) {
    accept();
  }
}

// Escape / outside interaction closes → treat as cancel.
function onOpenChange(isOpen: boolean) {
  if (!isOpen) {
    cancel();
  }
}
</script>
