<template>
  <section ref="element" class="flex flex-col gap-2">
    <header class="flex items-end justify-between gap-3 px-1">
      <div class="flex min-w-0 flex-col gap-0.5">
        <h2
          class="flex items-center gap-2 text-sm font-medium text-neutral-900"
        >
          {{ group.label }}
          <span class="font-normal text-neutral-400 tabular-nums">
            {{ links.length }}
          </span>
        </h2>
        <p class="text-xs text-neutral-500">{{ group.description }}</p>
      </div>
      <button
        type="button"
        :class="ICON_BUTTON"
        :aria-label="`Adicionar a ${group.label}`"
        :title="`Adicionar a ${group.label}`"
        @click="emit('add')"
      >
        <IconPlus class="size-4" />
      </button>
    </header>

    <div class="flex min-h-16 flex-col gap-1.5">
      <BoardCard
        v-for="(link, index) in links"
        :id="link._id"
        :key="link._id"
        :index="index"
        :group="group.key"
        @open="emit('open', link)"
      >
        <LinkItem
          :link="link"
          :now="now"
          @toggle="(published) => emit('toggle', link, published)"
        />
      </BoardCard>
      <!-- Also the drop target for an empty group. -->
      <button
        v-if="links.length === 0"
        type="button"
        class="flex h-16 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-neutral-300 text-sm text-neutral-500 transition-colors duration-150 hover:border-neutral-400 hover:text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        @click="emit('add')"
      >
        <IconPlus class="size-4" />
        Adicionar ou arrastar para aqui
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { CollisionPriority } from "@dnd-kit/abstract";
import { useDroppable } from "@dnd-kit/vue";

import type { KIND_GROUPS, LinkDoc } from "~/utils/links";
import { ICON_BUTTON } from "~/utils/ui";

const props = defineProps<{
  group: (typeof KIND_GROUPS)[number];
  links: LinkDoc[];
  now: number;
}>();

const emit = defineEmits<{
  add: [];
  open: [link: LinkDoc];
  toggle: [link: LinkDoc, published: boolean];
}>();

const element = useTemplateRef<HTMLElement>("element");

// Low priority: a link under the pointer wins over the group around it.
useDroppable({
  accept: "card",
  collisionPriority: CollisionPriority.Low,
  element,
  id: () => props.group.key,
  type: "column",
});
</script>
