/** A random integer below `max`, from the browser's secure source. */
export function randomBelow(max: number): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value % max;
}

/** A shuffled copy of `items` (Fisher-Yates). */
export function shuffled<Item>(items: readonly Item[]): Item[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = randomBelow(index + 1);
    const here = copy[index];
    const there = copy[other];
    if (here !== undefined && there !== undefined) {
      copy[index] = there;
      copy[other] = here;
    }
  }
  return copy;
}
