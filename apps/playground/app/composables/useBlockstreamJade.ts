import { base64 } from "@scure/base";

import { pairingCode } from "~/utils/blockstream";
import { pinReplyUr, readPinRequest } from "~/utils/jade";
import { mergePsbt } from "~/utils/psbt";
import { readScanned } from "~/utils/scan";
import { encodeUr } from "~/utils/ur";
import { zpubOfKey } from "~/utils/wallet";

import { JADE_ERRORS } from "./useJade";

/**
 * The Blockstream App's side of the Jade: finding and pairing it, the
 * "Unlock Jade" step (the app relays to the PIN server, never sees the
 * PIN), signing and showing addresses over USB or Bluetooth, and the QR
 * PIN relay and key import for an air-gapped Jade.
 */

export type DeviceProblem =
  | "abandoned"
  | "busy"
  | "declined"
  | "disconnected"
  | "invalid"
  | "mismatch"
  | "unreachable"
  | "unknown";

function problemOf(error: string): DeviceProblem {
  switch (error) {
    case JADE_ERRORS.abandoned: {
      return "abandoned";
    }
    case JADE_ERRORS.busy: {
      return "busy";
    }
    case JADE_ERRORS.addressDeclined:
    case JADE_ERRORS.signDeclined: {
      return "declined";
    }
    case JADE_ERRORS.disconnected: {
      return "disconnected";
    }
    case JADE_ERRORS.invalidPsbt: {
      return "invalid";
    }
    default: {
      return "unknown";
    }
  }
}

/** What the "Confirm on your device" sheet mirrors of a transaction. */
export interface SignSummary {
  address: string;
  amount: number;
  fee: number;
  change: number;
}

export type DeviceSheet =
  | { kind: "pair"; code: string }
  | { kind: "unlock" }
  | { kind: "sign"; summary: SignSummary }
  | { kind: "address"; address: string }
  | { kind: "problem"; problem: DeviceProblem };

/** The account path a Jade exports for single-sig native segwit. */
const NATIVE_SEGWIT = [84 + 0x80_00_00_00, 0x80_00_00_00, 0x80_00_00_00];

function create() {
  const jade = useJade();
  const app = useBlockstream();

  /** How Jade is linked to this app now, if it is. */
  const linked = computed(() =>
    jade.powered.value && jade.link.value?.host === "blockstream"
      ? jade.link.value.transport
      : null
  );

  /** Jades the app can see: in Bluetooth range, or on its USB cable. */
  const found = computed(() => {
    const { serial } = jade.device.value;
    const list: { serial: string; transport: "usb" | "bluetooth" }[] = [];
    if (linked.value === "usb") {
      list.push({ serial, transport: "usb" });
    }
    if (jade.discoverable.value || linked.value === "bluetooth") {
      list.push({ serial, transport: "bluetooth" });
    }
    return list;
  });

  // Connecting a new Jade from onboarding.

  interface Connecting {
    phase: "search" | "code" | "unlock" | "problem";
    transport: "usb" | "bluetooth" | null;
    code: string;
    /** Desktop asks to confirm the code in the app too. */
    matched: boolean;
    problem: DeviceProblem | null;
  }
  const searching: Connecting = {
    code: "",
    matched: false,
    phase: "search",
    problem: null,
    transport: null,
  };
  const connecting = ref<Connecting>({ ...searching });
  /** Each attempt's number, so a cancelled one ends quietly. */
  let attempt = 0;

  function stopConnecting() {
    attempt += 1;
    if (jade.pending.value?.host === "blockstream") {
      jade.refuse(JADE_ERRORS.abandoned);
    }
    connecting.value = { ...searching };
  }

  async function connectNew(transport: "usb" | "bluetooth") {
    attempt += 1;
    const mine = attempt;
    const { serial } = jade.device.value;
    if (transport === "bluetooth" && linked.value !== "bluetooth") {
      connecting.value = {
        ...searching,
        code: pairingCode(),
        phase: "code",
        transport,
      };
      const paired = await jade.host.pair("blockstream", connecting.value.code);
      if (mine !== attempt) {
        return;
      }
      if (!paired.ok) {
        connecting.value = {
          ...connecting.value,
          phase: "problem",
          problem: problemOf(paired.error),
        };
        return;
      }
    }
    connecting.value = { ...searching, phase: "unlock", transport };
    const unlocked = await jade.host.unlock("blockstream");
    if (mine !== attempt) {
      return;
    }
    if (!unlocked.ok) {
      connecting.value = {
        ...connecting.value,
        phase: "problem",
        problem: problemOf(unlocked.error),
      };
      return;
    }
    const id = app.addJadeWallet(
      unlocked.value,
      { connection: transport, model: "jade", serial },
      `Jade ${serial}`
    );
    connecting.value = { ...searching };
    app.openWatchOnly(id);
    app.toast("blockstream.jade.added");
  }

  // Using the wallet's Jade: the sheet shows what Jade is asking for.

  const sheet = ref<DeviceSheet | null>(null);
  let task = 0;

  function fail(problem: DeviceProblem) {
    sheet.value = { kind: "problem", problem };
    return problem;
  }

  /** Pairs again over Bluetooth when Jade is in range and not linked. */
  async function reach(mine: number): Promise<DeviceProblem | null> {
    if (linked.value) {
      return null;
    }
    if (!jade.discoverable.value) {
      return "unreachable";
    }
    const code = pairingCode();
    sheet.value = { code, kind: "pair" };
    const paired = await jade.host.pair("blockstream", code);
    if (mine !== task) {
      return "abandoned";
    }
    return paired.ok ? null : problemOf(paired.error);
  }

  /** Unlocks Jade and checks it holds this wallet's keys. */
  async function unlockFor(
    walletId: string,
    mine: number
  ): Promise<DeviceProblem | null> {
    const reached = await reach(mine);
    if (reached) {
      return reached;
    }
    sheet.value = { kind: "unlock" };
    const reply = await jade.host.unlock("blockstream");
    if (mine !== task) {
      return "abandoned";
    }
    if (!reply.ok) {
      return problemOf(reply.error);
    }
    return reply.value.fingerprint === app.find(walletId)?.fingerprint
      ? null
      : "mismatch";
  }

  /** Has Jade sign `psbt` after the user reviews it; the merged PSBT. */
  async function sign(
    walletId: string,
    psbt: string,
    summary: SignSummary
  ): Promise<{ ok: true; psbt: string } | { ok: false }> {
    task += 1;
    const mine = task;
    const problem = await unlockFor(walletId, mine);
    if (problem) {
      if (mine === task) {
        fail(problem);
      }
      return { ok: false };
    }
    sheet.value = { kind: "sign", summary };
    const reply = await jade.host.sign("blockstream", base64.decode(psbt));
    if (mine !== task) {
      return { ok: false };
    }
    if (!reply.ok) {
      fail(problemOf(reply.error));
      return { ok: false };
    }
    const merged = mergePsbt(psbt, reply.value);
    if (!merged) {
      fail("invalid");
      return { ok: false };
    }
    sheet.value = null;
    return { ok: true, psbt: merged };
  }

  /** Shows a receive address on Jade, for the user to compare. */
  async function verifyAddress(
    walletId: string,
    index: number,
    address: string
  ): Promise<boolean> {
    task += 1;
    const mine = task;
    const problem = await unlockFor(walletId, mine);
    if (problem) {
      if (mine === task) {
        fail(problem);
      }
      return false;
    }
    sheet.value = { address, kind: "address" };
    const reply = await jade.host.showAddress("blockstream", 0, index);
    if (mine !== task) {
      return false;
    }
    if (!reply.ok) {
      fail(problemOf(reply.error));
      return false;
    }
    sheet.value = null;
    return true;
  }

  /** Closes the sheet; a request still waiting on Jade is called off. */
  function closeSheet() {
    task += 1;
    if (jade.pending.value?.host === "blockstream") {
      jade.refuse(JADE_ERRORS.abandoned);
    }
    sheet.value = null;
  }

  /** Pairs over Bluetooth from a wallet, for "Connect hardware wallet". */
  async function reconnect(): Promise<boolean> {
    task += 1;
    const mine = task;
    const problem = await reach(mine);
    if (problem) {
      if (mine === task) {
        fail(problem);
      }
      return false;
    }
    sheet.value = null;
    return true;
  }

  // QR PIN Unlock: the person carries Jade's request to the app, and the
  // PIN server's reply back, by QR.

  const relay = ref<{
    step: "info" | "scan" | "reply";
    parts: string[];
    /** Jade's serial, from its request: it names a QR wallet. */
    serial: string;
  }>({ parts: [], serial: "", step: "info" });

  function startRelay() {
    relay.value = { parts: [], serial: relay.value.serial, step: "info" };
  }

  function takePinRequest(parts: string[]): "ok" | "wrong" | "other" {
    const scanned = readScanned(parts);
    const request = scanned?.kind === "ur" ? readPinRequest(scanned) : null;
    if (!request) {
      return "wrong";
    }
    const reply = jade.pinServer(request);
    if (!reply) {
      return "other";
    }
    relay.value = {
      parts: encodeUr(pinReplyUr(reply)),
      serial: request.serial,
      step: "reply",
    };
    return "ok";
  }

  useShownQr(() =>
    app.current.value.name === "qrUnlock" && relay.value.step === "reply"
      ? { app: "blockstream", label: "PIN", parts: relay.value.parts }
      : null
  );

  /** Adds a QR wallet from Jade's exported key (Options > Wallet > Export Xpub). */
  function importKey(parts: string[]): "ok" | "wrong" | "path" {
    const scanned = readScanned(parts);
    if (scanned?.kind !== "account") {
      return "wrong";
    }
    const { key } = scanned;
    if (
      key.path.length !== NATIVE_SEGWIT.length ||
      key.path.some((index, at) => index !== NATIVE_SEGWIT[at])
    ) {
      return "path";
    }
    const { serial } = relay.value;
    const id = app.addJadeWallet(
      { fingerprint: key.fingerprint, xpub: zpubOfKey(key) },
      { connection: "qr", model: "jade", serial },
      serial ? `Jade ${serial}` : "Jade"
    );
    app.openWatchOnly(id);
    app.toast("blockstream.jade.added");
    return "ok";
  }

  return {
    closeSheet,
    connectNew,
    connecting,
    found,
    importKey,
    linked,
    reconnect,
    relay,
    sheet,
    sign,
    startRelay,
    stopConnecting,
    takePinRequest,
    verifyAddress,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The Blockstream App's link to the Jade on the desk. */
export function useBlockstreamJade() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Blockstream Jade link could not start");
  }
  return instance;
}
