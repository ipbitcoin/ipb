let now: Ref<number> | undefined;

/** The time, ticking once a second: countdowns and "2 min ago" labels. */
export function useNow(): Ref<number> {
  if (!now) {
    const tick = ref(Date.now());
    if (import.meta.client) {
      setInterval(() => {
        tick.value = Date.now();
      }, 1000);
    }
    now = tick;
  }
  return now;
}
