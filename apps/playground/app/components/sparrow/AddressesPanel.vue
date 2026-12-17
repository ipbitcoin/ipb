<template>
  <div class="flex min-h-full flex-col gap-3 px-[25px] pt-[20px] pb-[20px]">
    <section
      v-for="section in sections"
      :key="section.chain"
      class="flex min-h-[200px] flex-1 flex-col"
    >
      <h2 class="sp-legend pb-2">{{ section.title }}</h2>
      <div class="sp-table-box flex-1">
        <table class="sp-table" :aria-label="section.title">
          <colgroup>
            <col class="w-[42%]" />
            <col class="w-[150px]" />
            <col />
            <col class="w-[140px]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Address</th>
              <th scope="col">Path</th>
              <th scope="col">Label</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in section.rows"
              :key="row.address"
              :aria-selected="selected === row.address"
              :class="row.used && row.balance === 0 && 'text-[#9a9a9a]'"
              @click="selected = row.address"
            >
              <td class="sp-mono" :title="row.address">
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
              <td class="sp-mono text-[12px]">{{ row.path }}</td>
              <td @dblclick="edit(row.address)">
                <input
                  v-if="editing === row.address"
                  ref="labelInput"
                  v-model="draftLabel"
                  class="sp-input h-[22px] min-h-0 w-full py-0"
                  aria-label="Label"
                  maxlength="80"
                  @keydown.enter.prevent="save(row.address)"
                  @keydown.esc.prevent.stop="editing = null"
                  @blur="save(row.address)"
                />
                <span
                  v-else
                  class="block min-h-4 truncate"
                  tabindex="0"
                  :aria-label="`Label for ${row.address}: ${row.label || 'none'}. Press Enter to edit.`"
                  @keydown.enter.prevent="edit(row.address)"
                  @keydown.f2.prevent="edit(row.address)"
                  >{{ row.label }}</span
                >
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

function save(address: string) {
  if (editing.value !== address) {
    return;
  }
  editing.value = null;
  const stored = props.wallet.stored.value;
  if (!stored) {
    return;
  }
  stored.labels = withLabel(stored.labels, address, draftLabel.value);
}
</script>
