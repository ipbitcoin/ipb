import {
  createPowHasher,
  leadingZeroBits,
} from "@ipb/playground-backend/shared/pow";

/**
 * Proof-of-work off the main thread. One job at a time: "start" replaces
 * the current job, "stop" ends it. Hashes run in short chunks so a new
 * message is read between them, and found nonces stream back. With `once`,
 * the job ends at its first solution (the faucet); without it, it keeps
 * going (the miner).
 */

export type PowRequest =
  | {
      type: "start";
      job: number;
      challenge: string;
      bits: number;
      once: boolean;
    }
  | { type: "stop" };

export type PowResponse =
  | { type: "found"; job: number; nonce: number }
  | { type: "progress"; job: number; hashes: number };

const CHUNK = 4096;
const REPORT_MS = 500;
let current = 0;

function post(message: PowResponse) {
  postMessage(message);
}

function run(job: number, challenge: string, bits: number, once: boolean) {
  const hash = createPowHasher(challenge);
  // A random start keeps two tabs on the same address from finding the
  // same nonces.
  let nonce = Math.floor(Math.random() * 2 ** 40);
  let hashes = 0;
  let reportedAt = Date.now();

  function step() {
    if (job !== current) {
      return;
    }
    const end = nonce + CHUNK;
    for (; nonce < end; nonce += 1) {
      if (leadingZeroBits(hash(nonce)) >= bits) {
        post({ job, nonce, type: "found" });
        if (once) {
          current = 0;
          return;
        }
      }
    }
    hashes += CHUNK;
    const now = Date.now();
    if (now - reportedAt >= REPORT_MS) {
      post({ hashes, job, type: "progress" });
      hashes = 0;
      reportedAt = now;
    }
    setTimeout(step, 0);
  }

  step();
}

addEventListener("message", (event: MessageEvent<PowRequest>) => {
  const request = event.data;
  if (request.type === "stop") {
    current = 0;
    return;
  }
  current = request.job;
  run(request.job, request.challenge, request.bits, request.once);
});
