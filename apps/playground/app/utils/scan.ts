import { isValidAddress } from "@ipb/playground-backend/shared/address";
import { parsePaymentRequest } from "@ipb/playground-backend/shared/bip21";
import type { PaymentRequest } from "@ipb/playground-backend/shared/bip21";
import { base64, hex } from "@scure/base";
import { entropyToMnemonic, mnemonicToEntropy } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { Transaction } from "@scure/btc-signer";

import { accountFromUr, decodeUr, isUrText, psbtFromUr } from "./ur";
import type { AccountKey } from "./ur";

/** What a scanned QR code holds, once read. */
export type Scanned =
  | { kind: "psbt"; psbt: Uint8Array }
  | { kind: "account"; key: AccountKey }
  | { kind: "payment"; request: PaymentRequest }
  | { kind: "seed"; mnemonic: string }
  | { kind: "ur"; type: string; message: Uint8Array }
  | { kind: "text"; text: string };

function isPsbt(bytes: Uint8Array): boolean {
  try {
    Transaction.fromPSBT(bytes);
    return true;
  } catch {
    return false;
  }
}

/** A Standard SeedQR: four digits per word, each a BIP39 word index. */
function seedFromDigits(text: string): string | null {
  if (!/^\d+$/.test(text) || (text.length !== 48 && text.length !== 96)) {
    return null;
  }
  const words: string[] = [];
  for (let index = 0; index < text.length; index += 4) {
    const word = wordlist[Number(text.slice(index, index + 4))];
    if (!word) {
      return null;
    }
    words.push(word);
  }
  try {
    // Checks the checksum on the way through.
    mnemonicToEntropy(words.join(" "), wordlist);
  } catch {
    return null;
  }
  return words.join(" ");
}

/** A Standard SeedQR for seed words. */
export function seedQrDigits(mnemonic: string): string {
  // Round trip through entropy so only valid seeds make a code.
  const words = entropyToMnemonic(
    mnemonicToEntropy(mnemonic, wordlist),
    wordlist
  ).split(" ");
  return words
    .map((word) => String(wordlist.indexOf(word)).padStart(4, "0"))
    .join("");
}

/** Reads the frames of a scanned QR code: one text, or UR parts. */
export function readScanned(parts: string[]): Scanned | null {
  const first = parts[0]?.trim() ?? "";
  if (!first) {
    return null;
  }
  if (isUrText(first)) {
    const ur = decodeUr(parts);
    if (!ur) {
      return null;
    }
    const psbt = psbtFromUr(ur);
    if (psbt && isPsbt(psbt)) {
      return { kind: "psbt", psbt };
    }
    const key = accountFromUr(ur);
    if (key) {
      return { key, kind: "account" };
    }
    return { kind: "ur", message: ur.message, type: ur.type };
  }
  const compact = first.replaceAll(/\s+/g, "");
  if (compact.startsWith("cHNidP8")) {
    try {
      const bytes = base64.decode(compact);
      if (isPsbt(bytes)) {
        return { kind: "psbt", psbt: bytes };
      }
    } catch {
      // Not base64 after all.
    }
  }
  if (/^70736274ff(?:[0-9a-f]{2})*$/i.test(compact)) {
    const bytes = hex.decode(compact.toLowerCase());
    if (isPsbt(bytes)) {
      return { kind: "psbt", psbt: bytes };
    }
  }
  const mnemonic = seedFromDigits(compact);
  if (mnemonic) {
    return { kind: "seed", mnemonic };
  }
  const request = parsePaymentRequest(first);
  if (isValidAddress(request.address)) {
    return { kind: "payment", request };
  }
  return { kind: "text", text: first };
}
