<template>
  <SparrowDialog
    :title="title"
    :header="header"
    :width="560"
    @close="dialogs.text.close(null)"
  >
    <div class="px-5 py-4">
      <label :for="fieldId" class="sr-only">{{ header }}</label>
      <input
        v-if="editable && !multiline"
        :id="fieldId"
        v-model="value"
        class="sp-input sp-mono w-full"
        spellcheck="false"
        autocomplete="off"
        @keydown.enter.prevent="value.trim() && dialogs.text.close(value)"
      />
      <textarea
        v-else
        :id="fieldId"
        v-model="value"
        class="sp-input sp-mono h-32 w-full break-all"
        :readonly="!editable"
        spellcheck="false"
        autocomplete="off"
      />
    </div>
    <template #buttons>
      <template v-if="editable">
        <button type="button" class="sp-btn" @click="dialogs.text.close(null)">
          Cancel
        </button>
        <button
          type="button"
          class="sp-btn sp-btn-default min-w-18"
          :disabled="!value.trim()"
          @click="dialogs.text.close(value)"
        >
          OK
        </button>
      </template>
      <template v-else>
        <button type="button" class="sp-btn" @click="copy">
          <SparrowIcon name="copy" class="text-[11px]" />
          {{ copied ? "Copied" : "Copy" }}
        </button>
        <button
          type="button"
          class="sp-btn sp-btn-default min-w-18"
          @click="dialogs.text.close(null)"
        >
          Close
        </button>
      </template>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const props = defineProps<{
  title: string;
  header: string;
  text: string;
  editable: boolean;
  /** A single-line field, where Enter answers, as for a transaction ID. */
  multiline?: boolean;
}>();
const { dialogs } = useSparrow();
const fieldId = useId();
const value = ref(props.text);
const copied = ref(false);

async function copy() {
  try {
    await navigator.clipboard.writeText(props.text);
    copied.value = true;
  } catch {
    document
      .querySelector<HTMLTextAreaElement>(`#${CSS.escape(fieldId)}`)
      ?.select();
  }
}
</script>
