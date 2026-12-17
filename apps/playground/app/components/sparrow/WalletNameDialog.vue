<template>
  <SparrowDialog
    title="Wallet Name"
    header="Enter a name for this wallet:"
    :width="440"
    @close="dialogs.name.close(null)"
  >
    <template #graphic>
      <img src="/sparrow/sparrow.svg" alt="" class="size-[50px]" />
    </template>
    <form :id="formId" class="px-5 py-4" @submit.prevent="submit">
      <div class="flex items-center gap-3">
        <label :for="`${formId}-name`" class="shrink-0">Wallet name</label>
        <input
          :id="`${formId}-name`"
          v-model="name"
          class="sp-input flex-1"
          placeholder="Wallet Name"
          maxlength="40"
          autocomplete="off"
          :aria-invalid="problem && touched ? 'true' : undefined"
          :aria-describedby="`${formId}-error`"
          @input="touched = true"
        />
      </div>
      <p
        :id="`${formId}-error`"
        class="mt-1.5 min-h-4 pl-[88px] text-[12px] text-(--sp-red)"
        role="alert"
      >
        {{ touched ? problem : "" }}
      </p>
    </form>
    <template #buttons>
      <button type="button" class="sp-btn" @click="dialogs.name.close(null)">
        Cancel
      </button>
      <button
        type="submit"
        :form="formId"
        class="sp-btn sp-btn-default"
        :disabled="Boolean(problem)"
      >
        {{ rename === null ? "Create Wallet" : "Rename Wallet" }}
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const props = defineProps<{ rename: string | null }>();
const { dialogs } = useSparrow();
const { nameTaken, current } = useSparrowActions();
const formId = useId();
const name = ref(props.rename ?? "");
const touched = ref(false);

const problem = computed(() => {
  const value = name.value.trim();
  if (!value) {
    return "Wallet name is required";
  }
  const except = props.rename === null ? undefined : current.value?.id;
  return nameTaken(value, except) ? "Wallet name is not unique" : "";
});

function submit() {
  touched.value = true;
  if (!problem.value) {
    dialogs.name.close(name.value.trim());
  }
}
</script>
