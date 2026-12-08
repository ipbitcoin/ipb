<template>
  <div class="flex items-center gap-3 p-2 pr-3">
    <span
      class="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-neutral-950/4 text-neutral-800 outline -outline-offset-1 outline-black/5"
    >
      <img
        v-if="link.imageKey && link.kind !== 'social'"
        :src="`https://${cdnHost}/${link.imageKey}`"
        alt=""
        class="size-full object-cover"
        draggable="false"
      />
      <LinksIcon v-else :name="link.icon" class="size-[1.125rem]" />
    </span>

    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span
        class="truncate text-sm font-medium text-neutral-900"
        :class="status === 'live' ? '' : 'text-neutral-500'"
      >
        {{ link.title }}
      </span>
      <span class="flex min-w-0 items-center gap-2 text-xs text-neutral-500">
        <span
          v-if="status !== 'live'"
          class="shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium"
          :class="STATUS_CLASS[status]"
        >
          {{ statusLabel }}
        </span>
        <span class="truncate">{{ hostOf(link.url) || link.url }}</span>
      </span>
    </div>

    <span
      class="hidden shrink-0 text-xs text-neutral-500 tabular-nums sm:block"
      :title="`${link.clicks} cliques`"
    >
      {{ clicks }}
    </span>

    <SwitchRoot
      :model-value="link.published"
      :aria-label="link.published ? 'Despublicar' : 'Publicar'"
      :title="link.published ? 'Publicado' : 'Rascunho'"
      class="relative flex h-5 w-8.5 shrink-0 cursor-pointer items-center rounded-full bg-neutral-200 p-0.5 outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=checked]:bg-neutral-900"
      @update:model-value="(value) => emit('toggle', value)"
    >
      <SwitchThumb
        class="size-4 rounded-full bg-white shadow-sm transition-[translate] duration-150 ease-out data-[state=checked]:translate-x-3.5"
      />
    </SwitchRoot>
  </div>
</template>

<script setup lang="ts">
import type { LinkDoc, LinkStatus } from "~/utils/links";
import { formatMoment, hostOf, linkStatus } from "~/utils/links";

const props = defineProps<{ link: LinkDoc; now: number }>();
const emit = defineEmits<{ toggle: [published: boolean] }>();

const config = useRuntimeConfig();
const cdnHost = String(config.public.CDN_HOST);

const STATUS_CLASS: Record<LinkStatus, string> = {
  draft: "bg-neutral-950/6 text-neutral-600",
  expired: "bg-red-50 text-red-700",
  live: "",
  scheduled: "bg-sky-50 text-sky-700",
};

const status = computed(() => linkStatus(props.link, props.now));

const statusLabel = computed(() => {
  const { endsAt, startsAt } = props.link;
  if (status.value === "scheduled") {
    return startsAt === undefined
      ? "Agendado"
      : `A partir de ${formatMoment(startsAt)}`;
  }
  if (status.value === "expired") {
    return endsAt === undefined
      ? "Expirado"
      : `Terminou ${formatMoment(endsAt)}`;
  }
  return status.value === "draft" ? "Rascunho" : "";
});

const COMPACT = new Intl.NumberFormat("pt-PT", { notation: "compact" });
const clicks = computed(() =>
  props.link.clicks === 1
    ? "1 clique"
    : `${COMPACT.format(props.link.clicks)} cliques`
);
</script>
