/** Brings a screen back scrolled to where it was left. */
export function useBevolutScroll(target: Readonly<Ref<HTMLElement | null>>) {
  const here = useBevolut().place();
  onMounted(() => {
    target.value?.scrollTo({ top: here.scroll });
  });
  onBeforeUnmount(() => {
    here.scroll = target.value?.scrollTop ?? 0;
  });
}
