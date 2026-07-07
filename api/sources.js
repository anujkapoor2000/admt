import crypto from "node:crypto";
import { requireAdmin } from "../src/http/requireAdmin.js";
import { listSources, addSource, deleteSource } from "../src/sources/store.js";

async function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => { data += chunk; });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  if (!requireAdmin(req, res)) return;

  try {
    if (req.method === "GET") {
      const sources = await listSources();
      return res.status(200).json({ sources });
    }

    if (req.method === "POST") {
      const body = await parseBody(req);
      const { type, label } = body;
      if (!type || !label) {
        return res.status(400).json({ error: "type and label are required" });
      }

      const id = `${type}-${crypto.randomUUID().slice(0, 8)}`;

      if (type === "github") {
        const { owner, repo, ref = "main", token } = body;
        if (!owner || !repo) {
          return res.status(400).json({ error: "owner and repo are required for a github source" });
        }
        await addSource({ id, type, label, config: { owner, repo, ref }, secret: token ? { token } : null });
      } else if (type === "postgres") {
        const { connectionString, table } = body;
        if (!connectionString || !table) {
          return res.status(400).json({ error: "connectionString and table are required for a postgres source" });
        }
        await addSource({ id, type, label, config: { table }, secret: { connectionString } });
      } else if (type === "sharepoint") {
        const { siteUrl, folderPath } = body;
        if (!siteUrl) {
          return res.status(400).json({ error: "siteUrl is required for a sharepoint source" });
        }
        await addSource({ id, type, label, config: { siteUrl, folderPath: folderPath || "" } });
      } else if (type === "servicenow") {
        // instanceUrl/username/password are all optional — if omitted, ingestion falls
        // back to demo incidents (see src/ingestion/servicenowSource.js) so this source
        // can be added and demoed before a real ServiceNow connection exists.
        const { instanceUrl, username, password, query } = body;
        await addSource({
          id,
          type,
          label,
          config: { instanceUrl: instanceUrl || null, query: query || null },
          secret: username || password ? { username, password } : null,
        });
      } else {
        return res.status(400).json({ error: `Unsupported source type: ${type}` });
      }

      return res.status(201).json({ id });
    }

    if (req.method === "DELETE") {
      const url = new URL(req.url, "http://localhost");
      const id = req.query?.id || url.searchParams.get("id");
      if (!id) return res.status(400).json({ error: "id is required" });
      await deleteSource(id);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("[api/sources] Failed:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
