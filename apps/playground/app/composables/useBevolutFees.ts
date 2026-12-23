import { addressKind } from "@ipb/playground-backend/shared/address";
import { withdrawalFees } from "@ipb/playground-backend/shared/bank";

/** What withdrawing to an address costs now; null until it is known. */
export function useBevolutFees(address: () => string) {
  const fees = useFees();
  const { price } = useBevolutDay();
  return computed(() => {
    const kind = addressKind(address());
    const rate = fees.value?.estimates.medium;
    return kind && rate && price.value
      ? withdrawalFees(kind, rate, price.value)
      : null;
  });
}
