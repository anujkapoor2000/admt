import fs from "node:fs/promises";
import crypto from "node:crypto";
import formidable from "formidable";
import { requireAdmin } from "../src/http/requireAdmin.js";
import { extractTextFromBuffer } from "../src/ingestion/extractText.js";
import { addSource } from "../src/sources/store.js";

const MAX_FILE_BYTES = 10_000_000;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!requireAdmin(req, res)) return;

  try {
    const form = formidable({ multiples: true, maxFileSize: MAX_FILE_BYTES });
    const [, files] = await form.parse(req);

    const uploaded = Object.values(files).flat().filter(Boolean);
    if (!uploaded.length) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    const results = [];
    for (const file of uploaded) {
      const buffer = await fs.readFile(file.filepath);
      const text = await extractTextFromBuffer(file.originalFilename, buffer);

      if (!text || !text.trim()) {
        results.push({ filename: file.originalFilename, status: "skipped", reason: "no extractable text" });
        continue;
      }

      const id = `file-${crypto.randomUUID().slice(0, 8)}`;
      await addSource({
        id,
        type: "file",
        label: file.originalFilename,
        config: { filename: file.originalFilename, contentType: file.mimetype },
        content: text,
      });
      results.push({ filename: file.originalFilename, status: "stored", id });
    }

    res.status(200).json({ results });
  } catch (err) {
    console.error("[api/upload] Failed:", err);
    res.status(500).json({ error: "Upload failed", detail: err.message });
  }
}
