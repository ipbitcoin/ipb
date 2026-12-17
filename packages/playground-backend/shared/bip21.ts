import { normalizeAddress } from "./address";
import { btcToSats, satsToBtc } from "./amount";

export interface PaymentRequest {
  address: string;
  amount?: number;
  label?: string;
  message?: string;
}

/** Reads a BIP21 URI or a bare address. Unknown parameters are ignored. */
export function parsePaymentRequest(input: string): PaymentRequest {
  const trimmed = input.trim();
  if (!/^bitcoin:/i.test(trimmed)) {
    return { address: normalizeAddress(trimmed) };
  }
  const [path = "", query = ""] = trimmed.slice("bitcoin:".length).split("?");
  const params = new URLSearchParams(query);
  const request: PaymentRequest = { address: normalizeAddress(path) };
  const amount = params.get("amount");
  const sats = amount ? btcToSats(amount) : null;
  if (sats !== null && sats > 0) {
    request.amount = sats;
  }
  const label = params.get("label");
  if (label) {
    request.label = label;
  }
  const message = params.get("message");
  if (message) {
    request.message = message;
  }
  return request;
}

export function buildPaymentUri(
  address: string,
  options: { amount?: number; label?: string } = {}
): string {
  const params = new URLSearchParams();
  if (options.amount) {
    params.set("amount", satsToBtc(options.amount));
  }
  if (options.label) {
    params.set("label", options.label);
  }
  const query = params.toString();
  return query ? `bitcoin:${address}?${query}` : `bitcoin:${address}`;
}
