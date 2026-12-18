import { base64, hex } from "@scure/base";
import { Transaction } from "@scure/btc-signer";

import { psbtFingerprints } from "~/utils/psbt";
import { openSeed } from "~/utils/seal";
import { DERIVATION, seedKeystore, walletDescriptor } from "~/utils/sparrow";

import type { KeystoreSource } from "./useSparrow";

/** The tab in front, resolved to what it holds. */
export type SparrowTab =
  | { kind: "wallet"; id: string; name: string; locked: boolean }
  | { kind: "draft"; id: string; name: string }
  | { kind: "tx"; id: string; name: string };

/** What Sparrow's menus and links do, shared by the menu bar and panes. */
export function useSparrowActions() {
  const store = usePlaygroundStore();
  const sparrow = useSparrow();
  const { dialogs, drafts, selected, txTabs, unlocked } = sparrow;

  const tabs = computed<SparrowTab[]>(() => [
    ...store.value.sparrow.open.flatMap((id): SparrowTab[] => {
      const wallet = store.value.sparrow.wallets.find(
        (entry) => entry.id === id
      );
      return wallet
        ? [
            {
              id,
              kind: "wallet",
              locked:
                wallet.keystore.sealed !== null && !unlocked.value.includes(id),
              name: wallet.name,
            },
          ]
        : [];
    }),
    ...drafts.value.map(
      (draft): SparrowTab => ({
        id: draft.id,
        kind: "draft",
        name: draft.name,
      })
    ),
    ...txTabs.value.map(
      (tab): SparrowTab => ({
        id: tab.id,
        kind: "tx",
        name: tab.name,
      })
    ),
  ]);

  const current = computed<SparrowTab | null>(
    () =>
      tabs.value.find((tab) => tab.id === selected.value) ??
      tabs.value[0] ??
      null
  );

  /** The stored wallet in front, if an unlocked wallet tab is. */
  const currentWallet = computed(() => {
    const tab = current.value;
    return tab?.kind === "wallet" && !tab.locked
      ? store.value.sparrow.wallets.find((wallet) => wallet.id === tab.id)
      : undefined;
  });

  function nameTaken(name: string, except?: string): boolean {
    const wanted = name.trim().toLowerCase();
    return [
      ...store.value.sparrow.wallets.filter((wallet) => wallet.id !== except),
      ...drafts.value.filter((draft) => draft.id !== except),
    ].some((wallet) => wallet.name.trim().toLowerCase() === wanted);
  }

  async function newWallet() {
    const name = await dialogs.name.open({ rename: null });
    if (!name) {
      return null;
    }
    const id = crypto.randomUUID();
    drafts.value = [
      ...drafts.value,
      { id, keystore: null, name, source: null },
    ];
    sparrow.showFunction(id, "settings");
    selected.value = id;
    return id;
  }

  /**
   * Fills a new wallet's keystore from `source`: seed words, new or typed
   * in, or a hardware wallet's key over USB or by QR.
   */
  async function chooseKeystore(draftId: string, source: KeystoreSource) {
    const result = await dialogs.keystore.open({ source });
    const draft = drafts.value.find((entry) => entry.id === draftId);
    if (!result || !draft) {
      return;
    }
    if (result.kind === "seed") {
      const seed = {
        mnemonic: result.mnemonic,
        passphrase: result.passphrase,
      };
      draft.keystore = {
        ...seedKeystore(seed.mnemonic, seed.passphrase),
        seed,
      };
      draft.source = "seed";
      return;
    }
    draft.keystore = {
      derivation: DERIVATION,
      device: result.device,
      fingerprint: result.fingerprint,
      label: "Jade",
      seed: null,
      xpub: result.xpub,
    };
    draft.source = "device";
  }

  /** A new wallet straight into the seed words dialog. */
  async function importWallet() {
    const id = await newWallet();
    if (id) {
      await chooseKeystore(id, "software");
    }
  }

  /** Asks for a wallet's password and checks it. True when it opens. */
  async function unlock(walletId: string, mode: "load" | "sign" = "load") {
    const wallet = store.value.sparrow.wallets.find(
      (entry) => entry.id === walletId
    );
    const sealed = wallet?.keystore.sealed;
    if (!wallet || !sealed) {
      return wallet?.keystore.seed ?? null;
    }
    // A wrong password asks whether to try again, as Sparrow does.
    const ask = async (): Promise<Awaited<ReturnType<typeof openSeed>>> => {
      const password = await dialogs.password.open({
        mode,
        wallet: wallet.name,
      });
      if (password === null) {
        return null;
      }
      const opened = await openSeed(sealed, password);
      if (opened) {
        return opened;
      }
      const again = await dialogs.alert.open({
        cancel: "No",
        confirm: "Yes",
        header: "Invalid Password",
        kind: "error",
        text: "The wallet password was invalid. Try again?",
        title: "Incorrect Password",
      });
      return again ? ask() : null;
    };
    const seed = await ask();
    if (!seed) {
      return null;
    }
    if (!unlocked.value.includes(walletId)) {
      unlocked.value = [...unlocked.value, walletId];
    }
    return seed;
  }

  async function openWallet(id?: string) {
    const walletId = id ?? (await dialogs.open.open(null));
    if (!walletId) {
      return;
    }
    if (!store.value.sparrow.open.includes(walletId)) {
      const wallet = store.value.sparrow.wallets.find(
        (entry) => entry.id === walletId
      );
      if (wallet?.keystore.sealed && !(await unlock(walletId))) {
        return;
      }
      store.value.sparrow.open = [...store.value.sparrow.open, walletId];
    }
    selected.value = walletId;
  }

  function closeTab(id: string) {
    const index = tabs.value.findIndex((tab) => tab.id === id);
    store.value.sparrow.open = store.value.sparrow.open.filter(
      (open) => open !== id
    );
    drafts.value = drafts.value.filter((draft) => draft.id !== id);
    txTabs.value = txTabs.value.filter((tab) => tab.id !== id);
    unlocked.value = unlocked.value.filter((open) => open !== id);
    sparrow.forgetWallet(id);
    if (selected.value === id) {
      const rest = tabs.value;
      selected.value = (rest[index] ?? rest[index - 1] ?? rest[0])?.id ?? null;
    }
  }

  /** Locks the wallet in front again; its password opens it. */
  function lockWallet() {
    const wallet = currentWallet.value;
    if (wallet?.keystore.sealed) {
      unlocked.value = unlocked.value.filter((id) => id !== wallet.id);
    }
  }

  async function renameWallet() {
    const tab = current.value;
    if (!tab || tab.kind === "tx" || (tab.kind === "wallet" && tab.locked)) {
      return;
    }
    const name = await dialogs.name.open({ rename: tab.name });
    if (!name) {
      return;
    }
    const wallet =
      store.value.sparrow.wallets.find((entry) => entry.id === tab.id) ??
      drafts.value.find((entry) => entry.id === tab.id);
    if (wallet) {
      wallet.name = name;
    }
  }

  async function deleteWallet() {
    const wallet = currentWallet.value;
    if (!wallet) {
      return;
    }
    const sure = await dialogs.alert.open({
      confirm: "Delete",
      header: `Delete ${wallet.name}?`,
      kind: "confirm",
      text: "The wallet file will be deleted. Make sure you have a backup of the seed words: without them, its coins can't be recovered.",
      title: "Delete Wallet",
    });
    if (!sure) {
      return;
    }
    closeTab(wallet.id);
    store.value.sparrow.wallets = store.value.sparrow.wallets.filter(
      (entry) => entry.id !== wallet.id
    );
  }

  async function exportWallet() {
    const wallet = currentWallet.value;
    if (!wallet) {
      return;
    }
    await dialogs.text.open({
      editable: false,
      header: "Output Descriptor",
      text: walletDescriptor(wallet.keystore),
      title: `Export Wallet - ${wallet.name}`,
    });
  }

  /** Opens a transaction tab, or brings an open one to the front. */
  function openTransaction(options: {
    txid?: string;
    psbt?: string;
    name: string;
    walletId: string | null;
    finalized?: boolean;
    fromSend?: boolean;
    labels?: Record<string, string>;
  }) {
    const known = options.txid
      ? txTabs.value.find((tab) => tab.txid === options.txid)
      : undefined;
    if (known) {
      selected.value = known.id;
      return;
    }
    const id = crypto.randomUUID();
    txTabs.value = [
      ...txTabs.value,
      {
        finalized: options.finalized ?? true,
        fromSend: options.fromSend ?? false,
        id,
        labels: options.labels ?? {},
        name: options.name,
        psbt: options.psbt ?? null,
        txid: options.txid ?? null,
        walletId: options.walletId,
      },
    ];
    selected.value = id;
  }

  /** The open wallet a PSBT's inputs belong to, by master fingerprint. */
  function walletForPsbt(psbt: string): string | null {
    const fingerprints = psbtFingerprints(psbt);
    return (
      store.value.sparrow.wallets.find(
        (wallet) =>
          fingerprints.has(wallet.keystore.fingerprint) &&
          store.value.sparrow.open.includes(wallet.id)
      )?.id ?? null
    );
  }

  async function openTransactionFromText() {
    const text = await dialogs.text.open({
      editable: true,
      header: "Paste a transaction or PSBT:",
      multiline: true,
      text: "",
      title: "Open Transaction",
    });
    const value = text?.trim().replaceAll(/\s+/g, "") ?? "";
    const lower = value.toLowerCase();
    if (!value) {
      return;
    }
    let psbt: string | null = null;
    if (/^[0-9a-f]+$/.test(lower) && lower.startsWith("70736274ff")) {
      psbt = base64.encode(hex.decode(lower));
    } else if (value.startsWith("cHNidP8")) {
      psbt = value;
    }
    if (psbt) {
      try {
        Transaction.fromPSBT(base64.decode(psbt));
      } catch {
        psbt = null;
      }
    }
    if (psbt) {
      openTransaction({
        name: "PSBT",
        psbt,
        walletId: walletForPsbt(psbt),
      });
      return;
    }
    if (/^[0-9a-f]{64}$/i.test(value)) {
      openTransaction({
        name: `${value.slice(0, 8).toLowerCase()}...`,
        txid: value.toLowerCase(),
        walletId: null,
      });
      return;
    }
    try {
      const tx = Transaction.fromRaw(hex.decode(value.toLowerCase()), {
        allowUnknownOutputs: true,
      });
      openTransaction({
        name: `${tx.id.slice(0, 8)}...`,
        txid: tx.id,
        walletId: null,
      });
    } catch {
      await dialogs.alert.open({
        header: "Invalid transaction",
        kind: "error",
        text: "Could not read a transaction, PSBT or transaction ID from the text.",
        title: "Open Transaction",
      });
    }
  }

  async function openTransactionFromId() {
    const text = await dialogs.text.open({
      editable: true,
      header: "Enter the transaction ID:",
      text: "",
      title: "Open Transaction",
    });
    const txid = text?.trim().toLowerCase() ?? "";
    if (!txid) {
      return;
    }
    if (!/^[0-9a-f]{64}$/.test(txid)) {
      await dialogs.alert.open({
        header: "Invalid transaction ID",
        kind: "error",
        text: "A transaction ID is 64 hexadecimal characters.",
        title: "Open Transaction",
      });
      return;
    }
    openTransaction({ name: `${txid.slice(0, 8)}...`, txid, walletId: null });
  }

  return {
    chooseKeystore,
    closeTab,
    current,
    currentWallet,
    deleteWallet,
    exportWallet,
    importWallet,
    lockWallet,
    nameTaken,
    newWallet,
    openTransaction,
    openTransactionFromId,
    openTransactionFromText,
    openWallet,
    renameWallet,
    tabs,
    unlock,
  };
}
