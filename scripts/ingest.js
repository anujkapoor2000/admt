import "dotenv/config";
import { runIngestAll } from "../src/ingestion/runIngest.js";

const results = await runIngestAll({ log: (msg) => console.log(`[ingest] ${msg}`) });

const failed = results.filter((r) => r.status === "error");
if (failed.length) {
  console.error(`[ingest] ${failed.length}/${results.length} source(s) failed`);
  process.exit(1);
}
console.log(`[ingest] All ${results.length} source(s) completed`);
