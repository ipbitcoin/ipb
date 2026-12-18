<template>
  <div v-if="tab" class="flex min-h-0 min-w-0 flex-1">
    <!-- The transaction's parts, as Sparrow's tree down the left. -->
    <nav
      class="w-[210px] shrink-0 overflow-y-auto border-r border-(--sp-border) bg-white py-1"
      aria-label="Transaction parts"
    >
      <ul role="tree" class="select-none" @keydown="onTreeKey">
        <li v-for="node in nodes" :key="node.id" role="none">
          <button
            type="button"
            role="treeitem"
            :aria-selected="part === node.id"
            :aria-level="node.level"
            :aria-expanded="node.group ? 'true' : undefined"
            :tabindex="part === node.id ? 0 : -1"
            :data-node="node.id"
            class="flex h-[24px] w-full items-center gap-1.5 pr-2 text-left outline-none"
            :class="
              part === node.id
                ? 'bg-(--sp-accent) text-white'
                : 'hover:bg-[#eef6fb] focus-visible:bg-[#eef6fb]'
            "
            :style="{ paddingLeft: `${8 + (node.level - 1) * 16}px` }"
            @click="part = node.id"
          >
            <SparrowIcon :name="node.icon" class="shrink-0 text-[11px]" />
            <span class="truncate">{{ node.label }}</span>
          </button>
        </li>
      </ul>
    </nav>

    <div class="flex min-w-0 flex-1 flex-col">
      <div class="min-h-0 flex-1 overflow-y-auto px-[25px] pt-[20px] pb-4">
        <p
          v-if="!view"
          class="grid h-full place-items-center text-[15px] text-[#767676]"
          role="status"
        >
          {{ missing ? "Transaction not found" : "Loading transaction..." }}
        </p>

        <!-- Headers: the whole transaction. -->
        <template v-else-if="part === 'tx'">
          <h2 class="sp-legend pb-1">Transaction</h2>
          <div class="[--sp-label-width:120px]">
            <div class="sp-field">
              <span class="sp-label">Txid:</span>
              <span
                class="sp-mono min-w-0 truncate select-all"
                :title="view.txid"
                >{{ view.txid }}</span
              >
              <SparrowCopyButton
                :text="view.txid"
                label="Copy transaction ID"
              />
              <button
                v-if="onChain"
                type="button"
                class="ml-0.5 inline-grid size-6 place-items-center rounded-[3px] text-[#6b6b6b] hover:bg-black/6"
                aria-label="Open in block explorer"
                title="Open in block explorer"
                @click="openExplorer(`/tx/${view.txid}`)"
              >
                <SparrowIcon name="external" class="text-[11px]" />
              </button>
            </div>
            <div class="grid grid-cols-2 gap-x-6">
              <div class="sp-field">
                <span class="sp-label">Version:</span>
                <span>{{ view.version }}</span>
              </div>
              <div class="sp-field">
                <span class="sp-label">Locktime:</span>
                <span>{{
                  view.locktime === 0 ? "None" : `Block ${view.locktime}`
                }}</span>
              </div>
              <div class="sp-field">
                <span class="sp-label">Size:</span>
                <span>{{ view.size }} B</span>
              </div>
              <div class="sp-field">
                <span class="sp-label">Virtual Size:</span>
                <span
                  >{{ view.vsize }} vB{{
                    view.estimated ? " (estimated)" : ""
                  }}</span
                >
              </div>
              <div class="sp-field">
                <span class="sp-label">Fee:</span>
                <span class="sp-mono">{{ withUnit(view.fee, unit) }}</span>
              </div>
              <div class="sp-field">
                <span class="sp-label">Fee Rate:</span>
                <span>{{ (view.fee / view.vsize).toFixed(2) }} sats/vB</span>
              </div>
            </div>
          </div>

          <template v-if="onChain">
            <h2 class="sp-legend pt-3 pb-1">Blockchain</h2>
            <div class="grid grid-cols-2 gap-x-6 [--sp-label-width:120px]">
              <div class="sp-field">
                <span class="sp-label">Status:</span>
                <span class="flex items-center gap-1.5">
                  <SparrowIcon
                    :name="onChain.confirmations > 0 ? 'check' : 'circle'"
                    class="text-[11px]"
                    :class="
                      onChain.confirmations > 0
                        ? 'text-(--sp-green)'
                        : 'text-[#f0b400]'
                    "
                  />
                  {{ chainStatus }}
                </span>
              </div>
              <div class="sp-field">
                <span class="sp-label">Block Height:</span>
                <span>{{ onChain.height ?? "Unconfirmed" }}</span>
              </div>
              <div class="sp-field">
                <span class="sp-label">Timestamp:</span>
                <span>{{ date(onChain.time) }}</span>
              </div>
            </div>
          </template>

          <div class="sp-separator my-3" />
          <SparrowTransactionDiagram
            :inputs="diagram.inputs"
            :outputs="diagram.outputs"
            :unit="unit"
          />

          <!-- Signing: a PSBT on its way to the network. -->
          <template v-if="tab.psbt">
            <div class="sp-separator my-3" />
            <h2 class="sp-legend pb-1">Signatures</h2>
            <div class="[--sp-label-width:120px]">
              <div class="sp-field">
                <label for="sp-signing-wallet" class="sp-label">
                  Signing Wallet:
                </label>
                <select
                  id="sp-signing-wallet"
                  v-model="signingId"
                  class="sp-select min-w-[200px]"
                  :disabled="signers.length === 0"
                >
                  <option v-if="signers.length === 0" :value="null">
                    No open wallet can sign
                  </option>
                  <option
                    v-for="wallet in signers"
                    :key="wallet.id"
                    :value="wallet.id"
                  >
                    {{ wallet.name }}
                  </option>
                </select>
              </div>
              <div class="sp-field">
                <span class="sp-label">Signatures:</span>
                <div
                  class="relative h-[22px] w-[260px] overflow-hidden rounded-[3px] border border-[#b5b5b5] bg-linear-to-b from-[#e9e9e9] to-white"
                  role="progressbar"
                  aria-label="Signatures"
                  :aria-valuenow="signedCount"
                  aria-valuemin="0"
                  :aria-valuemax="view.inputs.length"
                >
                  <div
                    class="absolute inset-y-0 left-0 transition-[width] duration-200"
                    :class="
                      psbtView?.signed ? 'bg-(--sp-green)' : 'bg-(--sp-accent)'
                    "
                    :style="{
                      width: `${(signedCount / Math.max(view.inputs.length, 1)) * 100}%`,
                    }"
                  />
                  <span
                    class="relative grid h-full place-items-center text-[12px]"
                    :class="psbtView?.signed && 'text-white'"
                  >
                    {{
                      psbtView?.signed
                        ? "Complete"
                        : `${signedCount}/${view.inputs.length}`
                    }}
                  </span>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2.5 pt-4">
              <template v-if="!tab.finalized">
                <button
                  type="button"
                  class="sp-btn sp-btn-default min-h-[40px] w-full text-[14px]"
                  @click="tab.finalized = true"
                >
                  Finalize Transaction for Signing
                </button>
              </template>
              <template v-else-if="!psbtView?.signed">
                <button
                  type="button"
                  class="sp-btn"
                  :disabled="!tab.psbt"
                  @click="showQr"
                >
                  <SparrowIcon name="qrcode" class="text-[11px]" />
                  Show QR
                </button>
                <button type="button" class="sp-btn" @click="scanPsbt">
                  <SparrowIcon name="camera" class="text-[11px]" />
                  Scan QR
                </button>
                <button type="button" class="sp-btn" @click="savePsbt">
                  <SparrowIcon name="sd-card" class="text-[11px]" />
                  Save Transaction
                </button>
                <button type="button" class="sp-btn" @click="loadPsbt">
                  <SparrowIcon name="export" class="text-[11px]" />
                  Load Transaction
                </button>
                <!-- An airgapped Jade signs by QR only: Sign stays off. -->
                <button
                  type="button"
                  class="sp-btn sp-btn-default"
                  :disabled="!signingId || signing || airgapped"
                  @click="sign"
                >
                  <SparrowIcon
                    :name="usb ? 'usb' : 'sign'"
                    class="text-[11px]"
                  />
                  Sign
                </button>
              </template>
              <template v-else>
                <button type="button" class="sp-btn" @click="saveFinal">
                  <SparrowIcon name="sd-card" class="text-[11px]" />
                  Save Final Transaction
                </button>
                <button
                  type="button"
                  class="sp-btn sp-btn-default"
                  :disabled="broadcasting"
                  @click="broadcast"
                >
                  <SparrowIcon name="broadcast" class="text-[11px]" />
                  {{
                    broadcasting ? "Broadcasting..." : "Broadcast Transaction"
                  }}
                </button>
              </template>
            </div>
          </template>
        </template>

        <!-- All the inputs, or all the outputs. -->
        <template v-else-if="part === 'inputs'">
          <h2 class="sp-legend pb-1">Inputs</h2>
          <div class="[--sp-label-width:120px]">
            <div class="sp-field">
              <span class="sp-label">Inputs:</span>
              <span>{{ view.inputs.length }}</span>
            </div>
            <div class="sp-field">
              <span class="sp-label">Total:</span>
              <span class="sp-mono">{{ withUnit(totalIn, unit) }}</span>
            </div>
            <div v-if="tab.psbt" class="sp-field">
              <span class="sp-label">Signatures:</span>
              <span>{{ signedCount }} / {{ view.inputs.length }}</span>
            </div>
          </div>
        </template>
        <template v-else-if="part === 'outputs'">
          <h2 class="sp-legend pb-1">Outputs</h2>
          <div class="[--sp-label-width:120px]">
            <div class="sp-field">
              <span class="sp-label">Outputs:</span>
              <span>{{ view.outputs.length }}</span>
            </div>
            <div class="sp-field">
              <span class="sp-label">Total:</span>
              <span class="sp-mono">{{ withUnit(totalOut, unit) }}</span>
            </div>
            <div v-if="totalIn >= totalOut" class="sp-field">
              <span class="sp-label">Fee:</span>
              <span class="sp-mono">{{
                withUnit(totalIn - totalOut, unit)
              }}</span>
            </div>
          </div>
        </template>

        <!-- One input. -->
        <template v-else-if="input">
          <h2 class="sp-legend pb-1">Input #{{ input.index }}</h2>
          <div class="[--sp-label-width:120px]">
            <div class="sp-field">
              <span class="sp-label">Outpoint:</span>
              <span
                class="sp-mono min-w-0 truncate"
                :title="`${input.txid}:${input.vout}`"
                >{{ input.txid }}:{{ input.vout }}</span
              >
            </div>
            <div class="sp-field">
              <span class="sp-label">Spends:</span>
              <span class="sp-mono min-w-0 truncate">{{ input.address }}</span>
            </div>
            <div class="sp-field">
              <span class="sp-label">Value:</span>
              <span class="sp-mono">{{ withUnit(input.value, unit) }}</span>
            </div>
            <div class="sp-field">
              <span class="sp-label">Script Type:</span>
              <span>P2WPKH</span>
            </div>
            <div v-if="input.sequence !== null" class="sp-field">
              <span class="sp-label">Sequence:</span>
              <span class="sp-mono">0x{{ input.sequence.toString(16) }}</span>
              <span class="pl-2 text-[#6b6b6b]">{{
                input.sequence < 0xff_ff_ff_fe ? "RBF enabled" : "Final"
              }}</span>
            </div>
            <div v-if="input.signed !== null" class="sp-field">
              <span class="sp-label">Signature:</span>
              <span>{{ input.signed ? "Signed" : "Not signed" }}</span>
            </div>
            <div v-if="input.path" class="sp-field">
              <span class="sp-label">Derivation:</span>
              <span class="sp-mono"
                >{{ DERIVATION }}/{{ input.path.chain }}/{{
                  input.path.index
                }}</span
              >
            </div>
          </div>
        </template>

        <!-- One output. -->
        <template v-else-if="output">
          <h2 class="sp-legend pb-1">Output #{{ output.index }}</h2>
          <div class="[--sp-label-width:120px]">
            <div class="sp-field">
              <span class="sp-label">To:</span>
              <span class="sp-mono min-w-0 truncate">{{ output.address }}</span>
              <SparrowCopyButton :text="output.address" label="Copy address" />
            </div>
            <div class="sp-field">
              <span class="sp-label">Value:</span>
              <span class="sp-mono">{{ withUnit(output.value, unit) }}</span>
            </div>
            <div class="sp-field">
              <span class="sp-label">ScriptPubKey:</span>
              <span class="sp-mono min-w-0 truncate">
                <template
                  v-for="(piece, index) in scriptOf(output.address)"
                  :key="index"
                >
                  <span :class="index === 0 ? 'sp-c6' : 'sp-c4'">{{
                    piece
                  }}</span
                  >{{ " " }}
                </template>
              </span>
            </div>
            <div v-if="output.label" class="sp-field">
              <span class="sp-label">Label:</span>
              <span>{{ output.label }}</span>
            </div>
            <div v-if="output.path" class="sp-field">
              <span class="sp-label">Wallet:</span>
              <span
                >{{ output.path.chain === 1 ? "Change" : "Receive" }} ({{
                  DERIVATION
                }}/{{ output.path.chain }}/{{ output.path.index }})</span
              >
            </div>
            <div v-if="output.spentBy !== undefined" class="sp-field">
              <span class="sp-label">Spent By:</span>
              <span v-if="output.spentBy" class="sp-mono min-w-0 truncate">{{
                output.spentBy
              }}</span>
              <span v-else>Unspent</span>
            </div>
          </div>
        </template>
      </div>

      <!-- The raw bytes, coloured by field as Sparrow does. -->
      <div
        v-if="segments.length > 0"
        class="h-[150px] shrink-0 overflow-y-auto border-t border-(--sp-border) bg-white px-3 py-2"
      >
        <p class="sp-mono leading-[1.5] break-all" aria-label="Transaction hex">
          <span
            v-for="(segment, index) in segments"
            :key="index"
            :class="HEX_CLASSES[segment.kind]"
            >{{ segment.text }}</span
          >
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import { base64, hex } from "@scure/base";
import { Transaction } from "@scure/btc-signer";
import english from "~~/i18n/locales/en.json";

import {
  finalizePsbt,
  mergePsbt,
  psbtFingerprints,
  readPsbt,
  signPsbt,
} from "~/utils/psbt";
import { readScanned } from "~/utils/scan";
import {
  DERIVATION,
  hexSegments,
  scriptOf,
  signingAccount,
} from "~/utils/sparrow";
import type { HexSegment } from "~/utils/sparrow";
import type { SparrowGlyph } from "~/utils/sparrowGlyphs";
import { psbtUr } from "~/utils/ur";

const props = defineProps<{ tabId: string }>();
const store = usePlaygroundStore();
const sparrow = useSparrow();
const { unlock } = useSparrowActions();
const runtimes = useSparrowWallets();
const { openExplorer } = useShell();
const { date, unitFor, withUnit } = useSparrowFormat();

const HEX_CLASSES: Record<HexSegment["kind"], string> = {
  count: "sp-c0",
  flag: "sp-c5",
  input: "sp-c4",
  locktime: "sp-c7",
  marker: "sp-c8",
  "output-script": "sp-c3",
  "output-value": "sp-c3",
  signature: "sp-c3",
  version: "sp-c7",
  witness: "sp-c6",
};

const tab = computed(() =>
  sparrow.txTabs.value.find((entry) => entry.id === props.tabId)
);

/** Sparrow speaks English whatever the site's language: the node's
 * refusals come from the English messages, always loaded with it. */
const ERRORS: Record<string, string> = english.errors;

// Signing wallets: open ones whose keys the PSBT's inputs name.
const signers = computed(() => {
  const psbt = tab.value?.psbt;
  if (!psbt) {
    return [];
  }
  const fingerprints = psbtFingerprints(psbt);
  return store.value.sparrow.wallets.filter(
    (wallet) =>
      store.value.sparrow.open.includes(wallet.id) &&
      fingerprints.has(wallet.keystore.fingerprint)
  );
});

const signingId = ref<string | null>(null);
watch(
  signers,
  (list) => {
    if (!list.some((wallet) => wallet.id === signingId.value)) {
      signingId.value =
        list.find((wallet) => wallet.id === tab.value?.walletId)?.id ??
        list[0]?.id ??
        null;
    }
  },
  { immediate: true }
);
const signingWallet = computed(() =>
  store.value.sparrow.wallets.find((wallet) => wallet.id === signingId.value)
);
/** A Jade over USB signs with Sign; an airgapped one only by QR. */
const usb = computed(
  () => signingWallet.value?.keystore.device?.connection === "usb"
);
const airgapped = computed(
  () => signingWallet.value?.keystore.device?.connection === "airgapped"
);

const psbtView = computed(() => {
  const psbt = tab.value?.psbt;
  if (!psbt) {
    return null;
  }
  try {
    return readPsbt(
      psbt,
      signingWallet.value?.keystore.fingerprint ?? "00000000"
    );
  } catch {
    return null;
  }
});

const final = computed(() => {
  if (!psbtView.value?.signed || !tab.value?.psbt) {
    return null;
  }
  try {
    return finalizePsbt(tab.value.psbt);
  } catch {
    return null;
  }
});

// A transaction on the network, live.
const chain = useLiveQuery(api.explorer.tx, () =>
  tab.value?.txid && !tab.value.psbt ? { txid: tab.value.txid } : null
);
const onChain = computed(() =>
  tab.value?.psbt ? null : (chain.data.value ?? null)
);
const missing = computed(() => !tab.value?.psbt && chain.data.value === null);

const chainStatus = computed(() => {
  const data = onChain.value;
  if (!data) {
    return "";
  }
  if (data.status === "replaced") {
    return "Replaced";
  }
  if (data.status === "expired") {
    return "Dropped from mempool";
  }
  return data.confirmations > 0
    ? `${data.confirmations} Confirmation${data.confirmations === 1 ? "" : "s"}`
    : "Unconfirmed";
});

/** The wallet's paths for addresses, when a wallet is in reach. */
const walletRuntime = computed(() =>
  runtimes.wallet(signingId.value ?? tab.value?.walletId ?? "")
);

interface ViewInput {
  index: number;
  txid: string;
  vout: number;
  address: string;
  value: number;
  sequence: number | null;
  signed: boolean | null;
  path: { chain: 0 | 1; index: number } | null;
}

interface ViewOutput {
  index: number;
  address: string;
  value: number;
  label: string;
  path: { chain: 0 | 1; index: number } | null;
  spentBy?: string | null;
}

const view = computed(() => {
  const labels = {
    ...walletRuntime.value?.stored.value?.labels,
    ...tab.value?.labels,
  };
  const pathOf = (address: string) =>
    walletRuntime.value?.ownPath(address) ?? null;
  const psbt = psbtView.value;
  if (psbt) {
    const bytes = final.value ? hex.decode(final.value.hex) : psbt.bytes;
    return {
      bytes,
      estimated: !final.value,
      fee: psbt.fee,
      inputs: psbt.inputs.map(
        (entry, index): ViewInput => ({
          ...entry,
          index,
          path: entry.path ?? pathOf(entry.address),
        })
      ),
      locktime: psbt.locktime,
      outputs: psbt.outputs.map(
        (entry, index): ViewOutput => ({
          ...entry,
          index,
          label: labels[entry.address] ?? "",
          path: entry.path ?? pathOf(entry.address),
        })
      ),
      size: bytes.length,
      txid: psbt.txid,
      version: psbt.version,
      // Unsigned, a P2WPKH input's witness adds about 27 vB.
      vsize:
        final.value?.vsize ??
        Math.ceil(psbt.bytes.length + psbt.inputs.length * 27.25),
    };
  }
  const data = onChain.value;
  if (!data) {
    return null;
  }
  const bytes = hex.decode(data.hex);
  let version = 2;
  let locktime = 0;
  try {
    const tx = Transaction.fromRaw(bytes, { allowUnknownOutputs: true });
    version = tx.version;
    locktime = tx.lockTime;
  } catch {
    // Shown with defaults; the hex below still has every byte.
  }
  return {
    bytes,
    estimated: false,
    fee: data.fee,
    inputs: data.inputs.map(
      (entry, index): ViewInput => ({
        ...entry,
        index,
        path: pathOf(entry.address),
        sequence: null,
        signed: null,
      })
    ),
    locktime,
    outputs: data.outputs.map(
      (entry, index): ViewOutput => ({
        ...entry,
        index,
        label: labels[entry.address] ?? "",
        path: pathOf(entry.address),
        spentBy: data.outspends[index] ?? null,
      })
    ),
    size: bytes.length,
    txid: data.txid,
    version,
    vsize: data.vsize,
  };
});

const unit = computed(() =>
  unitFor(walletRuntime.value?.balance.value ?? view.value?.fee ?? 0)
);

const signedCount = computed(
  () => view.value?.inputs.filter((entry) => entry.signed).length ?? 0
);

const totalIn = computed(
  () => view.value?.inputs.reduce((sum, entry) => sum + entry.value, 0) ?? 0
);
const totalOut = computed(
  () => view.value?.outputs.reduce((sum, entry) => sum + entry.value, 0) ?? 0
);

// The tree, as Sparrow's: the transaction, then Inputs and Outputs, each
// with its parts.
const part = ref("tx");
const nodes = computed(() => {
  const current = view.value;
  const list: {
    id: string;
    label: string;
    level: number;
    icon: SparrowGlyph;
    group?: boolean;
  }[] = [
    {
      icon: "bitcoin",
      id: "tx",
      label: current ? `Tx [${current.txid.slice(0, 6)}]` : "Transaction",
      level: 1,
    },
  ];
  if (!current) {
    return list;
  }
  list.push({
    group: true,
    icon: "arrow-down",
    id: "inputs",
    label: "Inputs",
    level: 2,
  });
  for (const entry of current.inputs) {
    list.push({
      icon: "arrow-down",
      id: `in:${entry.index}`,
      label: `${entry.txid.slice(0, 8)}..:${entry.vout}`,
      level: 3,
    });
  }
  list.push({
    group: true,
    icon: "send",
    id: "outputs",
    label: "Outputs",
    level: 2,
  });
  for (const entry of current.outputs) {
    list.push({
      icon: "send",
      id: `out:${entry.index}`,
      label: entry.label || `Output #${entry.index}`,
      level: 3,
    });
  }
  return list;
});
watch(nodes, (list) => {
  if (!list.some((node) => node.id === part.value)) {
    part.value = "tx";
  }
});

const input = computed(() =>
  part.value.startsWith("in:")
    ? view.value?.inputs[Number(part.value.slice(3))]
    : undefined
);
const output = computed(() =>
  part.value.startsWith("out:")
    ? view.value?.outputs[Number(part.value.slice(4))]
    : undefined
);

function onTreeKey(event: KeyboardEvent) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
    return;
  }
  event.preventDefault();
  const index = nodes.value.findIndex((node) => node.id === part.value);
  const next = nodes.value[index + (event.key === "ArrowDown" ? 1 : -1)];
  if (next) {
    part.value = next.id;
    nextTick(() =>
      document.querySelector<HTMLElement>(`[data-node="${next.id}"]`)?.focus()
    );
  }
}

const segments = computed(() =>
  view.value ? hexSegments(view.value.bytes) : []
);

const diagram = computed(() => {
  const current = view.value;
  if (!current) {
    return { inputs: [], outputs: [] };
  }
  return {
    inputs: current.inputs.map((entry) => ({
      label: `${entry.txid.slice(0, 8)}..:${entry.vout}`,
      title: `${entry.txid}:${entry.vout}\n${entry.address}`,
      value: entry.value,
    })),
    outputs: [
      ...current.outputs.map((entry) => ({
        kind:
          entry.path?.chain === 1 && !entry.label
            ? ("change" as const)
            : entry.path
              ? ("consolidation" as const)
              : ("payment" as const),
        label:
          entry.path?.chain === 1 && !entry.label
            ? "Change"
            : entry.label || entry.address,
        title: entry.address,
        value: entry.value,
      })),
      { kind: "fee" as const, label: "Fee", title: "Fee", value: current.fee },
    ],
  };
});

// The PSBT's way out: QR, file, and back in.

// A PSBT leaves as an animated crypto-psbt UR, as Sparrow shows it.
async function scanPsbt() {
  const parts = await sparrow.dialogs.scan.open(null);
  if (!parts) {
    return;
  }
  const scanned = readScanned(parts);
  if (scanned?.kind !== "psbt") {
    await sparrow.dialogs.alert.open({
      header: "Invalid QR Code",
      kind: "error",
      text: "Cannot parse QR code into a transaction or seed.",
      title: "Invalid QR Code",
    });
    return;
  }
  const current = tab.value;
  const merged = current?.psbt ? mergePsbt(current.psbt, scanned.psbt) : null;
  if (!current || !merged) {
    await sparrow.dialogs.alert.open({
      header: "Mismatched Transaction",
      kind: "error",
      text: "The scanned transaction does not match the transaction in this or any other open tab.\n\nCheck that the correct transaction was signed and exported from the signing device.",
      title: "Mismatched Transaction",
    });
    return;
  }
  current.psbt = merged;
}

async function showQr() {
  const psbt = tab.value?.psbt;
  if (!psbt) {
    return;
  }
  const answer = await sparrow.dialogs.qr.open({
    text: psbt,
    title: "QR Code",
    ur: psbtUr(base64.decode(psbt)),
  });
  if (answer === "scan") {
    await scanPsbt();
  }
}

function download(
  name: string,
  data: Uint8Array<ArrayBuffer> | string,
  type: string
) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = name;
  link.click();
  // Some browsers cancel a download whose URL goes away at once.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const fileName = computed(() =>
  (tab.value?.name ?? "transaction").replaceAll(/[^\w.-]+/g, "_")
);

function savePsbt() {
  if (tab.value?.psbt) {
    download(
      `${fileName.value}.psbt`,
      new Uint8Array(base64.decode(tab.value.psbt)),
      "application/octet-stream"
    );
  }
}

function saveFinal() {
  if (final.value) {
    download(`${fileName.value}.txn`, final.value.hex, "text/plain");
  }
}

/** Takes in a PSBT for the same transaction, as signed elsewhere. */
async function takePsbt(text: string | null) {
  const value = text?.trim().replaceAll(/\s+/g, "") ?? "";
  const current = tab.value;
  if (!value || !current?.psbt) {
    return;
  }
  let merged: string | null = null;
  try {
    merged = mergePsbt(
      current.psbt,
      /^[0-9a-f]+$/i.test(value)
        ? hex.decode(value.toLowerCase())
        : base64.decode(value)
    );
  } catch {
    merged = null;
  }
  if (merged) {
    current.psbt = merged;
  } else {
    await sparrow.dialogs.alert.open({
      header: "Invalid PSBT",
      kind: "error",
      text: "That is not a PSBT for this transaction.",
      title: "Load Transaction",
    });
  }
}

async function loadPsbt() {
  await takePsbt(
    await sparrow.dialogs.text.open({
      editable: true,
      header: "Paste the PSBT, in base64 or hex:",
      multiline: true,
      text: "",
      title: "Load Transaction",
    })
  );
}

const signing = ref(false);

async function sign() {
  const current = tab.value;
  const wallet = signingWallet.value;
  if (!current?.psbt || !wallet) {
    return;
  }
  if (wallet.keystore.device?.connection === "usb") {
    // The PSBT goes to Jade over USB; the signed one comes back.
    const signed = await sparrow.dialogs.device.open({
      kind: "sign",
      psbt: current.psbt,
      walletId: wallet.id,
    });
    const merged =
      signed && current.psbt
        ? mergePsbt(current.psbt, base64.decode(signed))
        : null;
    if (merged) {
      current.psbt = merged;
    } else if (signed) {
      await sparrow.dialogs.alert.open({
        header: "Invalid PSBT",
        kind: "error",
        text: "The signed transaction from the device does not match this one.",
        title: "Invalid PSBT",
      });
    }
    return;
  }
  if (!wallet.keystore.seed && !wallet.keystore.sealed) {
    await sparrow.dialogs.alert.open({
      header: "Watch only wallet",
      kind: "warning",
      text: "This wallet has no private keys. Sign the PSBT where its keys are, then load it back.",
      title: "Sign",
    });
    return;
  }
  signing.value = true;
  try {
    const seed = await unlock(wallet.id, "sign");
    if (seed) {
      current.psbt = signPsbt(
        current.psbt,
        signingAccount(seed),
        wallet.keystore.fingerprint
      );
    }
  } catch {
    await sparrow.dialogs.alert.open({
      header: "Could not sign transaction",
      kind: "error",
      text: "The wallet's keys don't match the inputs this PSBT asks it to sign.",
      title: "Sign",
    });
  } finally {
    signing.value = false;
  }
}

const broadcasting = ref(false);
const online = computed(() => store.value.sparrow.online);

async function broadcast() {
  const current = tab.value;
  const done = final.value;
  if (!current || !done) {
    return;
  }
  if (!online.value) {
    const connect = await sparrow.dialogs.alert.open({
      cancel: "No",
      confirm: "Yes",
      header: "Connect to broadcast?",
      kind: "confirm",
      text: "Connect to the configured server to broadcast the transaction?",
      title: "Disconnected",
    });
    if (!connect) {
      return;
    }
    store.value.sparrow.online = true;
  }
  broadcasting.value = true;
  try {
    await useConvexClient().mutation(api.txs.broadcast, { hex: done.hex });
  } catch (error) {
    broadcasting.value = false;
    await sparrow.dialogs.alert.open({
      header: "Error broadcasting transaction",
      kind: "error",
      text: ERRORS[errorCode(error)] ?? ERRORS.unknown ?? "",
      title: "Broadcast Error",
    });
    return;
  }
  broadcasting.value = false;
  const label = [
    ...new Set(Object.values(current.labels).filter(Boolean)),
  ].join(", ");
  const wallet = store.value.sparrow.wallets.find(
    (entry) => entry.id === (current.walletId ?? signingId.value)
  );
  if (wallet && label) {
    wallet.labels = { ...wallet.labels, [done.txid]: label };
  }
  if (current.walletId && current.fromSend) {
    sparrow.clearSend(current.walletId);
    sparrow.showFunction(current.walletId, "transactions");
  }
  current.psbt = null;
  current.txid = done.txid;
  sparrow.notify(
    "Transaction Broadcast",
    `${done.txid.slice(0, 16)}... sent to the network.`
  );
}
</script>
