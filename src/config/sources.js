// Declarative list of data sources the ingestion pipeline pulls into the vector store.
// Add new sources here rather than hardcoding them into scripts/ingest.js.
export const SOURCES = [
  {
    type: "github",
    id: "gw-sdlc-accelerator",
    owner: "anujkapoor2000",
    repo: "gw-sdlc-accelerator",
    ref: "main",
  },

  // ams-estimator's Neon Postgres "opportunities" table (client scope, team mix, SLA,
  // active AI accelerators). Note: ams-estimator-db has no database of its own — it's
  // browser localStorage / Claude artifact storage only — so ams-estimator is the real
  // source of truth for saved engagements.
  {
    type: "postgres",
    id: "ams-estimator-opportunities",
    connectionEnvVar: "AMS_ESTIMATOR_DATABASE_URL",
    table: "opportunities",
  },

  // SharePoint source via Microsoft Graph — not wired up yet.
  // { type: "sharepoint", id: "ntt-gw-practice-site", siteUrl: process.env.SHAREPOINT_SITE_URL },
];
