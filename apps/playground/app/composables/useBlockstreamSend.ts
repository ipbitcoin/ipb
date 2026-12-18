import { api } from "@ipb/playground-backend/api";
import {
  addressKind,
  isTestnetAddress,
  normalizeAddress,
} from "@ipb/playground-backend/shared/address";
import { parsePaymentRequest } from "@ipb/playground-backend/shared/bip21";
import type { PaymentRequest } from "@ipb/playground-backend/shared/bip21";
import { base64 } from "@scure/base";

import { parseUnitAmount, unitInput } from "~/utils/blockstream";
import { createPsbt, finalizePsbt, mergePsbt } from "~/utils/psbt";
import { readScanned } from "~/utils/scan";
import { encodeUr, psbtUr } from "~/utils/ur";
import {
  outpointOf,
  planPayment,
  planReplacement,
  signPlan,
} from "~/utils/wallet";
import type { Plan, PlanError } from "~/utils/wallet";

import type { BlockstreamLayout } from "./useBlockstream";
import type { SignSummary } from "./useBlockstreamJade";
import type { BlockstreamUnit } from "./usePlaygroundStore";

/**
 * Sending from the Blockstream App: the draft the send screens share, its
 * coin selection and fee, and the ways a transaction gets signed: keys in
 * the app, a Jade over USB or Bluetooth, or a Jade by QR.
 */

export type FeeSpeed = "high" | "medium" | "low" | "custom";

/** Blocks each speed aims for, for its time estimate. */
export const FEE_BLOCKS = { high: 1, low: 6, medium: 3 } as const;

export interface BlockstreamSendDraft {
  /** The recipient field, as typed or pasted. */
  to: string;
  amountText: string;
  unit: BlockstreamUnit | "fiat";
  /** Send all: everything the selected coins hold, less the fee. */
  max: boolean;
  /** Outpoints picked in Coin Selection; none means all coins. */
  coins: string[];
  speed: FeeSpeed;
  customRate: number;
  memo: string;
  /** The amount came with the address, in a payment URI. */
  fromUri: boolean;
  /** The recipient scanner is open. */
  scanning: boolean;
}

/** A transaction on its way to an air-gapped Jade and back. */
export interface QrSigning {
  walletId: string;
  psbt: string;
  step: 1 | 2;
  /** What the recipient gets, for the success screen. */
  amount: number;
  memo: string;
  summary: SignSummary;
}

export type SendOutcome =
  | { ok: true; txid: string }
  | { ok: false; error: string }
  | { ok: "qr" };

function create() {
  const app = useBlockstream();
  const device = useBlockstreamJade();
  const runtimes = useBlockstreamWallets();
  const store = usePlaygroundStore();
  const fees = useFees();
  const status = useChainStatus();

  function blank(): BlockstreamSendDraft {
    return {
      amountText: "",
      coins: [],
      customRate: 1,
      fromUri: false,
      max: false,
      memo: "",
      scanning: false,
      speed: "medium",
      to: "",
      unit: store.value.blockstream.unit,
    };
  }

  const draft = ref<BlockstreamSendDraft>(blank());
  /** The transaction an air-gapped Jade is signing, between its QR steps. */
  const qr = ref<QrSigning | null>(null);
  const runtime = computed(() => app.runtime.value);

  function start() {
    draft.value = blank();
    app.push({ name: "send" });
  }

  // The recipient.

  const address = computed(() =>
    normalizeAddress(parsePaymentRequest(draft.value.to).address)
  );

  const recipientProblem = computed(
    (): "testnet" | "invalid" | "lightning" | null => {
      const text = draft.value.to.trim();
      if (!text) {
        return null;
      }
      if (/^(lightning:|lnbc|lnurl)/i.test(text)) {
        return "lightning";
      }
      if (isTestnetAddress(address.value)) {
        return "testnet";
      }
      return addressKind(address.value) ? null : "invalid";
    }
  );

  /** Fills the recipient; a payment URI brings its amount and label. */
  function applyRequest(request: PaymentRequest) {
    draft.value.to = request.address;
    if (request.amount) {
      draft.value.unit = store.value.blockstream.unit;
      draft.value.amountText = unitInput(
        request.amount,
        store.value.blockstream.unit,
        "."
      );
      draft.value.max = false;
      draft.value.fromUri = true;
    }
    if (request.label || request.message) {
      draft.value.memo = request.label ?? request.message ?? "";
    }
  }

  function takeRecipient(text: string) {
    applyRequest(parsePaymentRequest(text));
  }

  function takeScanned(parts: string[]): boolean {
    const scanned = readScanned(parts);
    if (scanned?.kind !== "payment") {
      return false;
    }
    applyRequest(scanned.request);
    return true;
  }

  // The amount.

  const price = computed(
    () => status.value?.prices?.[store.value.blockstream.currency] ?? null
  );

  const coins = computed(() => {
    const view = runtime.value;
    if (!view) {
      return [];
    }
    if (draft.value.coins.length > 0) {
      const picked = new Set(draft.value.coins);
      return view.coins.value.filter(
        (coin) => picked.has(outpointOf(coin)) && !coin.immature
      );
    }
    return view.spendable.value;
  });

  const available = computed(() =>
    coins.value.reduce((sum, coin) => sum + coin.value, 0)
  );

  const typedSats = computed(() => {
    const { amountText, unit } = draft.value;
    if (unit !== "fiat") {
      return parseUnitAmount(amountText, unit);
    }
    const value = Number(amountText.trim().replace(",", "."));
    if (!amountText.trim() || !Number.isFinite(value) || value <= 0) {
      return null;
    }
    return price.value ? Math.round((value / price.value) * 100_000_000) : null;
  });

  const rates = computed(() => {
    const estimates = fees.value?.estimates;
    return {
      custom: draft.value.customRate,
      high: estimates?.high ?? 1,
      low: estimates?.low ?? 1,
      medium: estimates?.medium ?? 1,
    };
  });
  const rate = computed(() => rates.value[draft.value.speed]);

  /** The transaction at `feeRate`; null until there is something to send. */
  function planAt(feeRate: number): Plan | PlanError | null {
    const view = runtime.value;
    const amount = draft.value.max ? "max" : typedSats.value;
    if (!view || recipientProblem.value || !address.value || !amount) {
      return null;
    }
    return planPayment({
      amount,
      changeAddress: view.changeAddress.value,
      coins: coins.value,
      feeRate,
      to: address.value,
    });
  }

  const plan = computed(() => planAt(rate.value));
  const ready = computed(() =>
    plan.value && typeof plan.value !== "string" ? plan.value : null
  );
  const planError = computed(() =>
    typeof plan.value === "string" ? plan.value : null
  );

  /** What the recipient gets. */
  const sending = computed(() => {
    if (!ready.value) {
      return draft.value.max ? 0 : (typedSats.value ?? 0);
    }
    return (
      ready.value.outputs.find((output) => output.address === address.value)
        ?.value ?? 0
    );
  });

  function summaryOf(current: Plan, to: string): SignSummary {
    const view = runtime.value;
    return {
      address: to,
      amount: current.outputs
        .filter((output) => output.address === to)
        .reduce((sum, output) => sum + output.value, 0),
      change: current.outputs
        .filter((output) => view?.ownPath(output.address)?.chain === 1)
        .reduce((sum, output) => sum + output.value, 0),
      fee: current.fee,
    };
  }

  // Signing and broadcasting.

  async function broadcast(
    walletId: string,
    hex: string,
    txid: string,
    memo: string
  ) {
    await useConvexClient().mutation(api.txs.broadcast, { hex });
    const stored = app.find(walletId);
    if (stored && memo.trim()) {
      stored.memos = { ...stored.memos, [txid]: memo.trim() };
    }
  }

  /**
   * Signs `current` as the wallet can and broadcasts it. A QR Jade gets
   * the PSBT for its two QR steps instead.
   */
  async function signAndSend(
    walletId: string,
    current: Plan,
    memo: string,
    summary: SignSummary
  ): Promise<SendOutcome> {
    const stored = app.find(walletId);
    const view = runtimes.wallet(walletId);
    if (!stored || !view) {
      return { error: "errors.unknown", ok: false };
    }
    try {
      if (!stored.device) {
        const account = app.session.value?.account;
        if (!account || app.session.value?.walletId !== walletId) {
          return { error: "errors.unknown", ok: false };
        }
        const signed = signPlan(account, current);
        await broadcast(walletId, signed.hex, signed.txid, memo);
        return { ok: true, txid: signed.txid };
      }
      const account = view.account.value;
      if (!account) {
        return { error: "errors.unknown", ok: false };
      }
      const psbt = createPsbt(account, stored.fingerprint, current, (to) =>
        view.ownPath(to)
      );
      if (stored.device.connection === "qr") {
        qr.value = {
          amount: summary.amount,
          memo,
          psbt,
          step: 1,
          summary,
          walletId,
        };
        return { ok: "qr" };
      }
      const signed = await device.sign(walletId, psbt, summary);
      if (!signed.ok) {
        // The device sheet says what went wrong.
        return { error: "", ok: false };
      }
      const final = finalizePsbt(signed.psbt);
      await broadcast(walletId, final.hex, final.txid, memo);
      return { ok: true, txid: final.txid };
    } catch (error) {
      return { error: `errors.${errorCode(error)}`, ok: false };
    }
  }

  /** Sends the draft from the logged-in wallet. */
  function send(): Promise<SendOutcome> {
    const current = ready.value;
    const walletId = app.session.value?.walletId;
    if (!current || !walletId) {
      return Promise.resolve({ error: "errors.unknown", ok: false });
    }
    return signAndSend(
      walletId,
      current,
      draft.value.memo,
      summaryOf(current, address.value)
    );
  }

  /** After a broadcast: the phone goes back to the wallet, the computer shows it sent. */
  function finish(layout: BlockstreamLayout, txid: string, amount: number) {
    draft.value = blank();
    qr.value = null;
    if (layout === "desktop") {
      app.replace({ amount, name: "sent", txid });
      return;
    }
    app.openTab("transact");
    app.toast("blockstream.send.sent");
  }

  // Speed up: a replacement paying a higher rate, signed the same ways.

  function replacementFor(txid: string, feeRate: number) {
    const view = runtime.value;
    const tx = view?.txs.value.find((entry) => entry.txid === txid);
    if (!view || !tx) {
      return null;
    }
    const spentHere = new Set(tx.raw.inputs.map((input) => outpointOf(input)));
    return planReplacement({
      changeAddress: view.changeAddress.value,
      extraCoins: view.spendable.value.filter(
        (coin) => coin.confirmations > 0 && !spentHere.has(outpointOf(coin))
      ),
      feeRate,
      mode: "bump",
      original: tx.raw,
      ownPath: (to) => view.ownPath(to),
    });
  }

  function speedUp(txid: string, current: Plan): Promise<SendOutcome> {
    const view = runtime.value;
    const walletId = app.session.value?.walletId;
    if (!view || !walletId) {
      return Promise.resolve({ error: "errors.unknown", ok: false });
    }
    const to =
      current.outputs.find((output) => !view.ownPath(output.address))
        ?.address ??
      current.outputs[0]?.address ??
      "";
    return signAndSend(
      walletId,
      current,
      view.txs.value.find((entry) => entry.txid === txid)?.memo ?? "",
      summaryOf(current, to)
    );
  }

  // The QR steps: the PSBT shown for Jade's camera, then Jade's signed
  // one read back.

  const qrParts = computed(() =>
    qr.value ? encodeUr(psbtUr(base64.decode(qr.value.psbt))) : []
  );

  useShownQr(() =>
    app.current.value.name === "qrSign" && qr.value?.step === 1
      ? { app: "blockstream", label: "PSBT", parts: qrParts.value }
      : null
  );

  async function takeSigned(
    parts: string[]
  ): Promise<
    | { ok: true; txid: string; amount: number }
    | { ok: false; error: "wrong" | "mismatch" | "unsigned" | string }
  > {
    const signing = qr.value;
    const scanned = readScanned(parts);
    if (!signing) {
      return { error: "mismatch", ok: false };
    }
    if (scanned?.kind !== "psbt") {
      return { error: "wrong", ok: false };
    }
    const merged = mergePsbt(signing.psbt, scanned.psbt);
    if (!merged) {
      return { error: "mismatch", ok: false };
    }
    let final: ReturnType<typeof finalizePsbt>;
    try {
      final = finalizePsbt(merged);
    } catch {
      return { error: "unsigned", ok: false };
    }
    try {
      await broadcast(signing.walletId, final.hex, final.txid, signing.memo);
    } catch (error) {
      return { error: `errors.${errorCode(error)}`, ok: false };
    }
    return { amount: signing.amount, ok: true, txid: final.txid };
  }

  return {
    address,
    available,
    coins,
    draft,
    finish,
    planAt,
    planError,
    price,
    qr,
    qrParts,
    rate,
    rates,
    ready,
    recipientProblem,
    replacementFor,
    send,
    sending,
    speedUp,
    start,
    takeRecipient,
    takeScanned,
    takeSigned,
    typedSats,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The Blockstream App's send flow, kept while the app is off screen. */
export function useBlockstreamSend() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Blockstream send could not start");
  }
  return instance;
}
