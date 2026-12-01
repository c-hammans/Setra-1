import assert from "node:assert/strict";
import test from "node:test";
import { streamAccountExport } from "./account-export-stream.ts";

const started = "2026-11-30T08:00:00.000Z";

test("a large export fetches pages on demand instead of filling the stream while the reader pauses", async () => {
  const rows = Array.from({ length: 1_205 }, (_, id) => ({ id, payload: "workout" }));
  const calls: (number | string | undefined)[] = [];
  const stream = streamAccountExport("athlete", started, [{
    key: "workouts",
    async fetchPage(after, limit) {
      calls.push(after);
      return rows.filter(row => after === undefined || row.id > Number(after)).slice(0, limit);
    },
  }]);
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let json = "";
  for (let i = 0; i < 3; i++) json += decoder.decode((await reader.read()).value);
  // Allow an eager producer to run; the paused reader should not cause a
  // second database request until the rest of the first page is consumed.
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [undefined]);
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    json += decoder.decode(chunk.value);
  }
  assert.deepEqual(calls, [undefined, 499, 999]);
  const result = JSON.parse(json);
  assert.equal(result.complete, true);
  assert.equal(result.accountId, "athlete");
  assert.deepEqual(result.data.workouts, rows);
});

test("a failed collection yields valid partial JSON and does not expose database details", async () => {
  const stream = streamAccountExport("athlete", started, [
    {
      key: "workouts",
      async fetchPage(after) {
        if (after !== undefined) throw new Error("private database diagnostic");
        return [{ id: "one" }];
      },
    },
    { key: "usage_days", cursor: "local_date", fetchPage: async () => [] },
  ], 1);
  const result = await new Response(stream).json();
  assert.equal(result.complete, false);
  assert.deepEqual(result.data, { workouts: [{ id: "one" }], usage_days: [] });
  assert.deepEqual(result.errors, [{ section: "workouts", message: "Export section failed" }]);
});

test("cancelling a download aborts the database page and does not fetch later collections", async () => {
  let pageSignal: AbortSignal | undefined;
  let startedPage!: () => void;
  const requested = new Promise<void>(resolve => { startedPage = resolve; });
  const reader = streamAccountExport("athlete", started, [
    {
      key: "workouts",
      fetchPage(_after, _limit, signal) {
        pageSignal = signal;
        startedPage();
        return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
      },
    },
    { key: "usage_days", async fetchPage() { assert.fail("cancelled export queried another collection"); } },
  ]).getReader();
  await reader.read();
  await reader.read();
  const pending = reader.read();
  await requested;
  await reader.cancel();
  assert.equal(pageSignal?.aborted, true);
  assert.equal((await pending).done, true);
});
