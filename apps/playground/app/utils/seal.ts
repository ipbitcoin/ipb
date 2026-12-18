import { base64 } from "@scure/base";

/**
 * Seed words sealed with a secret: a wallet password in Sparrow, an app
 * PIN in the Blockstream App, a PIN (with its oracle's share) in Jade.
 * The key is stretched from the secret with PBKDF2 and encrypts with
 * AES-GCM, so nothing is kept in plain text and a wrong secret fails.
 */

export interface Seed {
  mnemonic: string;
  passphrase: string;
}

export interface SealedSeed {
  salt: string;
  iv: string;
  data: string;
}

const ROUNDS = 210_000;

async function stretch(secret: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return await crypto.subtle.deriveKey(
    { hash: "SHA-256", iterations: ROUNDS, name: "PBKDF2", salt },
    base,
    { length: 256, name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

function bytesOf(text: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(base64.decode(text));
}

export function isSealedSeed(value: unknown): value is SealedSeed {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "salt") === "string" &&
    typeof Reflect.get(value, "iv") === "string" &&
    typeof Reflect.get(value, "data") === "string"
  );
}

export async function sealSeed(
  seed: Seed,
  secret: string
): Promise<SealedSeed> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await stretch(secret, salt);
  const data = await crypto.subtle.encrypt(
    { iv, name: "AES-GCM" },
    key,
    new TextEncoder().encode(JSON.stringify(seed))
  );
  return {
    data: base64.encode(new Uint8Array(data)),
    iv: base64.encode(iv),
    salt: base64.encode(salt),
  };
}

/** The seed words, or null when the secret is wrong. */
export async function openSeed(
  sealed: SealedSeed,
  secret: string
): Promise<Seed | null> {
  try {
    const key = await stretch(secret, bytesOf(sealed.salt));
    const plain = await crypto.subtle.decrypt(
      { iv: bytesOf(sealed.iv), name: "AES-GCM" },
      key,
      bytesOf(sealed.data)
    );
    const parsed: unknown = JSON.parse(new TextDecoder().decode(plain));
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const mnemonic: unknown = Reflect.get(parsed, "mnemonic");
    const passphrase: unknown = Reflect.get(parsed, "passphrase");
    return typeof mnemonic === "string" && typeof passphrase === "string"
      ? { mnemonic, passphrase }
      : null;
  } catch {
    return null;
  }
}
