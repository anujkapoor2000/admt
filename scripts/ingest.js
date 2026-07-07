import "dotenv/config";
import { SOURCES } from "../src/config/sources.js";
import { loadGithubRepoDocuments } from "../src/ingestion/githubSource.js";
import { loadPostgresDocuments } from "../src/ingestion/postgresSource.js";
import { loadSharePointDocuments } from "../src/ingestion/sharepointSource.js";
import { chunkDocuments } from "../src/ingestion/chunk.js";
import { getVectorStore } from "../src/ingestion/vectorStore.js";

async function ingestDocuments(id, documents) {
  console.log(`[ingest] Loaded ${documents.length} document(s) for ${id}. Chunking...`);
  const chunks = await chunkDocuments(documents);
  console.log(`[ingest] ${chunks.length} chunks. Embedding + storing in Neon...`);

  const vectorStore = await getVectorStore();
  await vectorStore.addDocuments(chunks);
  console.log(`[ingest] Done: ${id}`);
}

async function main() {
  for (const source of SOURCES) {
    if (source.type === "github") {
      console.log(`[ingest] Loading ${source.owner}/${source.repo}@${source.ref}...`);
      await ingestDocuments(source.id, await loadGithubRepoDocuments(source));
    } else if (source.type === "postgres") {
      console.log(`[ingest] Loading table '${source.table}' via ${source.connectionEnvVar}...`);
      await ingestDocuments(source.id, await loadPostgresDocuments(source));
    } else if (source.type === "sharepoint") {
      console.log(`[ingest] Loading ${source.siteUrl}${source.folderPath || ""}...`);
      await ingestDocuments(source.id, await loadSharePointDocuments(source));
    } else {
      console.log(`[ingest] Skipping ${source.id} — '${source.type}' source not wired up yet`);
    }
  }
}

main().catch((err) => {
  console.error("[ingest] Failed:", err);
  process.exit(1);
});
