/**
 * Uniform Resources (BCR-2020-005), the QR format hardware wallets and
 * Sparrow use for PSBTs and keys: CBOR (RFC 8949) in minimal bytewords
 * (BCR-2020-012) with a CRC32, split into numbered parts when one QR code
 * would be too dense. Parts made here are the "pure" fragments of the
 * fountain code (sequence numbers 1 to n), which every UR decoder accepts;
 * the decoder also takes the mixed ones real devices send after those.
 */

import { sha256 } from "@noble/hashes/sha2.js";

// CBOR: the subset the registry types need.

export interface CborTag {
  tag: number;
  value: CborValue;
}

export type CborValue =
  | number
  | string
  | boolean
  | Uint8Array
  | CborValue[]
  | Map<number | string, CborValue>
  | CborTag;

export function isCborTag(value: CborValue | undefined): value is CborTag {
  return (
    typeof value === "object" &&
    value !== null &&
    !(value instanceof Uint8Array) &&
    !(value instanceof Map) &&
    !Array.isArray(value)
  );
}

function head(major: number, length: number): number[] {
  const type = major * 32;
  if (length < 24) {
    return [type + length];
  }
  if (length < 0x1_00) {
    return [type + 24, length];
  }
  if (length < 0x1_00_00) {
    return [type + 25, Math.floor(length / 0x1_00), length % 0x1_00];
  }
  return [
    type + 26,
    Math.floor(length / 0x1_00_00_00) % 0x1_00,
    Math.floor(length / 0x1_00_00) % 0x1_00,
    Math.floor(length / 0x1_00) % 0x1_00,
    length % 0x1_00,
  ];
}

function encodeItem(value: CborValue, out: number[]) {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0 || value > 0xff_ff_ff_ff) {
      throw new Error("Only unsigned 32-bit integers are supported");
    }
    out.push(...head(0, value));
  } else if (typeof value === "boolean") {
    out.push(value ? 0xf5 : 0xf4);
  } else if (typeof value === "string") {
    const bytes = new TextEncoder().encode(value);
    out.push(...head(3, bytes.length), ...bytes);
  } else if (value instanceof Uint8Array) {
    out.push(...head(2, value.length), ...value);
  } else if (Array.isArray(value)) {
    out.push(...head(4, value.length));
    for (const item of value) {
      encodeItem(item, out);
    }
  } else if (value instanceof Map) {
    out.push(...head(5, value.size));
    for (const [key, item] of value) {
      encodeItem(key, out);
      encodeItem(item, out);
    }
  } else {
    out.push(...head(6, value.tag));
    encodeItem(value.value, out);
  }
}

export function cborEncode(value: CborValue): Uint8Array {
  const out: number[] = [];
  encodeItem(value, out);
  return new Uint8Array(out);
}

export function cborDecode(bytes: Uint8Array): CborValue {
  let at = 0;
  const byte = () => {
    const value = bytes[at];
    if (value === undefined) {
      throw new Error("Truncated CBOR");
    }
    at += 1;
    return value;
  };
  const argument = (info: number): number => {
    if (info < 24) {
      return info;
    }
    const size = { 24: 1, 25: 2, 26: 4 }[info];
    if (!size) {
      throw new Error("Unsupported CBOR length");
    }
    let value = 0;
    for (let index = 0; index < size; index += 1) {
      value = value * 0x1_00 + byte();
    }
    return value;
  };
  const item = (): CborValue => {
    const first = byte();
    const major = Math.floor(first / 32);
    const info = first % 32;
    if (major === 7) {
      if (info === 20 || info === 21) {
        return info === 21;
      }
      throw new Error("Unsupported CBOR value");
    }
    const length = argument(info);
    switch (major) {
      case 0: {
        return length;
      }
      case 2:
      case 3: {
        if (at + length > bytes.length) {
          throw new Error("Truncated CBOR");
        }
        const slice = bytes.slice(at, at + length);
        at += length;
        return major === 2 ? slice : new TextDecoder().decode(slice);
      }
      case 4: {
        return Array.from({ length }, () => item());
      }
      case 5: {
        const map = new Map<number | string, CborValue>();
        for (let index = 0; index < length; index += 1) {
          const key = item();
          if (typeof key !== "number" && typeof key !== "string") {
            throw new TypeError("Unsupported CBOR map key");
          }
          map.set(key, item());
        }
        return map;
      }
      case 6: {
        return { tag: length, value: item() };
      }
      default: {
        throw new Error("Unsupported CBOR type");
      }
    }
  };
  const value = item();
  if (at !== bytes.length) {
    throw new Error("Trailing CBOR bytes");
  }
  return value;
}

// CRC32 (ISO-HDLC), as bytewords and fountain parts check them.

/* oxlint-disable no-bitwise -- CRC32 is defined on bits. */

/** Bitwise results are signed 32-bit: back to 0 to 2^32 - 1. */
function unsigned(value: number): number {
  return value < 0 ? value + 0x1_00_00_00_00 : value;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xed_b8_83_20 ^ (value >>> 1) : value >>> 1;
  }
  return unsigned(value);
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xff_ff_ff_ff;
  for (const value of bytes) {
    crc = (CRC_TABLE[(crc ^ value) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return unsigned(crc ^ 0xff_ff_ff_ff);
}
/* oxlint-enable no-bitwise */

function uint32Bytes(value: number): number[] {
  return [
    Math.floor(value / 0x1_00_00_00) % 0x1_00,
    Math.floor(value / 0x1_00_00) % 0x1_00,
    Math.floor(value / 0x1_00) % 0x1_00,
    value % 0x1_00,
  ];
}

// Bytewords: 256 four-letter words, written as first and last letter.

const BYTEWORDS =
  "ableacidalsoapexaquaarchatomauntawayaxisbackbaldbarnbeltbetabiasbluebodybragbrewbulbbuzzcalmcashcatschefcityclawcodecolacookcostcruxcurlcuspcyandarkdatadaysdelidicedietdoordowndrawdropdrumdulldutyeacheasyechoedgeepicevenexamexiteyesfactfairfernfigsfilmfishfizzflapflewfluxfoxyfreefrogfuelfundgalagamegeargemsgiftgirlglowgoodgraygrimgurugushgyrohalfhanghardhawkheathelphighhillholyhopehornhutsicedideaidleinchinkyintoirisironitemjadejazzjoinjoltjowljudojugsjumpjunkjurykeepkenokeptkeyskickkilnkingkitekiwiknoblamblavalazyleaflegsliarlimplionlistlogoloudloveluaulucklungmainmanymathmazememomenumeowmildmintmissmonknailnavyneednewsnextnoonnotenumbobeyoboeomitonyxopenovalowlspaidpartpeckplaypluspoempoolposepuffpumapurrquadquizraceramprealredorichroadrockroofrubyruinrunsrustsafesagascarsetssilkskewslotsoapsolosongstubsurfswantacotasktaxitenttiedtimetinytoiltombtoystriptunatwinuglyundouniturgeuservastveryvetovialvibeviewvisavoidvowswallwandwarmwaspwavewaxywebswhatwhenwhizwolfworkyankyawnyellyogayurtzapszerozestzinczonezoom";

const MINIMAL = Array.from(
  { length: 256 },
  (_, index) => `${BYTEWORDS[index * 4]}${BYTEWORDS[index * 4 + 3]}`
);
const MINIMAL_INDEX = new Map(MINIMAL.map((word, index) => [word, index]));

function toBytewords(bytes: Uint8Array): string {
  const withCrc = [...bytes, ...uint32Bytes(crc32(bytes))];
  return withCrc.map((value) => MINIMAL[value]).join("");
}

function fromBytewords(text: string): Uint8Array {
  const lower = text.toLowerCase();
  if (lower.length % 2 !== 0 || lower.length < 10) {
    throw new Error("Invalid bytewords");
  }
  const values: number[] = [];
  for (let index = 0; index < lower.length; index += 2) {
    const value = MINIMAL_INDEX.get(lower.slice(index, index + 2));
    if (value === undefined) {
      throw new Error("Invalid byteword");
    }
    values.push(value);
  }
  const body = new Uint8Array(values.slice(0, -4));
  const expected = uint32Bytes(crc32(body));
  if (values.slice(-4).some((value, index) => value !== expected[index])) {
    throw new Error("Bad bytewords checksum");
  }
  return body;
}

// Parts: one UR, or n numbered fragments of it.

export interface Ur {
  type: string;
  /** The CBOR message. */
  message: Uint8Array;
}

/**
 * The QR strings for a UR, upper-case so a QR code can use its compact
 * alphanumeric mode. Messages longer than `fragment` bytes split into
 * equal fragments, the last one padded with zeros.
 */
export function encodeUr(ur: Ur, fragment = 120): string[] {
  const { message, type } = ur;
  if (message.length <= fragment) {
    return [`ur:${type}/${toBytewords(message)}`.toUpperCase()];
  }
  let count = Math.ceil(message.length / fragment);
  let size = Math.ceil(message.length / count);
  while (size > fragment) {
    count += 1;
    size = Math.ceil(message.length / count);
  }
  const checksum = crc32(message);
  return Array.from({ length: count }, (_, index) => {
    const piece = new Uint8Array(size);
    piece.set(message.slice(index * size, (index + 1) * size));
    const part = cborEncode([
      index + 1,
      count,
      message.length,
      checksum,
      piece,
    ]);
    return `ur:${type}/${index + 1}-${count}/${toBytewords(part)}`.toUpperCase();
  });
}

/** Whether a scanned text is a UR part at all. */
export function isUrText(text: string): boolean {
  return /^ur:[a-z0-9-]+\//i.test(text.trim());
}

// Fountain codes: past the first n parts, each part is the XOR of a few
// fragments, picked by a generator seeded with its number and the
// message's checksum. Encoders keep sending them, so a missed frame need
// not come round again.

/* oxlint-disable no-bitwise -- xoshiro256** works on 64-bit words. */
const UINT64 = (1n << 64n) - 1n;

function rotateLeft(value: bigint, by: bigint): bigint {
  return ((value << by) | (value >> (64n - by))) & UINT64;
}

/** xoshiro256**, seeded with SHA-256(seed): doubles in [0, 1). */
function xoshiro(seed: Uint8Array): () => number {
  const digest = sha256(seed);
  const word = (at: number) => {
    let value = 0n;
    for (let byte = 0; byte < 8; byte += 1) {
      value = (value << 8n) | BigInt(digest[at * 8 + byte] ?? 0);
    }
    return value;
  };
  let s0 = word(0);
  let s1 = word(1);
  let s2 = word(2);
  let s3 = word(3);
  return () => {
    const result = (rotateLeft((s1 * 5n) & UINT64, 7n) * 9n) & UINT64;
    const shifted = (s1 << 17n) & UINT64;
    s2 ^= s0;
    s3 ^= s1;
    s1 ^= s2;
    s0 ^= s3;
    s2 ^= shifted;
    s3 = rotateLeft(s3, 45n);
    return Number(result) / 2 ** 64;
  };
}

function xorInto(target: Uint8Array, other: Uint8Array) {
  for (let index = 0; index < target.length; index += 1) {
    target[index] = (target[index] ?? 0) ^ (other[index] ?? 0);
  }
}
/* oxlint-enable no-bitwise */

/** Vose's alias method: draws index i with weight `weights[i]`. */
function aliasSampler(weights: number[]): (random: () => number) => number {
  const count = weights.length;
  const sum = weights.reduce((total, weight) => total + weight, 0);
  const scaled = weights.map((weight) => (weight * count) / sum);
  const chance = Array.from({ length: count }, () => 1);
  const alias = Array.from({ length: count }, (_, index) => index);
  const small: number[] = [];
  const large: number[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    ((scaled[index] ?? 0) < 1 ? small : large).push(index);
  }
  for (;;) {
    const less = small.pop();
    const more = large.pop();
    if (less === undefined || more === undefined) {
      break;
    }
    chance[less] = scaled[less] ?? 0;
    alias[less] = more;
    const left = (scaled[more] ?? 0) + (scaled[less] ?? 0) - 1;
    scaled[more] = left;
    (left < 1 ? small : large).push(more);
  }
  return (random) => {
    const column = Math.floor(random() * count);
    return random() < (chance[column] ?? 1) ? column : (alias[column] ?? 0);
  };
}

/** The fragments (from 0) a part carries, as every UR encoder picks them. */
export function fountainIndexes(
  number: number,
  count: number,
  checksum: number
): number[] {
  if (number <= count) {
    return [number - 1];
  }
  const random = xoshiro(
    new Uint8Array([...uint32Bytes(number), ...uint32Bytes(checksum)])
  );
  const degree =
    aliasSampler(Array.from({ length: count }, (_, index) => 1 / (index + 1)))(
      random
    ) + 1;
  const remaining = Array.from({ length: count }, (_, index) => index);
  const picked: number[] = [];
  while (picked.length < degree && remaining.length > 0) {
    const [index] = remaining.splice(
      Math.floor(random() * remaining.length),
      1
    );
    if (index !== undefined) {
      picked.push(index);
    }
  }
  return picked;
}

/** Mixed parts kept while waiting for the fragments that unlock them. */
const MAX_MIXED = 500;

/**
 * Collects UR parts as they are scanned, in any order, pure or mixed.
 * `progress` runs from 0 to 1; `result` is set once every fragment is in.
 */
export function createUrDecoder() {
  let type = "";
  let expected = 0;
  let length = 0;
  let checksum = 0;
  let pieceLength = 0;
  /** Fragments known, by index from 0. */
  const fragments = new Map<number, Uint8Array>();
  /** Mixed parts not yet reduced to one fragment, by their indexes. */
  const mixed = new Map<string, { indexes: number[]; data: Uint8Array }>();
  let result: Ur | null = null;

  function finish() {
    const joined = new Uint8Array(
      [...fragments.keys()]
        .toSorted((a, b) => a - b)
        .flatMap((key) => [...(fragments.get(key) ?? [])])
    ).slice(0, length);
    if (crc32(joined) !== checksum) {
      throw new Error("UR checksum mismatch");
    }
    result = { message: joined, type };
  }

  /** XORs out the fragments already known; a part left with one is new. */
  function take(indexes: number[], data: Uint8Array) {
    const queue: { indexes: number[]; data: Uint8Array }[] = [
      { data: new Uint8Array(data), indexes },
    ];
    for (;;) {
      const part = queue.pop();
      if (!part) {
        break;
      }
      const unknown = part.indexes.filter((index) => {
        const known = fragments.get(index);
        if (known) {
          xorInto(part.data, known);
        }
        return !known;
      });
      const [only] = unknown;
      if (only === undefined) {
        continue;
      }
      if (unknown.length > 1) {
        const key = unknown.join(",");
        if (!mixed.has(key) && mixed.size < MAX_MIXED) {
          mixed.set(key, { data: part.data, indexes: unknown });
        }
        continue;
      }
      fragments.set(only, part.data);
      // The new fragment may unlock mixed parts waiting on it.
      for (const [key, waiting] of mixed) {
        if (waiting.indexes.includes(only)) {
          mixed.delete(key);
          queue.push(waiting);
        }
      }
    }
  }

  /** Takes one scanned part; false if it isn't one for this UR. */
  function receive(text: string): boolean {
    if (result) {
      return true;
    }
    const match = /^ur:([a-z0-9-]+)\/(?:(\d+)-(\d+)\/)?([a-z]+)$/.exec(
      text.trim().toLowerCase()
    );
    if (!match) {
      return false;
    }
    const [, partType = "", seq, total, words = ""] = match;
    if (type && partType !== type) {
      return false;
    }
    try {
      const body = fromBytewords(words);
      if (!seq || !total) {
        type = partType;
        result = { message: body, type };
        return true;
      }
      const decoded = cborDecode(body);
      if (!Array.isArray(decoded)) {
        return false;
      }
      const [number, count, size, sum, piece] = decoded;
      if (
        typeof number !== "number" ||
        typeof count !== "number" ||
        typeof size !== "number" ||
        typeof sum !== "number" ||
        !(piece instanceof Uint8Array) ||
        number !== Number(seq) ||
        count !== Number(total) ||
        number < 1 ||
        count < 1 ||
        piece.length === 0 ||
        size > count * piece.length
      ) {
        return false;
      }
      if (
        expected &&
        (count !== expected ||
          sum !== checksum ||
          size !== length ||
          piece.length !== pieceLength)
      ) {
        return false;
      }
      type = partType;
      expected = count;
      length = size;
      checksum = sum;
      pieceLength = piece.length;
      take(fountainIndexes(number, count, sum), piece);
      if (fragments.size === expected) {
        finish();
      }
      return true;
    } catch {
      return false;
    }
  }

  return {
    get progress() {
      if (result) {
        return 1;
      }
      return expected ? fragments.size / expected : 0;
    },
    receive,
    get result() {
      return result;
    },
  };
}

/** A whole UR from its parts, or null if they don't make one. */
export function decodeUr(parts: string[]): Ur | null {
  const decoder = createUrDecoder();
  for (const part of parts) {
    decoder.receive(part);
  }
  return decoder.result;
}

// Registry types: crypto-psbt, crypto-hdkey, crypto-output, crypto-account.

const TAG_HDKEY = 303;
const TAG_KEYPATH = 304;
const TAG_COIN_INFO = 305;
const TAG_WPKH = 404;
/** BIP32: indexes from here on are hardened (the ' in a path). */
export const HARDENED = 0x80_00_00_00;

/** m/84'/0'/0', the account a single-sig native segwit wallet exports. */
const NATIVE_SEGWIT_PATH = [84 + HARDENED, HARDENED, HARDENED];

/** Whether an exported key is the native segwit account, m/84'/0'/0'. */
export function isNativeSegwitAccount(key: AccountKey): boolean {
  return (
    key.path.length === NATIVE_SEGWIT_PATH.length &&
    key.path.every((index, at) => index === NATIVE_SEGWIT_PATH[at])
  );
}

export function psbtUr(psbt: Uint8Array): Ur {
  return { message: cborEncode(psbt), type: "crypto-psbt" };
}

/** The PSBT bytes in a crypto-psbt (or a plain bytes) UR. */
export function psbtFromUr(ur: Ur): Uint8Array | null {
  if (ur.type !== "crypto-psbt" && ur.type !== "bytes") {
    return null;
  }
  try {
    const value = cborDecode(ur.message);
    return value instanceof Uint8Array ? value : null;
  } catch {
    return null;
  }
}

/** An account key with where it comes from, as hardware wallets export it. */
export interface AccountKey {
  /** The master key's fingerprint, as 8 hex digits. */
  fingerprint: string;
  /** Path from the master key, e.g. [84 + 2^31, 2^31, 2^31]. */
  path: number[];
  publicKey: Uint8Array;
  chainCode: Uint8Array;
  parentFingerprint: number;
}

function keypath(components: number[], source?: number): CborTag {
  const map = new Map<number | string, CborValue>([
    [
      1,
      components.flatMap((index) => [
        index >= HARDENED ? index - HARDENED : index,
        index >= HARDENED,
      ]),
    ],
  ]);
  if (source !== undefined) {
    map.set(2, source);
  }
  map.set(3, components.length);
  return { tag: TAG_KEYPATH, value: map };
}

function hdkeyMap(key: AccountKey): Map<number | string, CborValue> {
  return new Map<number | string, CborValue>([
    [3, key.publicKey],
    [4, key.chainCode],
    [
      5,
      {
        tag: TAG_COIN_INFO,
        value: new Map<number | string, CborValue>([
          [1, 0],
          [2, 0],
        ]),
      },
    ],
    [6, keypath(key.path, Number.parseInt(key.fingerprint, 16))],
    [8, key.parentFingerprint],
  ]);
}

/** crypto-account: the master fingerprint and a wpkh output for the key. */
export function accountUr(key: AccountKey): Ur {
  return {
    message: cborEncode(
      new Map<number | string, CborValue>([
        [1, Number.parseInt(key.fingerprint, 16)],
        [
          2,
          [
            {
              tag: TAG_WPKH,
              value: { tag: TAG_HDKEY, value: hdkeyMap(key) },
            },
          ],
        ],
      ])
    ),
    type: "crypto-account",
  };
}

function readHdkey(
  value: CborValue | undefined,
  fallbackFingerprint?: number
): AccountKey | null {
  const map = isCborTag(value) && value.tag === TAG_HDKEY ? value.value : value;
  if (!(map instanceof Map)) {
    return null;
  }
  const publicKey = map.get(3);
  const chainCode = map.get(4);
  const origin = map.get(6);
  const parent = map.get(8);
  if (
    !(publicKey instanceof Uint8Array) ||
    publicKey.length !== 33 ||
    !(chainCode instanceof Uint8Array) ||
    chainCode.length !== 32 ||
    !isCborTag(origin) ||
    !(origin.value instanceof Map)
  ) {
    return null;
  }
  const components = origin.value.get(1);
  const source = origin.value.get(2) ?? fallbackFingerprint;
  if (!Array.isArray(components) || typeof source !== "number") {
    return null;
  }
  const path: number[] = [];
  for (let index = 0; index + 1 < components.length; index += 2) {
    const number = components[index];
    const hardened = components[index + 1];
    if (typeof number !== "number" || typeof hardened !== "boolean") {
      return null;
    }
    path.push(hardened ? number + HARDENED : number);
  }
  return {
    chainCode,
    fingerprint: source.toString(16).padStart(8, "0"),
    parentFingerprint: typeof parent === "number" ? parent : 0,
    path,
    publicKey,
  };
}

/**
 * The native segwit account key in a crypto-account, crypto-output or
 * crypto-hdkey UR; null for anything else, or another script type.
 */
export function accountFromUr(ur: Ur): AccountKey | null {
  let value: CborValue;
  try {
    value = cborDecode(ur.message);
  } catch {
    return null;
  }
  const wpkh = (item: CborValue | undefined, fingerprint?: number) =>
    isCborTag(item) && item.tag === TAG_WPKH
      ? readHdkey(item.value, fingerprint)
      : null;
  if (ur.type === "crypto-account" && value instanceof Map) {
    const master = value.get(1);
    const outputs = value.get(2);
    if (typeof master !== "number" || !Array.isArray(outputs)) {
      return null;
    }
    for (const output of outputs) {
      const key = wpkh(output, master);
      if (key) {
        return key;
      }
    }
    return null;
  }
  if (ur.type === "crypto-output") {
    return wpkh(value);
  }
  if (ur.type === "crypto-hdkey") {
    return readHdkey(value);
  }
  return null;
}
