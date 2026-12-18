<template>
  <div class="flex min-h-full flex-col gap-3 px-[25px] pt-[20px] pb-[20px]">
    <section
      v-for="section in sections"
      :key="section.chain"
      class="flex min-h-[200px] flex-1 flex-col"
    >
      <h2 class="sp-legend pb-2">{{ section.title }}</h2>
      <div class="sp-table-box flex-1">
        <table class="sp-table" role="grid" :aria-label="section.title">
          <colgroup>
            <col class="w-[52%]" />
            <col />
            <col class="w-[140px]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Address</th>
              <th scope="col">Label</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            <!-- One tab stop per table; arrows move, Enter or F2 edits the label. -->
            <tr
              v-for="(row, position) in section.rows"
              :key="row.address"
              :aria-selected="selected === row.address"
              :tabindex="focusTarget(section.rows) === position ? 0 : -1"
              :data-address="row.address"
              :class="row.used && row.balance === 0 && 'text-[#9a9a9a]'"
              @click="selected = row.address"
              @keydown="onKey($event, section.rows, position)"
            >
              <td class="sp-mono" :title="`${row.address}\n${row.path}`">
                <span class="flex items-center">
                  <span class="truncate">{{ row.address }}</span>
                  <SparrowCopyButton
                    v-if="selected === row.address"
                    :text="row.address"
                    label="Copy address"
                    class="size-5!"
                  />
                </span>
              </td>
              <td @dblclick="edit(row.address)">
                <input
                  v-if="editing === row.address"
                  ref="labelInput"
                  v-model="draftLabel"
                  class="sp-input h-[22px] min-h-0 w-full py-0"
                  aria-label="Label"
                  maxlength="80"
                  @keydown.enter.prevent="save(row.address, true)"
                  @keydown.esc.prevent.stop="cancel(row.address)"
                  @blur="save(row.address)"
                  @click.stop
                />
                <span v-else class="block min-h-4 truncate">{{
                  row.label
                }}</span>
              </td>
              <td class="sp-mono text-right">
                {{ row.balance > 0 ? amount(row.balance, unit) : "" }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { SparrowRuntime } from "~/composables/useSparrowWallets";
import { DERIVATION, withLabel } from "~/utils/sparrow";

const props = defineProps<{ wallet: SparrowRuntime }>();
const { amount, unitFor } = useSparrowFormat();

const unit = computed(() => unitFor(props.wallet.balance.value));

const balances = computed(() => {
  const map = new Map<string, number>();
  for (const coin of props.wallet.coins.value) {
    map.set(coin.address, (map.get(coin.address) ?? 0) + coin.value);
  }
  return map;
});

function rowsFor(chain: 0 | 1) {
  const labels = props.wallet.stored.value?.labels ?? {};
  return props.wallet.derived.value
    .filter((entry) => entry.chain === chain)
    .map((entry) => ({
      address: entry.address,
      balance: balances.value.get(entry.address) ?? 0,
      label: labels[entry.address] ?? "",
      path: `${DERIVATION}/${chain}/${entry.index}`,
      used: props.wallet.usedAddresses.value.has(entry.address),
    }));
}

const sections = computed(() => [
  { chain: 0, rows: rowsFor(0), title: "Receive Addresses" },
  { chain: 1, rows: rowsFor(1), title: "Change Addresses" },
]);

const selected = ref<string | null>(null);
const editing = ref<string | null>(null);
const draftLabel = ref("");
const labelInput = useTemplateRef<HTMLInputElement[]>("labelInput");

async function edit(address: string) {
  selected.value = address;
  editing.value = address;
  draftLabel.value = props.wallet.stored.value?.labels[address] ?? "";
  await nextTick();
  labelInput.value?.[0]?.select();
}

function focusRow(address: string) {
  selected.value = address;
  nextTick(() =>
    document
      .querySelector<HTMLElement>(`tr[data-address="${address}"]`)
      ?.focus()
  );
}

function save(address: string, refocus = false) {
  if (editing.value !== address) {
    return;
  }
  editing.value = null;
  const stored = props.wallet.stored.value;
  if (stored) {
    stored.labels = withLabel(stored.labels, address, draftLabel.value);
  }
  if (refocus) {
    focusRow(address);
  }
}

function cancel(address: string) {
  editing.value = null;
  focusRow(address);
}

type Row = ReturnType<typeof rowsFor>[number];

/** The row Tab lands on: the selected one, else the first. */
function focusTarget(rows: Row[]) {
  const index = rows.findIndex((row) => row.address === selected.value);
  return index === -1 ? 0 : index;
}

function onKey(event: KeyboardEvent, rows: Row[], position: number) {
  // Keys typed in the label field, or on the copy button, are theirs.
  if (event.target !== event.currentTarget) {
    return;
  }
  const row = rows[position];
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = rows[position + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) {
      focusRow(next.address);
    }
  } else if (row && (event.key === "Enter" || event.key === "F2")) {
    event.preventDefault();
    edit(row.address);
  }
}
</script>
