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

  // Postgres source (e.g. ams-estimator-db engagements) — not wired up yet.
  // { type: "postgres", id: "ams-estimator-db", connectionEnvVar: "AMS_ESTIMATOR_DATABASE_URL", table: "engagements" },

  // SharePoint source via Microsoft Graph — not wired up yet.
  // { type: "sharepoint", id: "ntt-gw-practice-site", siteUrl: process.env.SHAREPOINT_SITE_URL },
];
