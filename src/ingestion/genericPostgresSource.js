import pg from "pg";

const { Pool } = pg;
const SAFE_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const ROW_LIMIT = 500;

// Unlike postgresSource.js (which knows ams-estimator's specific "opportunities" schema),
// this reads an arbitrary table from an arbitrary Postgres/Neon connection string added
// through the admin UI. Columns are unknown ahead of time, so each row is serialized
// generically rather than mapped to specific fields.
export async function loadGenericPostgresDocuments({ connectionString, table, label }) {
  if (!connectionString) {
    throw new Error("connectionString is required");
  }
  if (!SAFE_IDENTIFIER.test(table)) {
    throw new Error(`Refusing to query unsafe table name: ${table}`);
  }

  const pool = new Pool({ connectionString });
  try {
    const { rows } = await pool.query(`SELECT * FROM "${table}" LIMIT ${ROW_LIMIT}`);

    return rows.map((row, i) => {
      const rowId = row.id ?? row.uuid ?? i;
      return {
        pageContent: formatRow(table, row),
        metadata: {
          source: `postgres:${label}/${table}/${rowId}`,
          label,
          table,
          rowId,
        },
      };
    });
  } finally {
    await pool.end();
  }
}

function formatRow(table, row) {
  const lines = Object.entries(row).map(([col, val]) => `${col}: ${formatValue(val)}`);
  return [`Table: ${table}`, ...lines].join("\n");
}

function formatValue(value) {
  if (value === null || value === undefined) return "n/a";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
