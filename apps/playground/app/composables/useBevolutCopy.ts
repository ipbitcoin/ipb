/** Copies a text, and says whether it worked. */
export function useBevolutCopy() {
  const { say } = useBevolut();
  return async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say("bevolut.common.copied");
    } catch {
      say("bevolut.common.copyFailed");
    }
  };
}
