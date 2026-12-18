<template>
  <div class="flex min-h-full flex-col px-[25px] pt-[20px] pb-[15px]">
    <!-- The summary on the left, the balance over time on the right. -->
    <div class="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-6">
      <div>
        <h2 class="sp-legend pb-2">Transactions</h2>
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
          <span class="sp-label">Transactions:</span>
          <span>{{ wallet.txs.value.length }}</span>
          <button
            type="button"
            class="sp-btn ml-2 min-h-[21px] px-1.5"
            aria-label="Export transactions as CSV"
            title="Export transactions as CSV"
            :disabled="wallet.txs.value.length === 0"
            @click="exportCsv"
          >
            <SparrowIcon name="export" class="text-[11px]" />
          </button>
        </div>
      </div>
      <SparrowBalanceChart
        class="h-[96px] min-w-0"
        :points="chartPoints"
        :selected="selected"
        :unit="unit"
      />
    </div>

    <ContextMenuRoot :modal="false">
      <ContextMenuTrigger as-child>
        <div class="sp-table-box mt-2 min-h-[180px] flex-1">
          <table class="sp-table" role="treegrid" aria-label="Transactions">
            <colgroup>
              <col class="w-[170px]" />
              <col />
              <col class="w-[150px]" />
              <col class="w-[150px]" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Label</th>
                <th scope="col">Value</th>
                <th scope="col">Balance</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="row in rows" :key="row.tx.txid">
                <tr
                  aria-level="1"
                  :aria-selected="selected === row.tx.txid"
                  :aria-expanded="expanded.has(row.tx.txid)"
                  :tabindex="focusTarget === row.tx.txid ? 0 : -1"
                  :data-txid="row.tx.txid"
                  @click="selected = row.tx.txid"
                  @contextmenu="selected = row.tx.txid"
                  @dblclick="view(row.tx)"
                  @keydown="onKey($event, row.tx)"
                >
                  <td>
                    <span class="flex items-center gap-1">
                      <button
                        type="button"
                        tabindex="-1"
                        class="grid size-4 shrink-0 place-items-center text-[9px]"
                        :aria-label="
                          expanded.has(row.tx.txid) ? 'Collapse' : 'Expand'
                        "
                        @click.stop="toggle(row.tx.txid)"
                      >
                        <span
                          class="transition-transform duration-100"
                          :class="expanded.has(row.tx.txid) && 'rotate-90'"
                          aria-hidden="true"
                          >▶</span
                        >
                      </button>
                      <span
                        v-if="row.tx.pending"
                        class="italic"
                        :title="`Fee rate: ${row.tx.feeRate.toFixed(1)} sats/vB`"
                        >Unconfirmed</span
                      >
                      <span
                        v-else
                        :title="`${row.tx.confirmations} confirmation${row.tx.confirmations === 1 ? '' : 's'}`"
                        >{{ date(row.tx.time) }}</span
                      >
                      <SparrowIcon
                        v-if="!row.tx.pending && row.tx.confirmations < 6"
                        name="circle"
                        class="text-[8px] text-[#f0b400]"
                        :title="`${row.tx.confirmations} of 6 confirmations`"
                      />
                    </span>
                  </td>
                  <td @dblclick.stop="edit(row.tx)">
                    <input
                      v-if="editing === row.tx.txid"
                      ref="labelInput"
                      v-model="draftLabel"
                      class="sp-input h-[22px] min-h-0 w-full py-0"
                      aria-label="Label"
                      maxlength="80"
                      @keydown.enter.prevent="saveLabel(row.tx.txid)"
                      @keydown.esc.prevent.stop="editing = null"
                      @blur="saveLabel(row.tx.txid)"
                      @click.stop
                    />
                    <span v-else class="block truncate" :title="row.tx.memo">{{
                      row.tx.memo
                    }}</span>
                  </td>
                  <td
                    class="sp-mono text-right"
                    :class="row.tx.amount < 0 && 'sp-negative'"
                  >
                    {{ amount(row.tx.amount, unit) }}
                  </td>
                  <td class="sp-mono text-right">
                    {{ amount(row.balance, unit) }}
                  </td>
                </tr>
                <template v-if="expanded.has(row.tx.txid)">
                  <tr
                    v-for="part in partsOf(row.tx)"
                    :key="part.key"
                    aria-level="2"
                    class="text-[#555]"
                  >
                    <td class="pl-[34px]">{{ part.kind }}</td>
                    <td
                      class="sp-mono truncate text-[12px]"
                      :title="part.address"
                    >
                      {{ part.address }}
                    </td>
                    <td
                      class="sp-mono text-right"
                      :class="part.value < 0 && 'sp-negative'"
                    >
                      {{ amount(part.value, unit) }}
                    </td>
                    <td />
                  </tr>
                </template>
              </template>
              <tr v-if="rows.length === 0">
                <td colspan="4" class="h-24 text-center text-[#767676]">
                  {{
                    wallet.loaded.value
                      ? "No transactions"
                      : "Loading transactions..."
                  }}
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
            :disabled="!chosen"
            @select="chosen && view(chosen)"
          >
            View Transaction
          </ContextMenuItem>
          <template v-if="canReplace">
            <ContextMenuItem
              class="sp-menu-item"
              @select="chosen && replace(chosen, 'bump')"
            >
              Increase Fee (RBF)
            </ContextMenuItem>
            <ContextMenuItem
              class="sp-menu-item"
              @select="chosen && replace(chosen, 'cancel')"
            >
              Cancel Transaction (RBF)
            </ContextMenuItem>
          </template>
          <ContextMenuSeparator class="sp-menu-separator" />
          <ContextMenuItem
            class="sp-menu-item"
            :disabled="!chosen"
            @select="chosen && edit(chosen)"
          >
            Edit Label...
          </ContextMenuItem>
          <ContextMenuItem
            class="sp-menu-item"
            :disabled="!chosen"
            @select="chosen && copy(chosen.txid)"
          >
            Copy Transaction ID
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenuPortal>
    </ContextMenuRoot>
  </div>
</template>

<script setup lang="ts">
import type { SparrowRuntime } from "~/composables/useSparrowWallets";
import type { WalletTx } from "~/composables/useWalletView";
import { formatAmount, withLabel } from "~/utils/sparrow";
import { outpointOf } from "~/utils/wallet";

const props = defineProps<{ wallet: SparrowRuntime }>();
const store = usePlaygroundStore();
const sparrow = useSparrow();
const { openTransaction } = useSparrowActions();
const { amount, date, fiat, unitFor, withUnit } = useSparrowFormat();

const balance = computed(() => props.wallet.balance.value);
const mempool = computed(() =>
  props.wallet.txs.value
    .filter((tx) => tx.pending)
    .reduce((sum, tx) => sum + tx.amount, 0)
);
const unit = computed(() => unitFor(balance.value));

/** Each transaction with the balance after it, newest first. */
const rows = computed(() => {
  const list = props.wallet.txs.value;
  let running = list.reduce((sum, tx) => sum + tx.amount, 0);
  return list.map((tx) => {
    const row = { balance: running, tx };
    running -= tx.amount;
    return row;
  });
});

const chartPoints = computed(() =>
  rows.value.toReversed().map((row) => ({
    balance: row.balance,
    time: row.tx.time,
    txid: row.tx.txid,
  }))
);

const selected = ref<string | null>(null);
const expanded = ref(new Set<string>());
const chosen = computed(
  () => props.wallet.txs.value.find((tx) => tx.txid === selected.value) ?? null
);
/** Only the wallet's own unconfirmed sends can be replaced. */
const canReplace = computed(
  () => Boolean(chosen.value?.replaceable) && chosen.value?.direction !== "in"
);
const focusTarget = computed(
  () => chosen.value?.txid ?? rows.value[0]?.tx.txid ?? null
);

function toggle(txid: string) {
  const next = new Set(expanded.value);
  if (next.has(txid)) {
    next.delete(txid);
  } else {
    next.add(txid);
  }
  expanded.value = next;
}

/** The wallet's own inputs and outputs in a transaction. */
function partsOf(tx: WalletTx) {
  const own = (address: string) => props.wallet.ownPath(address) !== undefined;
  return [
    ...tx.raw.inputs
      .filter((input) => own(input.address))
      .map((input) => ({
        address: input.address,
        key: `in:${input.txid}:${input.vout}`,
        kind: "Input",
        value: -input.value,
      })),
    ...tx.raw.outputs.flatMap((output, vout) =>
      own(output.address)
        ? [
            {
              address: output.address,
              key: `out:${vout}`,
              kind: "Output",
              value: output.value,
            },
          ]
        : []
    ),
  ];
}

function view(tx: WalletTx) {
  openTransaction({
    name: `${tx.txid.slice(0, 8)}...`,
    txid: tx.txid,
    walletId: props.wallet.id,
  });
}

const editing = ref<string | null>(null);
const draftLabel = ref("");
const labelInput = useTemplateRef<HTMLInputElement[]>("labelInput");

async function edit(tx: WalletTx) {
  selected.value = tx.txid;
  editing.value = tx.txid;
  draftLabel.value = tx.memo;
  await nextTick();
  labelInput.value?.[0]?.select();
}

function saveLabel(txid: string) {
  if (editing.value !== txid) {
    return;
  }
  editing.value = null;
  const stored = props.wallet.stored.value;
  if (!stored) {
    return;
  }
  stored.labels = withLabel(stored.labels, txid, draftLabel.value);
}

function focusRow(txid: string) {
  selected.value = txid;
  nextTick(() =>
    document.querySelector<HTMLElement>(`tr[data-txid="${txid}"]`)?.focus()
  );
}

function onKey(event: KeyboardEvent, tx: WalletTx) {
  // Keys typed in the label field are the field's.
  if (event.target !== event.currentTarget) {
    return;
  }
  const index = rows.value.findIndex((row) => row.tx.txid === tx.txid);
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = rows.value[index + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) {
      focusRow(next.tx.txid);
    }
  } else if (event.key === "ArrowRight" && !expanded.value.has(tx.txid)) {
    toggle(tx.txid);
  } else if (event.key === "ArrowLeft" && expanded.value.has(tx.txid)) {
    toggle(tx.txid);
  } else if (event.key === "Enter") {
    view(tx);
  } else if (event.key === "F2") {
    event.preventDefault();
    edit(tx);
  }
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // The clipboard can be refused; the id stays in the transaction tab.
  }
}

/** Increase Fee and Cancel open Send with the transaction to replace. */
function replace(tx: WalletTx, mode: "bump" | "cancel") {
  const { ownPath, receiveAddress } = props.wallet;
  const sendUnit = unitFor(balance.value);
  const form = sparrow.sendForm(props.wallet.id, sendUnit);
  const payments =
    mode === "cancel"
      ? [
          {
            ...newPayment(sendUnit),
            address: receiveAddress.value,
            label: tx.memo ? `Cancel: ${tx.memo}` : "Cancelled transaction",
            max: true,
          },
        ]
      : tx.raw.outputs
          .filter((output) => ownPath(output.address)?.chain !== 1)
          .map((output) => ({
            ...newPayment(sendUnit),
            address: output.address,
            amount: formatAmount(
              output.value,
              sendUnit,
              store.value.sparrow.unitFormat
            ),
            label: tx.memo || "Increased fee",
          }));
  if (payments.length === 0) {
    return;
  }
  // The fee selection stays as it was; the plan pays at least what
  // replacing needs.
  Object.assign(form, {
    fee: null,
    payments,
    rate: Math.ceil(tx.feeRate) + 1,
    replacing: { fee: tx.fee, feeRate: tx.feeRate, txid: tx.txid },
    required: tx.raw.inputs.map((input) => outpointOf(input)),
  });
  sparrow.showFunction(props.wallet.id, "send");
}

function exportCsv() {
  // Quoted, and a leading = + - @ defused so spreadsheets don't run it.
  const quote = (value: string) =>
    `"${value.replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
  const lines = [
    "Date (UTC),Label,Value,Balance,Fee,Txid",
    ...rows.value.map((row) =>
      [
        row.tx.pending ? "Unconfirmed" : new Date(row.tx.time).toISOString(),
        quote(row.tx.memo),
        row.tx.amount,
        row.balance,
        row.tx.direction === "in" ? "" : row.tx.fee,
        row.tx.txid,
      ].join(",")
    ),
  ];
  const blob = new Blob([`${lines.join("\n")}\n`], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${props.wallet.stored.value?.name ?? "wallet"}-transactions.csv`;
  link.click();
  // Some browsers cancel a download whose URL goes away at once.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
</script>
