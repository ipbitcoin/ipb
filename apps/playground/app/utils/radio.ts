/**
 * Arrow keys in a group of role="radio" buttons: the next or previous
 * one takes the focus and is chosen, as with native radios. The group
 * is one Tab stop when only its checked radio has tabindex 0.
 */
export function radioArrows(event: KeyboardEvent) {
  const steps: Record<string, number> = {
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -1,
  };
  const step = steps[event.key];
  const group = event.currentTarget;
  if (!step || !(group instanceof HTMLElement)) {
    return;
  }
  const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
  const active = document.activeElement;
  const at = active instanceof HTMLElement ? radios.indexOf(active) : -1;
  const next = radios[(at + step + radios.length) % radios.length];
  if (at === -1 || !next) {
    return;
  }
  event.preventDefault();
  next.focus();
  next.click();
}
