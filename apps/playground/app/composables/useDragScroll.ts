/** Pixels a mouse moves before a press becomes a drag. */
const DRAG_THRESHOLD = 5;
/** How far a release carries on at its last speed, in ms. */
const GLIDE_MS = 200;

/** Where a child sits when centred in the scroller, in scroll units. */
function centredLeft(scroller: HTMLElement, child: Element, scale: number) {
  const box = scroller.getBoundingClientRect();
  const rect = child.getBoundingClientRect();
  return (
    scroller.scrollLeft +
    (rect.left - box.left) / scale +
    rect.width / scale / 2 -
    scroller.clientWidth / 2
  );
}

/**
 * Lets a mouse drag a horizontal scroller, as a finger can, and settles on
 * the nearest child when let go. A drag never counts as a click. Works
 * inside a scaled phone frame: screen pixels become the scroller's own.
 */
export function useDragScroll(target: Readonly<Ref<HTMLElement | null>>) {
  const dragging = ref(false);
  let pointerId = -1;
  let startX = 0;
  let startLeft = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocity = 0;
  let scale = 1;
  let moved = false;

  function onPointerdown(event: PointerEvent) {
    const scroller = target.value;
    if (!scroller || event.pointerType !== "mouse" || event.button !== 0) {
      return;
    }
    pointerId = event.pointerId;
    startX = event.clientX;
    lastX = event.clientX;
    lastTime = event.timeStamp;
    startLeft = scroller.scrollLeft;
    velocity = 0;
    moved = false;
    scale = scroller.getBoundingClientRect().width / scroller.offsetWidth || 1;
  }

  function onPointermove(event: PointerEvent) {
    const scroller = target.value;
    if (!scroller || event.pointerId !== pointerId) {
      return;
    }
    const distance = event.clientX - startX;
    if (!moved) {
      if (Math.abs(distance) < DRAG_THRESHOLD) {
        return;
      }
      moved = true;
      dragging.value = true;
      scroller.setPointerCapture(pointerId);
      // Snapping would fight the pointer; it comes back after the glide.
      scroller.style.scrollSnapType = "none";
      window.getSelection()?.removeAllRanges();
    }
    const elapsed = Math.max(1, event.timeStamp - lastTime);
    velocity = (event.clientX - lastX) / scale / elapsed;
    lastX = event.clientX;
    lastTime = event.timeStamp;
    scroller.scrollLeft = startLeft - distance / scale;
  }

  function settle(scroller: HTMLElement) {
    const projected = scroller.scrollLeft - velocity * GLIDE_MS;
    let best = scroller.scrollLeft;
    let nearest = Infinity;
    for (const child of scroller.children) {
      const centre = centredLeft(scroller, child, scale);
      if (Math.abs(centre - projected) < nearest) {
        nearest = Math.abs(centre - projected);
        best = centre;
      }
    }
    const max = scroller.scrollWidth - scroller.clientWidth;
    const left = Math.min(max, Math.max(0, best));
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const restore = () => {
      scroller.style.scrollSnapType = "";
    };
    if (Math.abs(left - scroller.scrollLeft) < 1) {
      restore();
      return;
    }
    if ("onscrollend" in scroller) {
      scroller.addEventListener("scrollend", restore, { once: true });
    } else {
      setTimeout(restore, 400);
    }
    scroller.scrollTo({ behavior: reduced ? "auto" : "smooth", left });
  }

  function onPointerup(event: PointerEvent) {
    const scroller = target.value;
    if (!scroller || event.pointerId !== pointerId) {
      return;
    }
    pointerId = -1;
    if (!moved) {
      return;
    }
    dragging.value = false;
    settle(scroller);
    // The click that follows this release belongs to the drag.
    setTimeout(() => {
      moved = false;
    }, 0);
  }

  function onClickCapture(event: MouseEvent) {
    if (moved) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  // Keys as v-on takes them: "clickCapture" listens in the capture phase.
  return {
    dragging,
    handlers: {
      clickCapture: onClickCapture,
      pointercancel: onPointerup,
      pointerdown: onPointerdown,
      pointermove: onPointermove,
      pointerup: onPointerup,
    },
  };
}
