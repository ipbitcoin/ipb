/**
 * Uniform Resources (BCR-2020-005), the QR format hardware wallets and
 * Sparrow use for PSBTs and keys: CBOR (RFC 8949) in minimal bytewords
 * (BCR-2020-012) with a CRC32, split into numbered parts when one QR code
 * would be too dense. Parts here are the "pure" fragments of the fountain
 * code (sequence numbers 1 to n), which every UR decoder accepts.
 */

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

/**
 * Collects UR parts as they are scanned, in any order. `progress` runs
 * from 0 to 1; `result` is set once every fragment is in.
 */
export function createUrDecoder() {
  let type = "";
  let expected = 0;
  let length = 0;
  let checksum = 0;
  const fragments = new Map<number, Uint8Array>();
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
        count !== Number(total)
      ) {
        return false;
      }
      if (expected && (count !== expected || sum !== checksum)) {
        return false;
      }
      type = partType;
      expected = count;
      length = size;
      checksum = sum;
      // Mixed fragments (past the first n) need the fountain decoder;
      // the pure ones come round again in an animated QR.
      if (number <= count) {
        fragments.set(number, piece);
      }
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
const HARDENED = 0x80_00_00_00;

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

/** crypto-output: wpkh() around the account key. */
export function outputUr(key: AccountKey): Ur {
  return {
    message: cborEncode({
      tag: TAG_WPKH,
      value: { tag: TAG_HDKEY, value: hdkeyMap(key) },
    }),
    type: "crypto-output",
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
