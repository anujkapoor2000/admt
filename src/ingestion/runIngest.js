import { SOURCES as STATIC_SOURCES } from "../config/sources.js";
import { loadGithubRepoDocuments } from "./githubSource.js";
import { loadPostgresDocuments } from "./postgresSource.js";
import { loadSharePointDocuments } from "./sharepointSource.js";
import { loadGenericPostgresDocuments } from "./genericPostgresSource.js";
import { loadServiceNowDocuments } from "./servicenowSource.js";
import { chunkDocuments } from "./chunk.js";
import { getVectorStore } from "./vectorStore.js";
import { getAllSourcesWithSecrets } from "../sources/store.js";

async function embedAndStore(id, documents, log) {
  log(`Loaded ${documents.length} document(s) for ${id}. Chunking...`);
  const chunks = await chunkDocuments(documents);
  log(`${chunks.length} chunks for ${id}. Embedding + storing in Neon...`);
  const vectorStore = await getVectorStore();
  await vectorStore.addDocuments(chunks);
  log(`Done: ${id}`);
}

async function runOne(id, loadFn, log) {
  try {
    const documents = await loadFn();
    await embedAndStore(id, documents, log);
    return { id, status: "ok" };
  } catch (err) {
    log(`FAILED ${id}: ${err.message}`);
    return { id, status: "error", error: err.message };
  }
}

// Ingests every source declared in src/config/sources.js plus every source persisted
// via the admin UI (rag_sources table). Shared by scripts/ingest.js (CLI) and
// api/ingest.js (HTTP, admin-protected).
export async function runIngestAll({ log = () => {} } = {}) {
  const results = [];

  for (const source of STATIC_SOURCES) {
    if (source.type === "github") {
      log(`Loading ${source.owner}/${source.repo}@${source.ref}...`);
      results.push(await runOne(source.id, () => loadGithubRepoDocuments(source), log));
    } else if (source.type === "postgres") {
      log(`Loading table '${source.table}' via ${source.connectionEnvVar}...`);
      results.push(await runOne(source.id, () => loadPostgresDocuments(source), log));
    } else if (source.type === "sharepoint") {
      log(`Loading ${source.siteUrl}${source.folderPath || ""}...`);
      results.push(await runOne(source.id, () => loadSharePointDocuments(source), log));
    } else {
      log(`Skipping ${source.id} — '${source.type}' source not wired up yet`);
    }
  }

  const dynamicSources = await getAllSourcesWithSecrets();
  for (const source of dynamicSources) {
    if (source.type === "github") {
      log(`Loading ${source.config.owner}/${source.config.repo}@${source.config.ref} (${source.label})...`);
      results.push(
        await runOne(
          source.id,
          () => loadGithubRepoDocuments({ ...source.config, token: source.secret?.token }),
          log
        )
      );
    } else if (source.type === "postgres") {
      log(`Loading table '${source.config.table}' from '${source.label}'...`);
      results.push(
        await runOne(
          source.id,
          () =>
            loadGenericPostgresDocuments({
              connectionString: source.secret?.connectionString,
              table: source.config.table,
              label: source.label,
            }),
          log
        )
      );
    } else if (source.type === "sharepoint") {
      log(`Loading ${source.config.siteUrl}${source.config.folderPath || ""} (${source.label})...`);
      results.push(
        await runOne(
          source.id,
          () => loadSharePointDocuments({ ...source.config, label: source.label }),
          log
        )
      );
    } else if (source.type === "servicenow") {
      log(`Loading resolved incidents from '${source.label}'...`);
      results.push(
        await runOne(
          source.id,
          () =>
            loadServiceNowDocuments({
              instanceUrl: source.config.instanceUrl,
              query: source.config.query,
              username: source.secret?.username,
              password: source.secret?.password,
              label: source.label,
            }),
          log
        )
      );
    } else if (source.type === "file") {
      log(`Loading uploaded file '${source.config.filename}'...`);
      results.push(
        await runOne(
          source.id,
          () => [
            {
              pageContent: source.content,
              metadata: { source: `upload:${source.config.filename}`, filename: source.config.filename },
            },
          ],
          log
        )
      );
    } else {
      log(`Skipping ${source.id} — unknown persisted source type '${source.type}'`);
    }
  }

  return results;
}
