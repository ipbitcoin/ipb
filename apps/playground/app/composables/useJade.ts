import { base64 } from "@scure/base";
import type { HDKey } from "@scure/bip32";

import { answerPin } from "~/utils/jade";
import type { PinReply, PinRequest } from "~/utils/jade";
import { fingerprintHex, reviewPsbt, signPsbt } from "~/utils/psbt";
import type { PsbtReview } from "~/utils/psbt";
import { openSeed, sealSeed } from "~/utils/seal";
import type { Seed } from "~/utils/seal";
import { ACCOUNT_PATH, masterFor, zpubOf } from "~/utils/wallet";

/**
 * The Jade Plus: its flash (in the playground store), what it holds while
 * unlocked, and the link to one companion app at a time. Companion apps
 * call `host`; each call waits on the device, where its screens
 * (useJadeScreens) let the user enter the PIN, review and confirm.
 */

/** The apps Jade can be plugged into or paired with. */
export type JadeHost = "sparrow" | "blockstream";

export type JadeReply<Value> =
  | { ok: true; value: Value }
  | { ok: false; error: string };

/** Jade's error texts, as companion apps report them. */
export const JADE_ERRORS = {
  abandoned: "User abandoned pin entry",
  addressDeclined: "User declined to confirm address",
  busy: "Jade is busy with another request",
  disconnected: "disconnected",
  invalidPsbt: "Failed to extract valid PSBT",
  signDeclined: "User declined to sign psbt",
  /** Not Jade's own text: the third wrong PIN erased the wallet. */
  wiped: "Jade erased its wallet after three wrong PINs",
} as const;

/** A request from the companion app that waits on the user. */
export type HostTask =
  | { kind: "unlock"; host: JadeHost }
  | {
      kind: "sign";
      host: JadeHost;
      psbt: Uint8Array;
      review: PsbtReview;
      /** The wallet the review was made for: only it may sign. */
      fingerprint: string;
    }
  | { kind: "address"; host: JadeHost; chain: 0 | 1; index: number }
  | { kind: "pair"; host: JadeHost; code: string };

/** How Jade was unlocked, and so who it answers (temporary wallets: anyone). */
export type JadeSource = "usb" | "bluetooth" | "qr";

/** What Jade holds in memory while unlocked. */
export interface JadeSession {
  seed: Seed;
  source: JadeSource;
  /** A SeedQR or temporary signer: nothing saved, gone on power-off. */
  temporary: boolean;
  master: HDKey;
  account: HDKey;
  fingerprint: string;
  /** The account's key as a zpub, for companion apps. */
  xpub: string;
}

type SignTask = Extract<HostTask, { kind: "sign" }>;

/** A request waiting on the user, with how to answer it. */
type Pending =
  | {
      signs: true;
      task: SignTask;
      done: (reply: JadeReply<Uint8Array>) => void;
    }
  | {
      signs: false;
      task: Exclude<HostTask, SignTask>;
      done: (reply: JadeReply<true>) => void;
    };

function create() {
  const store = usePlaygroundStore();
  const device = computed(() => store.value.jade);

  const powered = ref(true);
  const link = ref<{ host: JadeHost; transport: "usb" | "bluetooth" } | null>(
    null
  );
  const session = shallowRef<JadeSession | null>(null);
  const pending = shallowRef<Pending | null>(null);
  /** Set when three wrong PINs have just erased the wallet. */
  const wiped = ref(false);

  const initialised = computed(() => device.value.sealed !== null);

  /** Found by a Bluetooth scan: on, with Bluetooth enabled. */
  const discoverable = computed(() => powered.value && device.value.bluetooth);

  function pluggedInto(host: JadeHost): boolean {
    return powered.value && link.value?.host === host;
  }

  /** Ends the waiting request, if any, with an error. */
  function refuse(error: string) {
    const current = pending.value;
    pending.value = null;
    current?.done({ error, ok: false });
  }

  /**
   * Signs a reviewed PSBT with the unlocked wallet; null when it holds
   * none of the inputs, or is no longer the wallet that was reviewed.
   */
  function signWithSession(
    psbt: Uint8Array,
    fingerprint?: string
  ): Uint8Array | null {
    const current = session.value;
    if (!current || (fingerprint && fingerprint !== current.fingerprint)) {
      return null;
    }
    try {
      return base64.decode(
        signPsbt(base64.encode(psbt), current.account, current.fingerprint)
      );
    } catch {
      return null;
    }
  }

  /**
   * The user did what was asked: entered the PIN, confirmed the address,
   * or confirmed the transaction, which Jade then signs.
   */
  function approve() {
    const current = pending.value;
    pending.value = null;
    if (!current) {
      return;
    }
    if (!current.signs) {
      current.done({ ok: true, value: true });
      return;
    }
    const signed = signWithSession(current.task.psbt, current.task.fingerprint);
    if (signed) {
      current.done({ ok: true, value: signed });
    } else {
      current.done({ error: JADE_ERRORS.invalidPsbt, ok: false });
    }
  }

  function lock() {
    session.value = null;
  }

  /**
   * The link Jade was unlocked over is gone: it logs out. A temporary
   * wallet stays, and so does one unlocked by QR, which no link carried.
   */
  function linkLost() {
    const current = session.value;
    if (current && !current.temporary && current.source !== "qr") {
      lock();
    }
  }

  /** Plugs the cable into, or pairs with, `host`: one at a time. */
  function connect(host: JadeHost, transport: "usb" | "bluetooth") {
    const before = link.value;
    if (before && (before.host !== host || before.transport !== transport)) {
      refuse(JADE_ERRORS.disconnected);
      linkLost();
    }
    link.value = { host, transport };
  }

  function disconnect() {
    refuse(JADE_ERRORS.disconnected);
    linkLost();
    link.value = null;
  }

  /** Unlocked for requests over `transport`, as Jade only answers the interface it was unlocked over. */
  function unlockedFor(transport: JadeSource): boolean {
    const current = session.value;
    return (
      current !== null && (current.temporary || current.source === transport)
    );
  }

  function powerOff() {
    refuse(JADE_ERRORS.disconnected);
    lock();
    powered.value = false;
    // A cable stays plugged in; a Bluetooth link ends with the radio.
    if (link.value?.transport === "bluetooth") {
      link.value = null;
    }
  }

  function powerOn() {
    powered.value = true;
  }

  // The PIN server: the PIN alone can't open the wallet, only with the
  // server's share, and the device counts the attempts.

  function secretFor(pin: string): string {
    return `${pin}:${device.value.serverKey}`;
  }

  /** Derives the wallet into memory: Jade is now unlocked ("Active"). */
  function begin(
    mnemonic: string,
    passphrase: string,
    source: JadeSource,
    temporary = false
  ) {
    if (!powered.value) {
      return;
    }
    const master = masterFor(mnemonic, passphrase);
    const account = master.derive(ACCOUNT_PATH);
    session.value = {
      account: markRaw(account),
      fingerprint: fingerprintHex(master.fingerprint),
      master: markRaw(master),
      seed: { mnemonic, passphrase },
      source,
      temporary,
      xpub: zpubOf(account),
    };
  }

  /** Saves a new wallet under `pin`: only now does it reach the flash. */
  async function setPin(mnemonic: string, pin: string) {
    const sealed = await sealSeed({ mnemonic, passphrase: "" }, secretFor(pin));
    store.value.jade.sealed = sealed;
    store.value.jade.attempts = 3;
    wiped.value = false;
  }

  function wipe() {
    lock();
    store.value.jade.sealed = null;
    store.value.jade.attempts = 3;
    store.value.jade.connection = null;
    store.value.jade.passphrase = false;
  }

  /**
   * Tries a PIN. A wrong one costs an attempt; the third erases the
   * wallet, as Jade's firmware does.
   */
  async function tryPin(
    pin: string
  ): Promise<
    { status: "ok"; mnemonic: string } | { status: "wrong" | "wiped" | "none" }
  > {
    const sealed = device.value.sealed;
    if (!sealed) {
      return { status: "none" };
    }
    // Counted before the attempt, as the firmware does: pulling the
    // plug mid-check still costs one.
    const left = store.value.jade.attempts - 1;
    store.value.jade.attempts = left;
    const seed = await openSeed(sealed, secretFor(pin));
    if (seed) {
      store.value.jade.attempts = 3;
      return { mnemonic: seed.mnemonic, status: "ok" };
    }
    if (left <= 0) {
      wipe();
      wiped.value = true;
      return { status: "wiped" };
    }
    return { status: "wrong" };
  }

  // The companion app's side.

  function busy(from: JadeHost): JadeReply<never> | null {
    if (!pluggedInto(from)) {
      return { error: JADE_ERRORS.disconnected, ok: false };
    }
    return pending.value ? { error: JADE_ERRORS.busy, ok: false } : null;
  }

  function wait(task: Exclude<HostTask, SignTask>): Promise<JadeReply<true>> {
    const refused = busy(task.host);
    if (refused) {
      return Promise.resolve(refused);
    }
    // oxlint-disable-next-line promise/avoid-new -- the reply comes when the user acts on the device.
    return new Promise((resolve) => {
      pending.value = { done: resolve, signs: false, task };
    });
  }

  function waitSigned(task: SignTask): Promise<JadeReply<Uint8Array>> {
    const refused = busy(task.host);
    if (refused) {
      return Promise.resolve(refused);
    }
    // oxlint-disable-next-line promise/avoid-new -- the reply comes when the user acts on the device.
    return new Promise((resolve) => {
      pending.value = { done: resolve, signs: true, task };
    });
  }

  function keyReply(): JadeReply<{ fingerprint: string; xpub: string }> {
    const current = session.value;
    return current
      ? {
          ok: true,
          value: { fingerprint: current.fingerprint, xpub: current.xpub },
        }
      : { error: JADE_ERRORS.abandoned, ok: false };
  }

  const host = {
    /**
     * Unlocks Jade (its PIN on the device, sent on to the PIN server by
     * the app) and returns its account key, as auth_user and get_xpub do.
     * An empty Jade asks to be set up first.
     */
    async unlock(
      from: JadeHost
    ): Promise<JadeReply<{ fingerprint: string; xpub: string }>> {
      const transport = link.value?.transport;
      if (pluggedInto(from) && transport && unlockedFor(transport)) {
        return keyReply();
      }
      const reply = await wait({ host: from, kind: "unlock" });
      return reply.ok ? keyReply() : reply;
    },

    /** Has Jade review a PSBT and sign it once the user confirms. */
    async sign(
      from: JadeHost,
      psbt: Uint8Array
    ): Promise<JadeReply<Uint8Array>> {
      const unlocked = await host.unlock(from);
      const current = session.value;
      if (!unlocked.ok || !current) {
        return unlocked.ok
          ? { error: JADE_ERRORS.abandoned, ok: false }
          : unlocked;
      }
      const review = reviewPsbt(psbt, current.account, current.fingerprint);
      if (typeof review === "string") {
        return { error: JADE_ERRORS.invalidPsbt, ok: false };
      }
      return await waitSigned({
        fingerprint: current.fingerprint,
        host: from,
        kind: "sign",
        psbt,
        review,
      });
    },

    /**
     * Pairs over Bluetooth: Jade and the app show the same six digits,
     * and the user confirms on Jade. Then the link is up.
     */
    async pair(from: JadeHost, code: string): Promise<JadeReply<true>> {
      if (!discoverable.value) {
        return { error: JADE_ERRORS.disconnected, ok: false };
      }
      if (link.value?.host === from && link.value.transport === "bluetooth") {
        return { ok: true, value: true };
      }
      if (pending.value) {
        return { error: JADE_ERRORS.busy, ok: false };
      }
      // oxlint-disable-next-line promise/avoid-new -- the reply comes when the user acts on the device.
      const reply = await new Promise<JadeReply<true>>((resolve) => {
        pending.value = {
          done: resolve,
          signs: false,
          task: { code, host: from, kind: "pair" },
        };
      });
      if (reply.ok) {
        connect(from, "bluetooth");
      }
      return reply;
    },

    /** Shows one of the wallet's addresses on Jade for the user to compare. */
    async showAddress(
      from: JadeHost,
      chain: 0 | 1,
      index: number
    ): Promise<JadeReply<true>> {
      const unlocked = await host.unlock(from);
      if (!unlocked.ok) {
        return unlocked;
      }
      return await wait({ chain, host: from, index, kind: "address" });
    },
  };

  /**
   * The PIN server, reached through a companion app: over QR, the app
   * reads Jade's request and shows this reply. Only for this Jade.
   */
  function pinServer(request: PinRequest): PinReply | null {
    return request.serial === device.value.serial
      ? answerPin(request, device.value.serverKey)
      : null;
  }

  return {
    approve,
    begin,
    connect,
    device,
    disconnect,
    discoverable,
    host,
    initialised,
    link,
    lock,
    pending: computed(() => pending.value?.task ?? null),
    pinServer,
    pluggedInto,
    powerOff,
    powerOn,
    powered,
    refuse,
    session,
    setPin,
    signWithSession,
    tryPin,
    unlockedFor,
    wipe,
    wiped,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The one Jade Plus on the desk. */
export function useJade() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Jade could not start");
  }
  return instance;
}
