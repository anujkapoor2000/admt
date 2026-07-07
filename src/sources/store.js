import pg from "pg";

const { Pool } = pg;
let pool;

// This service's own Neon DB (same DATABASE_URL as the vector store), used to persist
// sources added through the admin UI: GitHub repos, other Postgres DBs, uploaded files.
// config is safe to display (owner/repo/table/filename); secret (tokens, connection
// strings) is written but never read back by the listing API.
function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL not set");
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
}

async function ensureTable() {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS rag_sources (
      id         TEXT PRIMARY KEY,
      type       TEXT NOT NULL,
      label      TEXT NOT NULL,
      config     JSONB NOT NULL DEFAULT '{}',
      secret     JSONB,
      content    TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

export async function listSources() {
  await ensureTable();
  const { rows } = await getPool().query(
    `SELECT id, type, label, config, created_at FROM rag_sources ORDER BY created_at DESC`
  );
  return rows;
}

export async function addSource({ id, type, label, config = {}, secret = null, content = null }) {
  await ensureTable();
  await getPool().query(
    `INSERT INTO rag_sources (id, type, label, config, secret, content)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)`,
    [id, type, label, JSON.stringify(config), secret ? JSON.stringify(secret) : null, content]
  );
}

export async function deleteSource(id) {
  await ensureTable();
  await getPool().query(`DELETE FROM rag_sources WHERE id = $1`, [id]);
}

// Includes secret/content — for ingestion use only, never expose over the API.
export async function getAllSourcesWithSecrets() {
  await ensureTable();
  const { rows } = await getPool().query(`SELECT * FROM rag_sources ORDER BY created_at DESC`);
  return rows;
}
