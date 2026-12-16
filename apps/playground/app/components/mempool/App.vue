<template>
  <!-- A section, not a page: its header, footer and content add no
       landmarks of their own to the page around the window. -->
  <section
    ref="root"
    aria-label="mempool"
    class="mp-root @container h-full overflow-y-auto"
  >
    <div class="flex min-h-full flex-col">
      <MempoolHeader :view="route.view" />
      <div ref="main" tabindex="-1" class="flex-1 outline-none">
        <MempoolBlockchain
          v-if="route.view !== 'missing'"
          :selected="selected"
        />
        <div class="mx-auto w-full max-w-6xl px-3 pb-12 @lg:px-5">
          <MempoolDashboard v-if="route.view === 'home'" />
          <MempoolBlocksPage v-else-if="route.view === 'blocks'" />
          <!-- Keyed: a new id is a fresh page, never the last one's data. -->
          <MempoolBlockPage
            v-else-if="route.view === 'block'"
            :key="`block:${route.id}`"
            :block-id="route.id"
          />
          <MempoolTxPage
            v-else-if="route.view === 'tx'"
            :key="`tx:${route.id}`"
            :txid="route.id"
          />
          <MempoolAddressPage
            v-else-if="route.view === 'address'"
            :key="`address:${route.id}`"
            :address="route.id"
          />
          <MempoolNotFound v-else />
        </div>
      </div>
      <MempoolFooter />
    </div>
  </section>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

/**
 * mempool.space for the playground chain. `path` is the explorer's own
 * route ("/", "/blocks", "/block/<id>", "/tx/<txid>", "/address/<a>");
 * links inside emit `navigate` with the next one.
 */
const props = defineProps<{ path: string }>();
const emit = defineEmits<{ navigate: [path: string] }>();

type View = "home" | "blocks" | "block" | "tx" | "address" | "missing";

interface Route {
  view: View;
  id: string;
}

function decode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

function parse(path: string): Route {
  const clean = path.split(/[?#]/)[0] ?? "";
  const parts = clean.split("/").filter((part) => part !== "");
  const [first, second] = parts;
  if (first === undefined) {
    return { id: "", view: "home" };
  }
  if (parts.length === 1 && first === "blocks") {
    return { id: "", view: "blocks" };
  }
  const id = second === undefined ? null : decode(second);
  if (parts.length === 2 && id !== null && id.trim() !== "") {
    if (first === "block") {
      return { id: id.trim(), view: "block" };
    }
    if (first === "tx") {
      return { id: id.trim().toLowerCase(), view: "tx" };
    }
    if (first === "address") {
      return { id: id.trim(), view: "address" };
    }
  }
  return { id: "", view: "missing" };
}

const route = computed(() => parse(props.path));

provide("mempool:navigate", (path: string) => {
  emit("navigate", path);
});

// The strip marks the block being looked at, as the real site does: the
// block page's own block, or where a transaction sits.
const { data: tx } = useLiveQuery(api.explorer.tx, () =>
  route.value.view === "tx" ? { txid: route.value.id } : null
);

const selected = computed(() => {
  const { view, id } = route.value;
  if (view === "block") {
    return /^\d+$/.test(id)
      ? { height: Number(id) }
      : { hash: id.toLowerCase() };
  }
  const found = tx.value;
  if (view === "tx" && found && found.txid === id) {
    if (found.status === "confirmed" && found.height !== undefined) {
      return { height: found.height };
    }
    if (found.status === "mempool" && found.blocksAhead !== null) {
      return { projected: found.blocksAhead };
    }
  }
  return null;
});

// A new page starts at the top. Focus follows when the click came from
// inside the explorer, so keyboard and screen reader users land on it.
const root = useTemplateRef<HTMLElement>("root");
const main = useTemplateRef<HTMLElement>("main");
watch(
  () => props.path,
  async () => {
    const inside = root.value?.contains(document.activeElement) ?? false;
    await nextTick();
    root.value?.scrollTo({ top: 0 });
    if (inside) {
      main.value?.focus({ preventScroll: true });
    }
  }
);
</script>

<style>
/* The explorer's own palette: dark navy, in the spirit of mempool.space. */
.mp-root {
  --mp-bg: #0f1326;
  --scrollbar-thumb: oklch(1 0 0 / 0.18);
  --scrollbar-thumb-hover: oklch(1 0 0 / 0.3);
  --mp-header: #161b35;
  --mp-card: #1b2140;
  --mp-raised: #242b4f;
  --mp-line: #2c3459;
  --mp-text: #eef1ff;
  --mp-muted: #a3abcf;
  --mp-link: #5ea8ff;
  --mp-link-hover: #93c5ff;
  --mp-green: #4cd38a;
  --mp-red: #ff7a8a;
  --mp-amber: #ffc457;
  --mp-focus: #93c5ff;
  background-color: var(--mp-bg);
  color: var(--mp-text);
  color-scheme: dark;
}

.mp-root
  :where(
    a,
    button,
    input,
    select,
    summary,
    [tabindex]:not([tabindex="-1"])
  ):focus-visible {
  outline: 2px solid var(--mp-focus);
  outline-offset: 2px;
}
</style>
