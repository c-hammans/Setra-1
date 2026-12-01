import { paginateExportRows, type ExportRow } from "./export-pagination.ts";

export type ExportCollection = {
  key: string;
  cursor?: string;
  fetchPage: (after: string | number | undefined, limit: number, signal: AbortSignal) => Promise<ExportRow[]>;
};

export function streamAccountExport(
  accountId: string,
  startedAt: string,
  collections: readonly ExportCollection[],
  pageSize = 500,
): ReadableStream<Uint8Array> {
  const abort = new AbortController();
  const encoder = new TextEncoder();

  async function* chunks() {
    const errors: { section: string; message: string }[] = [];
    yield JSON.stringify({
      format: "setra-cloud-export-v2",
      accountId,
      exportStartedAt: startedAt,
      scope: "Cloud-synced Setra data only. Changes still waiting on this device are not included.",
      consistency: "Each collection is read in stable key order. Changes made during the export window may appear in either their before or after state.",
    }).slice(0, -1) + ',"data":{';

    for (const [index, collection] of collections.entries()) {
      if (abort.signal.aborted) return;
      yield `${index ? "," : ""}${JSON.stringify(collection.key)}:[`;
      let first = true;
      try {
        for await (const row of paginateExportRows(
          (after, limit) => collection.fetchPage(after, limit, abort.signal),
          pageSize,
          collection.cursor,
        )) {
          if (abort.signal.aborted) return;
          yield `${first ? "" : ","}${JSON.stringify(row)}`;
          first = false;
        }
      } catch {
        if (abort.signal.aborted) return;
        errors.push({ section: collection.key, message: "Export section failed" });
      }
      yield "]";
    }
    yield `},"exportFinishedAt":${JSON.stringify(new Date().toISOString())},"complete":${errors.length === 0},"errors":${JSON.stringify(errors)}}`;
  }

  const iterator = chunks();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const chunk = await iterator.next();
      if (abort.signal.aborted) return;
      if (chunk.done) controller.close();
      else controller.enqueue(encoder.encode(chunk.value));
    },
    async cancel() {
      abort.abort();
      await iterator.return(undefined);
    },
  }, { highWaterMark: 0 });
}
