<template>
  <AdminModal
    v-model:open="open"
    :title="link ? 'Editar link' : 'Novo link'"
    :description="KIND_HINT[form.kind]"
  >
    <form class="flex flex-col gap-5" novalidate @submit.prevent="save">
      <RadioGroupRoot
        v-model="kind"
        aria-label="Tipo"
        orientation="horizontal"
        class="grid grid-cols-3 gap-1 rounded-lg bg-neutral-950/5 p-1"
      >
        <RadioGroupItem
          v-for="group in KIND_GROUPS"
          :key="group.key"
          :value="group.key"
          class="h-8 cursor-pointer rounded-md text-sm font-medium text-neutral-500 outline-none transition-[background-color,color,box-shadow] duration-150 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-brand data-[state=checked]:bg-white data-[state=checked]:text-neutral-950 data-[state=checked]:shadow-border"
        >
          {{ group.label }}
        </RadioGroupItem>
      </RadioGroupRoot>

      <AdminField label="Título" required html-for="link-title">
        <input
          id="link-title"
          ref="titleInput"
          v-model="form.title"
          type="text"
          maxlength="80"
          class="field-input"
          :aria-invalid="Boolean(errors.title)"
          :aria-describedby="errors.title ? 'link-title-error' : undefined"
          :placeholder="
            form.kind === 'social'
              ? 'Ex.: X (@ipbitcoin)'
              : 'Ex.: Próxima formação'
          "
        />
        <p v-if="errors.title" id="link-title-error" :class="ERROR">
          {{ errors.title }}
        </p>
      </AdminField>

      <AdminField
        label="URL"
        required
        html-for="link-url"
        hint="https://…, mailto:… ou tel:…"
      >
        <input
          id="link-url"
          ref="urlInput"
          v-model="form.url"
          type="text"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          class="field-input font-mono text-[13px]!"
          placeholder="https://"
          :aria-invalid="Boolean(errors.url)"
          :aria-describedby="errors.url ? 'link-url-error' : undefined"
          @blur="checkUrl"
        />
        <p v-if="errors.url" id="link-url-error" :class="ERROR">
          {{ errors.url }}
        </p>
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
        :required="form.kind === 'social'"
        :hint="iconHint"
      >
        <ToggleGroupRoot
          v-model="icon"
          type="single"
          aria-label="Ícone"
          :aria-describedby="errors.icon ? 'link-icon-error' : undefined"
          class="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1"
        >
          <ToggleGroupItem
            v-for="key in LINK_ICONS"
            :key="key"
            :value="key"
            :aria-label="ICON_LABELS[key]"
            :title="ICON_LABELS[key]"
            class="grid aspect-square cursor-pointer place-items-center rounded-lg text-neutral-600 outline-none transition-[background-color,color] duration-150 hover:bg-neutral-950/5 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand data-[state=on]:bg-neutral-950 data-[state=on]:text-white"
          >
            <LinksIcon :name="key" class="size-[1.125rem]" />
          </ToggleGroupItem>
        </ToggleGroupRoot>
        <p v-if="errors.icon" id="link-icon-error" :class="ERROR">
          {{ errors.icon }}
        </p>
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
        <AdminMediaUpload
          v-model="form.imageKey"
          accept="image/*"
          keep-replaced
        />
        <p
          v-if="form.kind === 'featured' && !form.imageKey"
          class="text-xs text-amber-700"
        >
          Sem capa, o destaque perde força: junte uma imagem.
        </p>
      </AdminField>

      <fieldset
        class="flex flex-col gap-1.5"
        :aria-describedby="errors.schedule ? 'link-schedule-error' : undefined"
      >
        <legend class="field-label mb-1.5">
          Agendamento
          <span class="ml-2 text-xs font-normal text-neutral-500">
            Opcional · hora local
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
              ref="endsInput"
              v-model="form.endsAt"
              type="datetime-local"
              :min="form.startsAt || undefined"
              class="field-input"
              :aria-invalid="Boolean(errors.schedule)"
            />
          </label>
        </div>
        <p v-if="errors.schedule" id="link-schedule-error" :class="ERROR">
          {{ errors.schedule }}
        </p>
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
        v-if="errors.form"
        role="alert"
        class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
      >
        {{ errors.form }}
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
          class="text-xs text-neutral-500 tabular-nums"
          :title="`${link.clicks} cliques desde a criação`"
        >
          {{ link.clicks }} {{ link.clicks === 1 ? "clique" : "cliques" }}
        </span>
        <UiButton type="submit" size="sm" class="ml-auto" :loading="saving">
          {{ link ? "Guardar" : "Criar link" }}
        </UiButton>
      </footer>
    </form>
  </AdminModal>
</template>

<script setup lang="ts">
import { isLinkUrl, LINK_ICONS } from "@ipb/backend/lib";
import type { AcceptableValue } from "reka-ui";
import { toast } from "vue-sonner";

import type { LinkDoc, LinkIcon, LinkKind } from "~/utils/links";
import {
  fromLocalInput,
  ICON_LABELS,
  iconForUrl,
  isLinkIcon,
  isLinkKind,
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

const ERROR = "text-xs text-red-700";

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

interface LinkErrors {
  form?: string;
  icon?: string;
  schedule?: string;
  title?: string;
  url?: string;
}

const errors = reactive<LinkErrors>({});

const saving = ref(false);
/** Picked by hand: a pasted URL no longer changes it. */
const iconPicked = ref(false);

const titleInput = useTemplateRef<HTMLInputElement>("titleInput");
const urlInput = useTemplateRef<HTMLInputElement>("urlInput");
const endsInput = useTemplateRef<HTMLInputElement>("endsInput");

const kind = computed({
  get: () => form.kind,
  set: (value: AcceptableValue) => {
    if (typeof value === "string" && isLinkKind(value)) {
      form.kind = value;
    }
  },
});

// Picking the chosen icon again clears it.
const icon = computed({
  get: () => form.icon,
  set: (value: AcceptableValue | AcceptableValue[]) => {
    form.icon =
      typeof value === "string" && isLinkIcon(value) ? value : undefined;
    iconPicked.value = form.icon !== undefined;
    errors.icon = undefined;
  },
});

const iconHint = computed((): string | undefined => {
  if (form.icon && !iconPicked.value) {
    return "Detetado pelo URL";
  }
  if (form.kind !== "social") {
    return form.imageKey ? "A imagem substitui o ícone" : "Opcional";
  }
});

function clearErrors() {
  errors.form = undefined;
  errors.icon = undefined;
  errors.schedule = undefined;
  errors.title = undefined;
  errors.url = undefined;
}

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
  // A saved link keeps the icon it has, even none: reopening it mustn't guess.
  iconPicked.value = Boolean(link);
  clearErrors();
}

// Stays mounted so the close animation can play; re-seed on every open.
watch(open, (isOpen) => isOpen && resetForm(), { immediate: true });

watch(
  () => form.url,
  (url) => {
    if (!iconPicked.value) {
      form.icon = iconForUrl(url.trim());
    }
    if (errors.url && isLinkUrl(url.trim())) {
      errors.url = undefined;
    }
  }
);

watch(
  () => form.title,
  (title) => {
    if (title.trim()) {
      errors.title = undefined;
    }
  }
);

const URL_ERROR = "URL inválido: use https://…, mailto:… ou tel:…";

/** On leaving the field: a typo shows before saving. */
function checkUrl() {
  const url = form.url.trim();
  errors.url = url && !isLinkUrl(url) ? URL_ERROR : undefined;
}

/** Field by field; focuses the first field that's wrong. */
function validate(startsAt?: number, endsAt?: number): boolean {
  clearErrors();
  const url = form.url.trim();
  if (!form.title.trim()) {
    errors.title = "Escreva um título.";
  }
  if (!url) {
    errors.url = "Indique para onde o link leva.";
  } else if (!isLinkUrl(url)) {
    errors.url = URL_ERROR;
  }
  if (form.kind === "social" && !form.icon) {
    errors.icon = "As redes sociais mostram só o ícone: escolha um.";
  }
  if (startsAt !== undefined && endsAt !== undefined && endsAt <= startsAt) {
    errors.schedule = "O fim tem de ser depois do início.";
  }
  const first = errors.title
    ? titleInput.value
    : errors.url
      ? urlInput.value
      : errors.schedule
        ? endsInput.value
        : null;
  first?.focus();
  return !(errors.title || errors.url || errors.icon || errors.schedule);
}

function orderOnSave(): number {
  const { link } = props;
  // Moved to another kind from here: it joins the end of that one.
  return link && link.kind === form.kind
    ? link.order
    : props.orderFor(form.kind);
}

async function save() {
  const startsAt = fromLocalInput(form.startsAt);
  const endsAt = fromLocalInput(form.endsAt);
  if (!validate(startsAt, endsAt)) {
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
    // The replaced image goes only now: cancelling keeps the page's image.
    const replaced = props.link?.imageKey;
    if (replaced && replaced !== payload.imageKey) {
      $fetch("/api/media-delete", {
        body: { key: replaced },
        method: "POST",
      }).catch(() => {});
    }
    toast.success(props.link ? "Link guardado." : "Link criado.");
    emit("saved");
    open.value = false;
  } catch (saveError: unknown) {
    errors.form = fetchErrorMessage(saveError) ?? "Erro ao guardar.";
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
