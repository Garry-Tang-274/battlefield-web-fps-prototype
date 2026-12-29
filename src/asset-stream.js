// Keep successful downloads when a gateway drops one model or texture.
// A server-specified pause, a permanent error or a second failure goes
// straight to the existing manual reload screen.
export async function fetchAsset(url, signal) {
  const response = await fetch(url, { signal });
  if (
    ![502, 503, 504].includes(response.status) ||
    response.headers.has("Retry-After")
  )
    return response;
  await new Promise((resolve) => setTimeout(resolve, 750));
  signal.throwIfAborted();
  return fetch(url, { signal, cache: "reload" });
}

// Compressed downloads may overlap. Only six assets at a time can enter
// mesh or image decoding, regardless of connection speed or cache state.
const DECODERS = 6;
export async function streamAssets(paths, protocol, read, decode) {
  const requests = protocol === "h2" || protocol === "h3" ? 24 : DECODERS;
  const stop = new AbortController();
  const waiting = [];
  let next = 0,
    active = 0;
  async function worker() {
    while (next < paths.length && !stop.signal.aborted) {
      const path = paths[next++];
      let acquired = false;
      try {
        const data = await read(path, stop.signal);
        if (active < DECODERS) active++;
        else await new Promise((resolve) => waiting.push(resolve));
        acquired = true;
        if (!stop.signal.aborted) await decode(path, data);
      } catch (err) {
        // Preserve the first bad asset, not a sibling fetch's abort error.
        if (stop.signal.aborted) return;
        stop.abort();
        throw err;
      } finally {
        if (acquired) {
          // Hand off this decoder directly to the next complete response.
          if (waiting.length) waiting.shift()();
          else active--;
        }
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(requests, paths.length) }, worker),
  );
}
