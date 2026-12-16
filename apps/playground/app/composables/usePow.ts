import type { PowRequest, PowResponse } from "~/workers/pow";

interface PowJob {
  challenge: string;
  bits: number;
  /** Stop at the first solution. */
  once: boolean;
  onFound: (nonce: number) => void;
}

/**
 * A proof-of-work worker owned by the calling component. `hashrate` is
 * hashes per second over the last report; the worker ends with the
 * component.
 */
export function usePow() {
  const running = ref(false);
  const hashrate = ref(0);
  let worker: Worker | undefined;
  let job = 0;
  let onFound: ((nonce: number) => void) | undefined;
  let once = false;
  let lastReport = 0;

  function ensureWorker(): Worker {
    if (!worker) {
      worker = new Worker(new URL("../workers/pow.ts", import.meta.url), {
        type: "module",
      });
      worker.addEventListener("message", (event: MessageEvent<PowResponse>) => {
        const message = event.data;
        if (message.job !== job) {
          return;
        }
        if (message.type === "found") {
          if (once) {
            running.value = false;
          }
          onFound?.(message.nonce);
          return;
        }
        const now = performance.now();
        const seconds = (now - lastReport) / 1000;
        lastReport = now;
        if (seconds > 0) {
          hashrate.value = Math.round(message.hashes / seconds);
        }
      });
    }
    return worker;
  }

  function send(request: PowRequest) {
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Worker's postMessage takes no origin.
    ensureWorker().postMessage(request);
  }

  function start(next: PowJob) {
    job += 1;
    onFound = next.onFound;
    once = next.once;
    lastReport = performance.now();
    running.value = true;
    send({
      bits: next.bits,
      challenge: next.challenge,
      job,
      once: next.once,
      type: "start",
    });
  }

  function stop() {
    job += 1;
    running.value = false;
    hashrate.value = 0;
    if (worker) {
      send({ type: "stop" });
    }
  }

  onScopeDispose(() => {
    worker?.terminate();
    worker = undefined;
  });

  return { hashrate, running, start, stop };
}
