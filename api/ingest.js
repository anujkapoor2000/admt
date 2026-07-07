import { requireAdmin } from "../src/http/requireAdmin.js";
import { runIngestAll } from "../src/ingestion/runIngest.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!requireAdmin(req, res)) return;

  const log = [];
  try {
    const results = await runIngestAll({ log: (msg) => log.push(msg) });
    const failed = results.filter((r) => r.status === "error");
    res.status(failed.length ? 207 : 200).json({ results, log });
  } catch (err) {
    console.error("[api/ingest] Failed:", err);
    res.status(500).json({ error: "Ingestion failed", detail: err.message, log });
  }
}
