import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { fetchAsset, streamAssets } from "../src/asset-stream.js";

const paths = Array.from({ length: 65 }, (_, i) => "item-" + i);

for (const [protocol, width] of [
  ["h2", 24],
  ["h3", 24],
  ["http/1.1", 6],
  ["", 6],
]) {
  test(
    "one read per asset and at most six decoders on " +
      (protocol || "unknown transports"),
    async () => {
      const gate = Promise.withResolvers();
      const reads = [],
        finished = [];
      let decoding = 0,
        peak = 0;
      const run = streamAssets(
        paths,
        protocol,
        async (path) => {
          reads.push(path);
          return "contents:" + path;
        },
        async (path, data) => {
          assert.equal(data, "contents:" + path);
          peak = Math.max(peak, ++decoding);
          await gate.promise;
          await tick();
          --decoding;
          finished.push(path);
        },
      );
      await tick();
      assert.equal(reads.length, width);
      assert.equal(decoding, 6);
      gate.resolve();
      await run;
      assert.equal(peak, 6);
      assert.deepEqual(reads, paths);
      assert.deepEqual(finished.sort(), paths.slice().sort());
    },
  );
}

test("retry one gateway failure, preserving the asset URL and cancellation signal", async (t) => {
  const { signal } = new AbortController();
  const asset = "scout.glb?rev=test";
  const request = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, asset);
    assert.equal(init.signal, signal);
    const retry = init.cache === "reload";
    return new Response(null, { status: retry ? 504 : 503 });
  });
  assert.equal((await fetchAsset(asset, signal)).status, 504);
  assert.equal(request.mock.callCount(), 2);
});

test("permanent errors and server backoff are not retried automatically", async (t) => {
  const { signal } = new AbortController();
  const request = t.mock.method(globalThis, "fetch", async (url) =>
    url === "missing"
      ? new Response(null, { status: 404 })
      : new Response(null, { status: 503, headers: { "Retry-After": "60" } }),
  );
  assert.equal((await fetchAsset("missing", signal)).status, 404);
  assert.equal((await fetchAsset("busy", signal)).status, 503);
  assert.equal(request.mock.callCount(), 2);
});

test("aborting the stream during backoff prevents a second request", async (t) => {
  const controller = new AbortController();
  const request = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 502 }),
  );
  const pending = fetchAsset("sky", controller.signal);
  await tick();
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(request.mock.callCount(), 1);
});

test("a slow response never stalls unrelated models", async () => {
  const slow = Promise.withResolvers();
  const finished = [];
  const done = streamAssets(
    paths,
    "h2",
    (path) => (path === paths[0] ? slow.promise : path),
    async (path) => finished.push(path),
  );
  await tick();
  assert.equal(finished.length, paths.length - 1);
  assert.ok(!finished.includes(paths[0]));
  slow.resolve(paths[0]);
  await done;
  assert.equal(finished.at(-1), paths[0]);
});

test("failed downloads abort outstanding transfers and report the original asset", async () => {
  let requests = 0,
    decodeCount = 0,
    aborted = 0;
  const error = new Error("missing map");
  await assert.rejects(
    streamAssets(
      paths,
      "h2",
      async (path, signal) => {
        ++requests;
        if (path === paths[2]) throw error;
        await new Promise((_, reject) =>
          signal.addEventListener(
            "abort",
            () => {
              ++aborted;
              reject(signal.reason);
            },
            { once: true },
          ),
        );
      },
      async () => {
        decodeCount++;
      },
    ),
    error,
  );
  assert.equal(requests, 24);
  assert.equal(aborted, requests - 1);
  assert.equal(decodeCount, 0);
});

test("a bad decode never releases another waiting model into the scene", async () => {
  const gate = Promise.withResolvers();
  const decoded = [];
  const done = streamAssets(
    paths,
    "h2",
    async (path) => path,
    async (path) => {
      decoded.push(path);
      if (path === paths[0]) throw new Error("invalid model");
      await gate.promise;
    },
  );
  await assert.rejects(done, /invalid model/);
  gate.resolve();
  await tick();
  assert.deepEqual(decoded, paths.slice(0, 6));
});
