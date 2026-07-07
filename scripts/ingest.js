import "dotenv/config";
import { SOURCES } from "../src/config/sources.js";
import { loadGithubRepoDocuments } from "../src/ingestion/githubSource.js";
import { chunkDocuments } from "../src/ingestion/chunk.js";
import { getVectorStore } from "../src/ingestion/vectorStore.js";

async function ingestGithubSource(source) {
  console.log(`[ingest] Loading ${source.owner}/${source.repo}@${source.ref}...`);
  const documents = await loadGithubRepoDocuments(source);
  console.log(`[ingest] Loaded ${documents.length} files. Chunking...`);
  const chunks = await chunkDocuments(documents);
  console.log(`[ingest] ${chunks.length} chunks. Embedding + storing in Neon...`);

  const vectorStore = await getVectorStore();
  await vectorStore.addDocuments(chunks);
  console.log(`[ingest] Done: ${source.id}`);
}

async function main() {
  for (const source of SOURCES) {
    if (source.type === "github") {
      await ingestGithubSource(source);
    } else {
      console.log(`[ingest] Skipping ${source.id} — '${source.type}' source not wired up yet`);
    }
  }
}

main().catch((err) => {
  console.error("[ingest] Failed:", err);
  process.exit(1);
});
