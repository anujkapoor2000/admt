import pg from "pg";

const { Pool } = pg;
const SAFE_TABLE_NAME = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

// Reads opportunity/engagement rows out of the ams-estimator Neon database — a distinct
// Postgres instance from the one used for the vector store (DATABASE_URL). Configure its
// connection string via connectionEnvVar (see src/config/sources.js).
export async function loadPostgresDocuments({ connectionEnvVar, table }) {
  const connectionString = process.env[connectionEnvVar];
  if (!connectionString) {
    throw new Error(`Missing env var ${connectionEnvVar} for Postgres source`);
  }
  if (!SAFE_TABLE_NAME.test(table)) {
    throw new Error(`Refusing to query unsafe table name: ${table}`);
  }

  const pool = new Pool({ connectionString });
  try {
    const { rows } = await pool.query(
      `SELECT id, name, client_name, client_city, status, updated_at, payload FROM ${table}`
    );

    return rows.map((row) => ({
      pageContent: formatOpportunity(row),
      metadata: {
        source: `postgres:${table}/${row.id}`,
        table,
        id: row.id,
        status: row.status,
        updatedAt: row.updated_at,
      },
    }));
  } finally {
    await pool.end();
  }
}

// payload is the JSONB blob the ams-estimator wizard saves — see
// ams-estimator/src/store/appData.js#defaultOpp for its shape. Serialized as-is;
// this does not recompute derived figures like TCV that the frontend calculates client-side.
function formatOpportunity(row) {
  const p = row.payload || {};
  const locationMix = p.ls
    ? Object.entries(p.ls).map(([loc, pct]) => `${loc}: ${pct}%`).join(", ")
    : "n/a";
  const activeAccelerators =
    (p.accelerators || []).filter((a) => a.active).map((a) => a.name).join(", ") || "none";

  return [
    `Opportunity: ${row.name} (id: ${row.id})`,
    `Client: ${row.client_name || p.client || "n/a"} — ${row.client_city || p.clientCity || "n/a"}, region: ${p.clientRegion || "n/a"}`,
    `Status: ${row.status} | Version: ${p.version || "n/a"} | Currency: ${p.currency || "n/a"}`,
    `Guidewire modules in scope: ${(p.mods || []).join(", ") || "n/a"}`,
    `Integrations: ${(p.intgs || []).join(", ") || "n/a"}`,
    `Coverage: ${p.covKey || "n/a"} | Contract length: ${p.totalYrs || "n/a"} years | Contingency: ${p.cont ?? "n/a"}%`,
    `Location mix: ${locationMix}`,
    `Active AI accelerators: ${activeAccelerators}`,
    `Last updated: ${row.updated_at}`,
  ].join("\n");
}
