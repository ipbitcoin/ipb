<template>
  <div class="flex flex-col gap-6">
    <header class="flex flex-wrap items-end gap-x-4 gap-y-3">
      <div class="flex flex-col gap-1">
        <h1 class="text-3xl font-light">Links</h1>
        <a
          :href="linksUrl"
          target="_blank"
          rel="noopener"
          class="focus-ring group/site flex w-fit items-center gap-1 rounded text-sm text-neutral-500 transition-colors duration-150 hover:text-neutral-900"
        >
          {{ hostOf(linksUrl) }}
          <IconArrow
            class="size-3.5 -rotate-45 transition-[translate] duration-150 ease-out group-hover/site:translate-x-px group-hover/site:-translate-y-px"
          />
        </a>
        <p class="text-sm text-neutral-500">
          Arraste para reordenar ou mudar de secção.
        </p>
      </div>
      <div class="ml-auto flex items-center gap-3">
        <span
          v-if="links"
          class="hidden text-sm text-neutral-500 tabular-nums sm:block"
        >
          {{ totalClicks }}
        </span>
        <UiButton size="sm" @click="openNew('link')">
          <IconPlus class="size-4" />
          Novo link
        </UiButton>
      </div>
    </header>

    <div
      class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]"
    >
      <div v-if="!links" class="flex flex-col gap-8" aria-busy="true">
        <div v-for="n in 3" :key="n" class="flex flex-col gap-2">
          <div class="h-4 w-28 animate-pulse rounded bg-neutral-200" />
          <div class="h-14 animate-pulse rounded-lg bg-neutral-200/70" />
          <div class="h-14 animate-pulse rounded-lg bg-neutral-200/50" />
        </div>
      </div>

      <DragDropProvider
        v-else
        :sensors="drag.sensors"
        @drag-start="drag.handlers.onDragStart"
        @drag-move="drag.handlers.onDragMove"
        @drag-over="drag.handlers.onDragOver"
        @drag-end="drag.handlers.onDragEnd"
      >
        <div class="flex flex-col gap-8">
          <LinkGroup
            v-for="group in KIND_GROUPS"
            :key="group.key"
            :group="group"
            :links="drag.groups.value[group.key] ?? []"
            :now="now"
            @add="openNew(group.key)"
            @open="openEdit"
            @toggle="togglePublished"
          />
        </div>
      </DragDropProvider>

      <!-- What visitors see right now, drawn by the public page's own
           components. Edits reach the real page within about a minute. -->
      <aside
        aria-label="Pré-visualização"
        class="sticky top-8 hidden flex-col items-center gap-3 lg:flex"
      >
        <div
          class="w-full rounded-[2.75rem] bg-neutral-950 p-2.5 shadow-[0_0_0_1px_oklch(0_0_0/0.1),0_24px_48px_-16px_oklch(0_0_0/0.35)]"
        >
          <div
            class="h-[min(46rem,calc(100dvh-9rem))] overflow-y-auto overscroll-contain rounded-[2.25rem] bg-white [scrollbar-width:none]"
          >
            <LinksPage :links="preview" :animated="false" target="_blank">
              <template #empty>Ainda não há links visíveis.</template>
            </LinksPage>
          </div>
        </div>
        <p class="text-center text-xs text-pretty text-neutral-500">
          Pré-visualização. A página pública atualiza em cerca de um minuto.
        </p>
      </aside>
    </div>

    <LinkEditor
      v-model:open="editorOpen"
      :link="editing"
      :default-kind="editorKind"
      :order-for="(kind) => appendOrder(cards, kind)"
      @saved="refresh"
    />
  </div>
</template>

<script setup lang="ts">
import { DragDropProvider } from "@dnd-kit/vue";
import { toast } from "vue-sonner";

import type { CardMove } from "~/utils/boards";
import { appendOrder } from "~/utils/boards";
import type { LinkDoc, LinkKind } from "~/utils/links";
import {
  hostOf,
  isLinkKind,
  KIND_GROUPS,
  linkPayload,
  previewLinks,
} from "~/utils/links";

useHead({ title: "Links · IPB Admin" });

const config = useRuntimeConfig();
const linksUrl = String(config.public.LINKS_URL);

const { data: links, refresh } = useFetch<LinkDoc[]>("/api/data/links");
useRefreshOnReturn(refresh);

// Schedules turn over on their own: keep "now" moving.
const now = ref(Date.now());
const clock = setInterval(() => {
  now.value = Date.now();
}, 30_000);
onBeforeUnmount(() => clearInterval(clock));

/** Links as board cards, their kind in the board's `status` slot. */
const cards = computed(() =>
  (links.value ?? []).map((link) => ({ ...link, status: link.kind }))
);

/** Each kind's links, in page order. */
function byKind() {
  const groups = Object.fromEntries(
    KIND_GROUPS.map((group): [string, typeof cards.value] => [group.key, []])
  );
  for (const card of cards.value.toSorted((a, b) => a.order - b.order)) {
    groups[card.kind]?.push(card);
  }
  return groups;
}

const preview = computed(() =>
  previewLinks(links.value ?? [], now.value, String(config.public.CDN_HOST))
);

const totalClicks = computed(() => {
  const total = (links.value ?? []).reduce((sum, l) => sum + l.clicks, 0);
  return `${new Intl.NumberFormat("pt-PT").format(total)} ${total === 1 ? "clique" : "cliques"} no total`;
});

const editorOpen = ref(false);
const editing = ref<LinkDoc | null>(null);
const editorKind = ref<LinkKind>("link");

function openNew(kind: LinkKind) {
  editing.value = null;
  editorKind.value = kind;
  editorOpen.value = true;
}

function openEdit(link: LinkDoc) {
  editing.value = link;
  editorKind.value = link.kind;
  editorOpen.value = true;
}

/** Replaces fetched links; `useFetch` data is shallow, so never mutate it. */
function patchLinks(changes: Map<string, Partial<LinkDoc>>) {
  links.value = (links.value ?? []).map((link) => {
    const change = changes.get(link._id);
    return change ? { ...link, ...change } : link;
  });
}

async function onMove(moves: CardMove[]) {
  const iconless = moves.find(
    (move) =>
      move.status === "social" &&
      !links.value?.find((link) => link._id === move.id)?.icon
  );
  if (iconless) {
    // Social links are their icon alone; the server refuses one without.
    toast.error(
      "Escolha um ícone para este link antes de o pôr nas redes sociais."
    );
    await refresh();
    return;
  }
  // Optimistic: reflect the drop at once, reconcile on failure.
  patchLinks(
    new Map(
      moves.flatMap((move): [string, Partial<LinkDoc>][] =>
        isLinkKind(move.status)
          ? [[move.id, { kind: move.status, order: move.order }]]
          : []
      )
    )
  );
  try {
    await Promise.all(
      moves.map((move) =>
        $fetch("/api/links/move", {
          body: { id: move.id, kind: move.status, order: move.order },
          method: "POST",
        })
      )
    );
  } catch (error: unknown) {
    toast.error(fetchErrorMessage(error) ?? "Não foi possível mover o link.");
    await refresh();
  }
}

const drag = useBoardDrag(byKind, onMove);

async function togglePublished(link: LinkDoc, published: boolean) {
  patchLinks(new Map([[link._id, { published }]]));
  try {
    await $fetch(`/api/data/links/${link._id}`, {
      body: linkPayload({ ...link, published }),
      method: "PUT",
    });
  } catch (error: unknown) {
    toast.error(
      fetchErrorMessage(error) ?? "Não foi possível atualizar o link."
    );
    await refresh();
  }
}
</script>
