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

  // SharePoint links via Microsoft Graph (app-only auth — see .env.example for the
  // SHAREPOINT_TENANT_ID / CLIENT_ID / CLIENT_SECRET this shares across all entries below).
  // Add one entry per site/folder link you want indexed; folderPath is optional and
  // defaults to the document library root.
  //
  // { type: "sharepoint", id: "ntt-gw-practice-docs", siteUrl: "https://<tenant>.sharepoint.com/sites/<site-name>", folderPath: "/Shared Documents" },
  // { type: "sharepoint", id: "ntt-gw-runbooks", siteUrl: "https://<tenant>.sharepoint.com/sites/<other-site>", folderPath: "/Shared Documents/Runbooks" },
];
