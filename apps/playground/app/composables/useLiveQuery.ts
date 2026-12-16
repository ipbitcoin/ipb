import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from "convex/server";

/**
 * A live Convex query: `data` follows the server as the result changes.
 * Returning null from `args` pauses the subscription. While new args load,
 * the previous result stays, so lists don't flash empty.
 */
export function useLiveQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: () => FunctionArgs<Query> | null
) {
  const convex = useConvexClient();
  const data = shallowRef<FunctionReturnType<Query>>();
  const error = shallowRef<Error>();
  let stop: (() => void) | undefined;

  watch(
    () => {
      const value = args();
      return value === null ? null : JSON.stringify(value);
    },
    () => {
      stop?.();
      stop = undefined;
      const value = args();
      if (value === null) {
        data.value = undefined;
        return;
      }
      stop = convex.onUpdate(
        query,
        value,
        (result) => {
          data.value = result;
          error.value = undefined;
        },
        (failure) => {
          error.value = failure;
        }
      );
    },
    { immediate: true }
  );

  onScopeDispose(() => stop?.());
  return { data, error };
}
