<template>
  <AdminModal
    v-model:open="open"
    :title="link ? 'Editar link' : 'Novo link'"
    :description="KIND_HINT[form.kind]"
  >
    <form class="flex flex-col gap-5" @submit.prevent="save">
      <div
        role="radiogroup"
        aria-label="Tipo"
        class="grid grid-cols-3 gap-1 rounded-lg bg-neutral-950/5 p-1"
      >
        <button
          v-for="group in KIND_GROUPS"
          :key="group.key"
          type="button"
          role="radio"
          :aria-checked="form.kind === group.key"
          class="h-8 cursor-pointer rounded-md text-sm font-medium transition-[background-color,color,box-shadow] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-brand"
          :class="
            form.kind === group.key
              ? 'bg-white text-neutral-950 shadow-border'
              : 'text-neutral-500 hover:text-neutral-900'
          "
          @click="form.kind = group.key"
        >
          {{ group.label }}
        </button>
      </div>

      <AdminField label="Título" required html-for="link-title">
        <input
          id="link-title"
          v-model="form.title"
          type="text"
          required
          maxlength="80"
          class="field-input"
          :placeholder="
            form.kind === 'social'
              ? 'Ex.: X (@ipbitcoin)'
              : 'Ex.: Próxima formação'
          "
        />
      </AdminField>

      <AdminField
        label="URL"
        required
        html-for="link-url"
        hint="https://…, mailto:… ou tel:…"
      >
        <input
          id="link-url"
          v-model="form.url"
          type="text"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          required
          class="field-input font-mono text-[13px]!"
          placeholder="https://"
        />
      </AdminField>

      <AdminField
        v-if="form.kind !== 'social'"
        label="Subtítulo"
        html-for="link-subtitle"
        hint="Opcional"
      >
        <input
          id="link-subtitle"
          v-model="form.subtitle"
          type="text"
          maxlength="120"
          class="field-input"
        />
      </AdminField>

      <AdminField
        label="Ícone"
        :hint="
          form.kind === 'social'
            ? undefined
            : form.imageKey
              ? 'A imagem substitui o ícone'
              : 'Opcional'
        "
      >
        <div
          role="radiogroup"
          aria-label="Ícone"
          class="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1"
        >
          <button
            v-for="key in LINK_ICONS"
            :key="key"
            type="button"
            role="radio"
            :aria-checked="form.icon === key"
            :aria-label="ICON_LABELS[key]"
            :title="ICON_LABELS[key]"
            class="grid aspect-square cursor-pointer place-items-center rounded-lg outline-none transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-brand"
            :class="
              form.icon === key
                ? 'bg-neutral-950 text-white'
                : 'text-neutral-600 hover:bg-neutral-950/5 hover:text-neutral-950'
            "
            @click="pickIcon(key)"
          >
            <LinksIcon :name="key" class="size-[1.125rem]" />
          </button>
        </div>
      </AdminField>

      <AdminField
        v-if="form.kind !== 'social'"
        label="Imagem"
        :hint="
          form.kind === 'featured'
            ? 'Capa 1,91:1, p. ex. 1200×630'
            : 'Quadrada, opcional'
        "
      >
        <AdminMediaUpload v-model="form.imageKey" accept="image/*" />
      </AdminField>

      <fieldset class="flex flex-col gap-1.5">
        <legend class="field-label mb-1.5">
          Agendamento
          <span class="ml-2 text-xs font-normal text-neutral-500">
            Opcional
          </span>
        </legend>
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="flex flex-col gap-1 text-xs text-neutral-500">
            Mostrar a partir de
            <input
              v-model="form.startsAt"
              type="datetime-local"
              class="field-input"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-neutral-500">
            Esconder a partir de
            <input
              v-model="form.endsAt"
              type="datetime-local"
              :min="form.startsAt || undefined"
              class="field-input"
            />
          </label>
        </div>
      </fieldset>

      <label
        class="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-neutral-800 select-none"
      >
        <SwitchRoot
          v-model="form.published"
          class="relative flex h-5 w-8.5 shrink-0 cursor-pointer items-center rounded-full bg-neutral-200 p-0.5 outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:bg-neutral-900"
        >
          <SwitchThumb
            class="size-4 rounded-full bg-white shadow-sm transition-[translate] duration-150 ease-out data-[state=checked]:translate-x-3.5"
          />
        </SwitchRoot>
        Publicado
      </label>

      <p
        v-if="error"
        role="alert"
        class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
      >
        {{ error }}
      </p>

      <footer class="flex items-center gap-2 border-t border-neutral-100 pt-4">
        <button
          v-if="link"
          type="button"
          class="-ml-2 flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm text-neutral-500 outline-none transition-colors duration-150 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-brand"
          @click="remove"
        >
          <IconTrash class="size-4" />
          Apagar
        </button>
        <span
          v-if="link"
          class="text-xs text-neutral-400 tabular-nums"
          :title="`${link.clicks} cliques desde a criação`"
        >
          {{ link.clicks }} {{ link.clicks === 1 ? "clique" : "cliques" }}
        </span>
        <UiButton
          type="submit"
          size="sm"
          class="ml-auto"
          :loading="saving"
          :disabled="!form.title.trim() || !form.url.trim()"
        >
          {{ link ? "Guardar" : "Criar link" }}
        </UiButton>
      </footer>
    </form>
  </AdminModal>
</template>

<script setup lang="ts">
import { isLinkUrl, LINK_ICONS } from "@ipb/backend/lib";
import { toast } from "vue-sonner";

import type { LinkDoc, LinkIcon, LinkKind } from "~/utils/links";
import {
  fromLocalInput,
  ICON_LABELS,
  iconForUrl,
  KIND_GROUPS,
  toLocalInput,
} from "~/utils/links";

const props = defineProps<{
  link?: LinkDoc | null;
  defaultKind: LinkKind;
  /** The order that puts a link at the end of its kind. */
  orderFor: (kind: LinkKind) => number;
}>();

const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{ saved: [] }>();

const { confirm } = useConfirm();

const KIND_HINT: Record<LinkKind, string> = {
  featured: "Cartão grande no topo da página, com imagem de capa.",
  link: "Uma linha na lista principal.",
  social: "Um ícone redondo por baixo do nome do instituto.",
};

interface LinkForm {
  endsAt: string;
  icon: LinkIcon | undefined;
  imageKey: string | undefined;
  kind: LinkKind;
  published: boolean;
  startsAt: string;
  subtitle: string;
  title: string;
  url: string;
}

const form = reactive<LinkForm>({
  endsAt: "",
  icon: undefined,
  imageKey: undefined,
  kind: props.defaultKind,
  published: true,
  startsAt: "",
  subtitle: "",
  title: "",
  url: "",
});

const saving = ref(false);
const error = ref("");
/** Picked by hand: a pasted URL no longer changes it. */
const iconPicked = ref(false);

function resetForm() {
  const { link } = props;
  form.endsAt = toLocalInput(link?.endsAt);
  form.icon = link?.icon;
  form.imageKey = link?.imageKey;
  form.kind = link?.kind ?? props.defaultKind;
  form.published = link?.published ?? true;
  form.startsAt = toLocalInput(link?.startsAt);
  form.subtitle = link?.subtitle ?? "";
  form.title = link?.title ?? "";
  form.url = link?.url ?? "";
  iconPicked.value = Boolean(link?.icon);
  error.value = "";
}

// Stays mounted so the close animation can play; re-seed on every open.
watch(open, (isOpen) => isOpen && resetForm(), { immediate: true });

watch(
  () => form.url,
  (url) => {
    if (!iconPicked.value) {
      form.icon = iconForUrl(url.trim());
    }
  }
);

function pickIcon(key: LinkIcon) {
  // Picking the chosen one again clears it.
  form.icon = form.icon === key ? undefined : key;
  iconPicked.value = form.icon !== undefined;
}

function orderOnSave(): number {
  const { link } = props;
  // Moved to another kind from here: it joins the end of that one.
  return link && link.kind === form.kind
    ? link.order
    : props.orderFor(form.kind);
}

async function save() {
  error.value = "";
  const startsAt = fromLocalInput(form.startsAt);
  const endsAt = fromLocalInput(form.endsAt);
  if (!isLinkUrl(form.url.trim())) {
    error.value = "URL inválido: use https://…, mailto:… ou tel:…";
    return;
  }
  if (form.kind === "social" && !form.icon) {
    error.value = "Escolha um ícone: as redes sociais mostram só o ícone.";
    return;
  }
  if (startsAt !== undefined && endsAt !== undefined && endsAt <= startsAt) {
    error.value = "O fim tem de ser depois do início.";
    return;
  }
  saving.value = true;
  const social = form.kind === "social";
  const payload = {
    endsAt,
    icon: form.icon,
    // Social links show their icon alone.
    imageKey: social ? undefined : form.imageKey,
    kind: form.kind,
    order: orderOnSave(),
    published: form.published,
    startsAt,
    subtitle: social ? undefined : form.subtitle.trim() || undefined,
    title: form.title.trim(),
    url: form.url.trim(),
  };
  try {
    if (props.link) {
      await $fetch(`/api/data/links/${props.link._id}`, {
        body: payload,
        method: "PUT",
      });
    } else {
      await $fetch("/api/data/links", { body: payload, method: "POST" });
    }
    toast.success(props.link ? "Link guardado." : "Link criado.");
    emit("saved");
    open.value = false;
  } catch (saveError: unknown) {
    error.value = fetchErrorMessage(saveError) ?? "Erro ao guardar.";
  } finally {
    saving.value = false;
  }
}

async function remove() {
  if (!props.link) {
    return;
  }
  const confirmed = await confirm({
    confirmLabel: "Apagar",
    danger: true,
    description:
      "Esta ação é irreversível e apaga também a contagem de cliques.",
    title: "Apagar este link?",
  });
  if (!confirmed) {
    return;
  }
  try {
    await $fetch(`/api/data/links/${props.link._id}`, { method: "DELETE" });
    toast.success("Link apagado.");
    open.value = false;
    emit("saved");
  } catch {
    toast.error("Não foi possível apagar o link.");
  }
}
</script>
