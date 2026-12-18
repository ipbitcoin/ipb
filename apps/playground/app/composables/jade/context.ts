import type { JadeDevice } from "~/composables/usePlaygroundStore";
import type { HeaderButton } from "~/utils/jadeViews";

import type { JadeEngine } from "./engine";

/** A wallet made or restored on Jade, in memory until its PIN is set. */
export interface FreshWallet {
  mnemonic: string;
  passphrase: string;
  /** How it will meet its app, once chosen ("Select Connection"). */
  connection: "usb" | "bluetooth" | "qr" | null;
}

/** What Jade's flows work with. */
export interface JadeContext {
  ui: JadeEngine;
  jade: ReturnType<typeof useJade>;
  /** The device's flash and settings, in the playground store. */
  settings: () => JadeDevice;
  /** "Jade ABCDEF". */
  name: () => string;
  fresh: Ref<FreshWallet | null>;
  /** "Next Login Only": a passphrase prompt kept in memory. */
  askOnce: Ref<boolean>;
  /** What the playground explains next to the device. */
  hint: Ref<"restore" | "seedqr" | null>;
  /**
   * A SeedQR the user "drew", lying on the desk for the camera: the modules drawn (CompactSeedQR), and
   * the same seed as digits for the playground's cameras to read.
   */
  paper: Ref<{ mnemonic: string; digits: string; modules: boolean[][] } | null>;
  /** The camera, aimed at the other apps: their QR frames, or null on `=`. */
  camera: (label: string, helpUrl?: string) => Promise<string[] | null>;
  /** Shows an animated QR code until its exit button. */
  showQr: (options: {
    lines: string[];
    parts: string[];
    label: string;
    helpUrl: string;
    exit?: HeaderButton;
    xpub?: { wallet: string; path: string };
    /** Xpub export is always low density and slow. */
    fixed?: boolean;
    /** Called from Options when the density changes. */
    regenerate?: (fragment: number) => string[];
  }) => Promise<void>;
  /** A playground limit, said on the device. */
  unavailable: () => Promise<void>;
}

/** Bytes per QR frame for each density (QR versions 4, 6 and 9). */
export const DENSITY_BYTES = { high: 135, low: 24, medium: 65 } as const;

/** Milliseconds per frame for each speed. */
export const FRAME_MS = { high: 250, low: 650, medium: 400 } as const;

/** The interface name Jade puts in its PIN titles. */
export function interfaceName(source: "usb" | "bluetooth" | "qr"): string {
  if (source === "bluetooth") {
    return "BLE";
  }
  return source === "usb" ? "USB" : "QR";
}

/** The firmware version this simulator follows. */
export const FIRMWARE_VERSION = "1.0.42";
