import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { hex } from "@scure/base";

import type { JadeColour } from "~/composables/usePlaygroundStore";

import { cborDecode, cborEncode } from "./ur";
import type { CborValue, Ur } from "./ur";

/**
 * Jade Plus facts shared by its screens, its case and its companion
 * apps: the case colours, the firmware's highlight colour, and the QR PIN
 * exchange with the PIN server (the "blind oracle").
 */

/** The case colours, sampled from product photos (approximate). */
export const CASE_SWATCHES: Record<JadeColour, string> = {
  black: "#1c1c1d",
  green: "#1f4d3a",
  grey: "#4a4d52",
  rose: "#c99a8a",
  silver: "#d1d3ce",
};

/** The firmware's default highlight, "Jade Green". */
export const JADE_GREEN = "#008a63";

// QR PIN Unlock. Over USB or Bluetooth the companion app passes Jade's
// requests to the PIN server; with QR, it is the person who carries them:
// Jade shows a "jade-pin" code, the app reads it, asks the server, and
// shows the server's reply for Jade to read. Jade can only open its
// wallet with the PIN *and* the server's answer, and the server counts
// failed attempts. Here the "server" is simulated: the reply is a keyed
// hash of the request, with the key Jade's server share stands for.

const PIN_URL = "https://j8d.io";

/** Jade's side of a PIN server round trip. */
export interface PinRequest {
  /** Matches the reply to the request. */
  id: string;
  /** "set_pin" while setting a PIN up; "get_pin" to unlock. */
  action: "get_pin" | "set_pin";
  /** Jade's serial, so the server knows which share to use. */
  serial: string;
  /** A one-time key Jade made for this request, hex. */
  cke: string;
}

/** The PIN server's answer, carried back to Jade. */
export interface PinReply {
  id: string;
  /** The server's half of the key, for this request only, hex. */
  key: string;
}

function textAt(map: Map<number | string, CborValue>, key: string): string {
  const value = map.get(key);
  return typeof value === "string" ? value : "";
}

function mapAt(
  map: Map<number | string, CborValue> | null,
  key: string
): Map<number | string, CborValue> | null {
  const value = map?.get(key);
  return value instanceof Map ? value : null;
}

function decodeMap(
  message: Uint8Array
): Map<number | string, CborValue> | null {
  try {
    const value = cborDecode(message);
    return value instanceof Map ? value : null;
  } catch {
    return null;
  }
}

/** A new request, as Jade makes one after the PIN is entered. */
export function newPinRequest(
  serial: string,
  action: PinRequest["action"]
): PinRequest {
  return {
    action,
    cke: hex.encode(crypto.getRandomValues(new Uint8Array(33))),
    id: hex.encode(crypto.getRandomValues(new Uint8Array(4))),
    serial,
  };
}

/** The request as Jade shows it: an RPC message for the app to post. */
export function pinRequestUr(request: PinRequest): Ur {
  const data = new Map<string, CborValue>([
    ["cke", request.cke],
    ["serial", request.serial],
  ]);
  const params = new Map<string, CborValue>([
    ["data", data],
    ["method", "POST"],
    ["on-reply", "pin"],
    ["urls", [`${PIN_URL}/${request.action}`]],
  ]);
  return {
    message: cborEncode(
      new Map<string, CborValue>([
        ["id", request.id],
        ["method", "http_request"],
        ["params", params],
      ])
    ),
    type: "jade-pin",
  };
}

/** Reads Jade's request from a scanned "jade-pin" code. */
export function readPinRequest(ur: {
  type: string;
  message: Uint8Array;
}): PinRequest | null {
  if (ur.type !== "jade-pin") {
    return null;
  }
  const root = decodeMap(ur.message);
  const params = mapAt(root, "params");
  const data = mapAt(params, "data");
  const urls = params?.get("urls");
  const url = Array.isArray(urls) && typeof urls[0] === "string" ? urls[0] : "";
  const action = url.endsWith("/set_pin") ? "set_pin" : "get_pin";
  if (!root || !data || textAt(root, "method") !== "http_request") {
    return null;
  }
  const request = {
    action,
    cke: textAt(data, "cke"),
    id: textAt(root, "id"),
    serial: textAt(data, "serial"),
  } satisfies PinRequest;
  // cke is Jade's ephemeral public key: 33 bytes, in hex.
  return /^[0-9a-f]{66}$/i.test(request.cke) && request.id && request.serial
    ? request
    : null;
}

/** What the server answers: only it holds `serverKey`. */
export function answerPin(request: PinRequest, serverKey: string): PinReply {
  return {
    id: request.id,
    key: hex.encode(
      hmac(sha256, hex.decode(serverKey), hex.decode(request.cke))
    ),
  };
}

/** The server's reply as the app shows it, for Jade's camera. */
export function pinReplyUr(reply: PinReply): Ur {
  const data = new Map<string, CborValue>([["encrypted_key", reply.key]]);
  return {
    message: cborEncode(
      new Map<string, CborValue>([
        ["id", reply.id],
        ["method", "pin"],
        ["params", new Map<string, CborValue>([["data", data]])],
      ])
    ),
    type: "jade-pin",
  };
}

/** Reads the server's reply from a scanned "jade-pin" code. */
export function readPinReply(ur: {
  type: string;
  message: Uint8Array;
}): PinReply | null {
  if (ur.type !== "jade-pin") {
    return null;
  }
  const root = decodeMap(ur.message);
  const data = mapAt(mapAt(root, "params"), "data");
  if (!root || !data || textAt(root, "method") !== "pin") {
    return null;
  }
  const reply = { id: textAt(root, "id"), key: textAt(data, "encrypted_key") };
  return reply.id && reply.key ? reply : null;
}

/** Whether `reply` is the server's true answer to `request`. */
export function pinReplyMatches(
  request: PinRequest,
  reply: PinReply,
  serverKey: string
): boolean {
  return (
    reply.id === request.id && reply.key === answerPin(request, serverKey).key
  );
}
