/** A reconnection or an answer this quick goes by without a word. */
const PATIENCE_MS = 5000;

/**
 * Whether the server has been out of reach for a while: not connected, or
 * connected as far as anyone can tell but leaving a request unanswered.
 */
export function useOffline() {
  const convex = useConvexClient();
  const offline = ref(false);
  let lostAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function follow() {
    const state = convex.connectionState();
    lostAt = state.isWebSocketConnected ? null : (lostAt ?? Date.now());
    const since = lostAt ?? state.timeOfOldestInflightRequest?.getTime();
    const left =
      since === undefined ? Infinity : since + PATIENCE_MS - Date.now();
    offline.value = left <= 0;
    clearTimeout(timer);
    if (left > 0 && left < Infinity) {
      timer = setTimeout(follow, left);
    }
  }
  const stop = convex.subscribeToConnectionState(follow);
  follow();

  onScopeDispose(() => {
    clearTimeout(timer);
    stop();
  });
  return offline;
}
