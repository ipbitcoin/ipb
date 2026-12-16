<template>
  <a :href="href" @click="open"><slot /></a>
</template>

<script setup lang="ts">
/**
 * A link between explorer pages: a real href (open in a new tab, copy the
 * link), while a plain click stays inside the window.
 */
const props = defineProps<{ to: string }>();

const localePath = useLocalePath();
const navigate = inject<(path: string) => void>("mempool:navigate", () => {});

const href = computed(() =>
  localePath(props.to === "/" ? "/play/mempool" : `/play/mempool${props.to}`)
);

function open(event: MouseEvent) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  navigate(props.to);
}
</script>
