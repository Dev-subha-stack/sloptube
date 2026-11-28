/** Retry only read-only RPC transport failures; never replay a mutation. */
export function createReadRetryFetch(
  transport: typeof fetch,
  pause: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : null;
    const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
    const signal = init?.signal ?? request?.signal;
    if (method !== "GET") return transport(input, init);

    for (let attempt = 0; ; attempt++) {
      signal?.throwIfAborted();
      try {
        const response = await transport(input, init);
        if (attempt >= 2 || ![502, 503, 504].includes(response.status)) return response;
      } catch (error) {
        const networkFailure = error instanceof TypeError && /failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(error.message);
        if (signal?.aborted || !networkFailure || attempt >= 2) throw error;
      }
      await pause(300 * (attempt + 1));
    }
  };
}