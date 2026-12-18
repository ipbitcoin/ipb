<template>
  <div class="flex min-h-full flex-col px-[25px] pt-[20px] pb-[20px]">
    <!-- The summary on the left, the largest UTXOs on the right. -->
    <div class="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-6">
      <div>
        <h2 class="sp-legend pb-2">UTXOs</h2>
        <div class="sp-field">
          <span class="sp-label">Balance:</span>
          <span class="sp-mono min-w-[150px]">{{
            withUnit(balance, unit)
          }}</span>
          <span class="text-[#6b6b6b]">{{ fiat(balance) }}</span>
        </div>
        <div class="sp-field">
          <span class="sp-label">Mempool:</span>
          <span class="sp-mono min-w-[150px]">{{
            withUnit(mempool, unit)
          }}</span>
          <span class="text-[#6b6b6b]">{{ fiat(mempool) }}</span>
        </div>
        <div class="sp-field">
          <span class="sp-label">UTXOs:</span>
          <span>{{ rows.length }}</span>
        </div>
      </div>
      <SparrowUtxosChart class="h-[96px] min-w-0" :bars="bars" :unit="unit" />
    </div>

    <ContextMenuRoot :modal="false">
      <ContextMenuTrigger as-child>
        <div class="sp-table-box mt-2 min-h-[160px] flex-1">
          <table
            class="sp-table"
            role="grid"
            aria-label="UTXOs"
            aria-multiselectable="true"
          >
            <colgroup>
              <col class="w-[130px]" />
              <col class="w-[130px]" />
              <col />
              <col class="w-[22%]" />
              <col class="w-[130px]" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Output</th>
                <th scope="col">Address</th>
                <th scope="col">Label</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, position) in rows"
                :key="row.outpoint"
                :aria-selected="picked.has(row.outpoint)"
                :tabindex="position === cursor ? 0 : -1"
                :data-outpoint="row.outpoint"
                :class="row.coin.frozen && 'text-[#8a8a8a]'"
                @click="click($event, position)"
                @contextmenu="contextPick(position)"
                @keydown="onKey($event, position)"
              >
                <td>
                  <span v-if="row.coin.confirmations === 0" class="italic"
                    >Unconfirmed</span
                  >
                  <span
                    v-else-if="row.coin.immature"
                    title="Coinbase output, not yet spendable"
                  >
                    Immature
                  </span>
                  <template v-else>{{ date(row.time) }}</template>
                </td>
                <td class="sp-mono">
                  <span class="flex items-center gap-1">
                    <SparrowIcon
                      v-if="row.coin.frozen"
                      name="snowflake"
                      class="text-[11px] text-[#1e88cf]"
                      title="Frozen"
                    />
                    <span class="truncate" :title="row.outpoint"
                      >{{ row.coin.txid.slice(0, 8) }}..:{{
                        row.coin.vout
                      }}</span
                    >
                  </span>
                </td>
                <td class="sp-mono truncate" :title="row.coin.address">
                  {{ row.coin.address }}
                </td>
                <td class="truncate" :title="row.label">{{ row.label }}</td>
                <td class="sp-mono text-right">
                  {{ amount(row.coin.value, unit) }}
                </td>
              </tr>
              <tr v-if="rows.length === 0">
                <td colspan="5" class="h-24 text-center text-[#767676]">
                  {{ wallet.loaded.value ? "No UTXOs" : "Loading UTXOs..." }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </ContextMenuTrigger>
      <ContextMenuPortal disabled>
        <ContextMenuContent class="sp-menu">
          <ContextMenuItem
            class="sp-menu-item"
            :disabled="picked.size === 0"
            @select="sendSelected"
          >
            Send Selected
          </ContextMenuItem>
          <ContextMenuSeparator class="sp-menu-separator" />
          <ContextMenuItem
            class="sp-menu-item"
            :disabled="!anyUnfrozen"
            @select="freeze(true)"
          >
            Freeze UTXO{{ picked.size === 1 ? "" : "s" }}
          </ContextMenuItem>
          <ContextMenuItem
            class="sp-menu-item"
            :disabled="!anyFrozen"
            @select="freeze(false)"
          >
            Unfreeze UTXO{{ picked.size === 1 ? "" : "s" }}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenuPortal>
    </ContextMenuRoot>

    <div class="flex items-center gap-2.5 pt-4">
      <button
        type="button"
        class="sp-btn"
        :disabled="rows.length === 0"
        @click="selectAll"
      >
        Select All
      </button>
      <button
        type="button"
        class="sp-btn"
        :disabled="picked.size === 0"
        @click="picked = new Set()"
      >
        Clear
      </button>
      <span class="flex-1 text-right text-[#6b6b6b]" aria-live="polite">
        <template v-if="picked.size > 0">
          {{ picked.size }} selected · {{ withUnit(pickedTotal, unit) }}
        </template>
      </span>
      <button
        type="button"
        class="sp-btn sp-btn-default"
        :disabled="!canSend"
        @click="sendSelected"
      >
        <SparrowIcon name="send" class="text-[11px]" />
        Send Selected
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SparrowRuntime } from "~/composables/useSparrowWallets";
import { outpointOf } from "~/utils/wallet";

const props = defineProps<{ wallet: SparrowRuntime }>();
const sparrow = useSparrow();
const { amount, date, fiat, unitFor, withUnit } = useSparrowFormat();

const balance = computed(() => props.wallet.balance.value);
const mempool = computed(() => props.wallet.pendingBalance.value);
const unit = computed(() => unitFor(balance.value));

const rows = computed(() => {
  const labels = props.wallet.stored.value?.labels ?? {};
  const times = new Map(props.wallet.txs.value.map((tx) => [tx.txid, tx.time]));
  return props.wallet.coins.value
    .map((coin) => {
      const outpoint = outpointOf(coin);
      return {
        coin,
        label:
          labels[outpoint] ?? labels[coin.address] ?? labels[coin.txid] ?? "",
        outpoint,
        time: times.get(coin.txid) ?? 0,
      };
    })
    .toSorted((a, b) => b.coin.value - a.coin.value);
});

const picked = ref(new Set<string>());
const cursor = ref(0);
let anchor = 0;

// Coins that get spent leave the selection.
watch(rows, (list) => {
  const live = new Set(list.map((row) => row.outpoint));
  const kept = [...picked.value].filter((outpoint) => live.has(outpoint));
  if (kept.length !== picked.value.size) {
    picked.value = new Set(kept);
  }
  cursor.value = Math.min(cursor.value, Math.max(list.length - 1, 0));
});

const pickedRows = computed(() =>
  rows.value.filter((row) => picked.value.has(row.outpoint))
);
const pickedTotal = computed(() =>
  pickedRows.value.reduce((sum, row) => sum + row.coin.value, 0)
);
const anyFrozen = computed(() =>
  pickedRows.value.some((row) => row.coin.frozen)
);
const anyUnfrozen = computed(() =>
  pickedRows.value.some((row) => !row.coin.frozen)
);
const canSend = computed(
  () =>
    pickedRows.value.length > 0 &&
    pickedRows.value.every((row) => !row.coin.immature)
);

function range(from: number, to: number) {
  const [start, end] = from < to ? [from, to] : [to, from];
  return rows.value.slice(start, end + 1).map((row) => row.outpoint);
}

function click(event: MouseEvent, position: number) {
  const row = rows.value[position];
  if (!row) {
    return;
  }
  cursor.value = position;
  if (event.shiftKey) {
    picked.value = new Set(range(anchor, position));
    return;
  }
  anchor = position;
  if (event.metaKey || event.ctrlKey) {
    const next = new Set(picked.value);
    if (next.has(row.outpoint)) {
      next.delete(row.outpoint);
    } else {
      next.add(row.outpoint);
    }
    picked.value = next;
    return;
  }
  picked.value = new Set([row.outpoint]);
}

function contextPick(position: number) {
  const row = rows.value[position];
  if (row && !picked.value.has(row.outpoint)) {
    picked.value = new Set([row.outpoint]);
    cursor.value = position;
    anchor = position;
  }
}

function focusRow(position: number) {
  cursor.value = position;
  const outpoint = rows.value[position]?.outpoint;
  nextTick(() =>
    document
      .querySelector<HTMLElement>(`tr[data-outpoint="${outpoint}"]`)
      ?.focus()
  );
}

function selectAll() {
  picked.value = new Set(rows.value.map((row) => row.outpoint));
}

function onKey(event: KeyboardEvent, position: number) {
  const row = rows.value[position];
  if (!row) {
    return;
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = position + (event.key === "ArrowDown" ? 1 : -1);
    if (next < 0 || next >= rows.value.length) {
      return;
    }
    if (event.shiftKey) {
      picked.value = new Set(range(anchor, next));
    } else {
      anchor = next;
      picked.value = new Set([rows.value[next]?.outpoint ?? ""]);
    }
    focusRow(next);
  } else if (event.key === " ") {
    event.preventDefault();
    const next = new Set(picked.value);
    if (next.has(row.outpoint)) {
      next.delete(row.outpoint);
    } else {
      next.add(row.outpoint);
    }
    picked.value = next;
  } else if ((event.metaKey || event.ctrlKey) && event.key === "a") {
    event.preventDefault();
    selectAll();
  }
}

function freeze(value: boolean) {
  const stored = props.wallet.stored.value;
  if (!stored) {
    return;
  }
  const frozen = new Set(stored.frozen);
  for (const outpoint of picked.value) {
    if (value) {
      frozen.add(outpoint);
    } else {
      frozen.delete(outpoint);
    }
  }
  stored.frozen = [...frozen];
}

/** Send with exactly the picked coins, frozen or not, as Sparrow does. */
function sendSelected() {
  if (!canSend.value) {
    return;
  }
  const form = sparrow.sendForm(props.wallet.id, unit.value);
  form.required = pickedRows.value.map((row) => row.outpoint);
  form.replacing = null;
  sparrow.showFunction(props.wallet.id, "send");
}

const bars = computed(() =>
  rows.value.slice(0, 12).map((row) => ({
    id: row.outpoint,
    label: row.label || `${row.coin.txid.slice(0, 6)}..:${row.coin.vout}`,
    selected: picked.value.has(row.outpoint),
    value: row.coin.value,
  }))
);
</script>
