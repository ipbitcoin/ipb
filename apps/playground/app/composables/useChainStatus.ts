import { api } from "@ipb/playground-backend/api";

function create() {
  return useLiveQuery(api.chain.status, () => ({}));
}

let instance: ReturnType<typeof create> | undefined;

/** The network's live status, one subscription shared by every app. */
export function useChainStatus() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Chain status could not start");
  }
  return instance.data;
}

function createFees() {
  return useLiveQuery(api.chain.fees, () => ({}));
}

let feesInstance: ReturnType<typeof createFees> | undefined;

/** Projected blocks and fee estimates, shared. */
export function useFees() {
  if (!feesInstance) {
    feesInstance = effectScope(true).run(createFees);
  }
  if (!feesInstance) {
    throw new Error("Fees could not start");
  }
  return feesInstance.data;
}
