# gw-rag-service

**NTT DATA — Guidewire AMS Practice**

Retrieval-augmented generation service for the Guidewire AMS accelerators. Answers questions
grounded in the team's own internal data — source code repositories, project databases, uploaded
files, SharePoint documentation, and resolved ServiceNow incidents — instead of relying on the
model's general pretrained knowledge. Ships with a small admin UI for adding new
repos/databases/SharePoint links/ServiceNow instances/files at runtime, without editing code.
Sources without a live connection yet fall back to demo content so the whole pipeline can be
shown end-to-end before real credentials exist.

---

## Why

Accelerators like `gw-tech-debt-radar` currently call Claude directly with whatever file content
is passed in. That works for single-file analysis, but can't answer questions that span the whole
codebase, past engagements, or internal process docs. This service adds a retrieval layer in
front of Claude so answers are grounded in real internal context, with citations back to source.

---

## Architecture

```
Sources                    Ingestion                     Storage              Serving
────────                   ─────────                     ───────              ───────
GitHub repos       ──┐                             ┌──► Neon Postgres   ──►  /api/query
 (gw-sdlc-             │                             │     + pgvector          (retriever +
  accelerator)          ├──► chunk (LangChain) ──► embed  extension           ChatAnthropic,
Postgres opportunities  │      RecursiveCharacter        (Voyage AI)          citing sources)
 (ams-estimator Neon) ──┤      TextSplitter)
SharePoint site/folder ─┘
 links (Graph API,
  docx/pdf/text)
```

- **Embeddings:** [Voyage AI](https://voyageai.com) — Anthropic's recommended embedding partner;
  Claude itself has no embeddings endpoint.
- **Vector store:** Neon Postgres with the `pgvector` extension — this service's own Neon project
  (`DATABASE_URL`), separate from `ams-estimator`'s Neon project it reads from.
- **Generation:** Claude via `@langchain/anthropic`.
- **Retrieval:** vector store retriever (`asRetriever`) + Claude, composed directly rather than
  through LangChain's legacy `chains/*` helpers, which were removed in LangChain.js v1.

## Stack

| Layer | Technology |
|-------|-----------|
| Ingestion / RAG | LangChain.js v1 (`@langchain/core`, `@langchain/anthropic`, `@langchain/community`, `@langchain/textsplitters`) |
| GitHub source loader | GitHub REST API via `@octokit/rest` (no local clone needed) |
| Postgres source loader | `pg`, direct read from ams-estimator's Neon `opportunities` table |
| SharePoint source loader | Microsoft Graph REST API (app-only auth) + `mammoth` (docx) / `pdf-parse` (pdf) |
| ServiceNow source loader | Table API (`/api/now/table/incident`, Basic Auth) — resolved/closed incidents |
| File upload handling | `formidable` (multipart) + shared `extractText.js` (text/docx/pdf) |
| Dynamic source persistence | `rag_sources` table in this service's own Neon project |
| Embeddings | Voyage AI |
| Vector store | Neon Postgres + `pgvector` |
| Serving | Vercel Serverless Functions (`api/*.js`) + a small Vite/React admin UI |

---

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

| Var | Purpose |
|-----|---------|
| `ANTHROPIC_API_KEY` | Claude generation calls |
| `VOYAGE_API_KEY` | Embedding calls |
| `DATABASE_URL` | This service's own Neon Postgres connection string (pgvector-enabled) |
| `GITHUB_TOKEN` | Read access to source repos being ingested |
| `AMS_ESTIMATOR_DATABASE_URL` | ams-estimator's Neon connection string (read-only access to `opportunities` is enough) |
| `SHAREPOINT_TENANT_ID` / `SHAREPOINT_CLIENT_ID` / `SHAREPOINT_CLIENT_SECRET` | Azure AD app-registration credentials, shared across every SharePoint link |
| `ADMIN_API_KEY` | Shared secret required by the admin UI and every source-management/upload/ingest-trigger endpoint |

### SharePoint app registration (one-time)

1. Azure Portal → **App registrations** → New registration (any name, e.g. `gw-rag-service`).
2. **API permissions** → Add → Microsoft Graph → **Application permissions** → `Sites.Read.All` →
   grant admin consent.
3. **Certificates & secrets** → New client secret → copy the value into
   `SHAREPOINT_CLIENT_SECRET`.
4. Copy the app's **Application (client) ID** and your **Directory (tenant) ID** into
   `SHAREPOINT_CLIENT_ID` / `SHAREPOINT_TENANT_ID`.

No per-site permission grant is needed beyond this — `Sites.Read.All` covers every site the app
is pointed at via `siteUrl`.

## Admin UI

```bash
npm run dev      # local dev, frontend only — see note below
npm run build    # production build (dist/), what Vercel deploys
```

A small React page for managing sources without touching code: add a GitHub repo, add a
database + table, upload files, trigger ingestion, and ask a question — all in one place.
Gated behind the `ADMIN_API_KEY` you set in `.env` (entered once, kept in `sessionStorage`, sent
as the `x-admin-key` header on every request).

> `vite dev` only serves the frontend — it doesn't run the `/api/*` serverless functions, so the
> UI's requests will fail locally unless you run it through `vercel dev` (or deploy to Vercel,
> where `vercel.json`'s rewrites wire `/api/*` up correctly).

### Dynamic sources vs. config-file sources

`src/config/sources.js` still holds the original three sources (`gw-sdlc-accelerator`,
`ams-estimator-opportunities`, and any SharePoint links) — edit that file and redeploy to change
them. Anything added through the admin UI (or the API directly) is **persisted separately**, in
a `rag_sources` table in this service's own Neon project, and merged in automatically by
`npm run ingest` / `POST /api/ingest`. Connection strings and tokens are written to that table
but never returned by `GET /api/sources` — only `id`, `type`, `label`, and `created_at` are.

A dynamically-added Postgres source is read generically (`SELECT * FROM "<table>" LIMIT 500`,
every column serialized as `column: value`) since its schema isn't known ahead of time — unlike
`ams-estimator-opportunities`, which has a hand-written formatter for its specific JSONB shape.

### Demo data fallback

SharePoint and ServiceNow sources can be added through the admin UI with **no real connection
at all** — a SharePoint link with no `SHAREPOINT_TENANT_ID/CLIENT_ID/CLIENT_SECRET` configured
on the server, or a ServiceNow instance added with just a label and nothing else. In both cases,
ingestion doesn't fail: it substitutes a small set of synthetic documents (five fake Guidewire
docs — PolicyCenter config guide, ClaimCenter FNOL runbook, etc. — and six fake resolved
incidents) so the full pipeline and admin UI can be demoed before real access exists. See
`src/ingestion/demoData.js` for the content.

This only triggers when the required config is **absent** — a source with real but broken
credentials still fails loudly rather than silently masking the error with demo content.
Every demo document is tagged `demo: true` in its metadata, `source` is prefixed `demo:`, and
its `pageContent` opens with `[DEMO DATA — ...]`; the admin UI's "Ask a question" panel renders
a **demo data** badge next to any citation sourced from it, so a demo answer is never mistaken
for one grounded in real data. Swap in real credentials and re-ingest to replace it.

### API (all admin-protected via `x-admin-key`, except `/api/query`)

| Endpoint | Purpose |
|----------|---------|
| `GET /api/sources` | List dynamic sources (secrets omitted) |
| `POST /api/sources` | Add a source. `{ type: "github", label, owner, repo, ref?, token? }` · `{ type: "postgres", label, connectionString, table }` · `{ type: "sharepoint", label, siteUrl, folderPath? }` · `{ type: "servicenow", label, instanceUrl?, username?, password?, query? }` (servicenow fields are all optional — omit them all to get demo incidents) |
| `DELETE /api/sources?id=` | Remove a dynamic source |
| `POST /api/upload` | Multipart file upload (field name `files`, multiple allowed); extracted text is stored as a `file`-type source |
| `POST /api/ingest` | Runs ingestion over every config-file source **and** every persisted dynamic source; returns per-source `results` + a `log` |

## Ingest a source

Sources are declared in `src/config/sources.js`. Currently wired up:

- **`gw-sdlc-accelerator`** (GitHub) — pulled via the GitHub REST API at ingest time using
  `GITHUB_TOKEN`, so this service does not need direct MCP/session access to that repo.
- **`ams-estimator-opportunities`** (Postgres) — reads every row of ams-estimator's `opportunities`
  table directly (client, scope, team mix, SLA, active AI accelerators — see
  `src/ingestion/postgresSource.js` for the exact fields pulled from the JSONB `payload` column).
  Note `ams-estimator-db` has no database of its own (browser localStorage / Claude artifact
  storage only), so `ams-estimator`'s Neon project is the real source of truth for saved
  engagements. This loader does **not** recompute derived figures like TCV that the frontend
  calculates client-side — it serializes the saved payload as-is.
- **SharePoint links** (one or more) — add an entry per site/folder link you want indexed:
  ```js
  { type: "sharepoint", id: "ntt-gw-practice-docs",
    siteUrl: "https://<tenant>.sharepoint.com/sites/<site-name>",
    folderPath: "/Shared Documents" }, // optional, defaults to the document library root
  ```
  Recurses the folder, downloads each file via Graph, and extracts text from `.md .txt .csv
  .json .yml .yaml` directly and from `.docx` / `.pdf` via `mammoth` / `pdf-parse`. Other formats
  (`.pptx`, `.xlsx`, images, etc.) are skipped, not fatal to the run. Files over 5MB are skipped.

Plus whatever's been added dynamically through the admin UI / API (see above) — GitHub repos,
other databases, or uploaded files.

```bash
npm run ingest
```

This loads all config-file **and** dynamic sources, chunks them (`RecursiveCharacterTextSplitter`),
embeds with Voyage, and upserts into the `gw_rag_documents` table in this service's own Neon
project (created automatically on first run). `POST /api/ingest` does the same over HTTP.

## Query

```bash
curl -X POST http://localhost:3000/api/query \
  -H "Content-Type: application/json" \
  -d '{"question": "How does the SDLC accelerator handle release risk scoring?"}'
```

Response includes `answer` plus `sources` (file paths / metadata for every chunk used).

Deploy with `vercel` the same way as the other accelerators in this practice.

### Vercel environment variables

Copy every variable from `.env.example` into the Vercel project under **Settings →
Environment Variables**. Enable them for **Production** (and Preview if you use preview
deploys).

`ADMIN_API_KEY` is required for the admin UI login. Without it, unlocking the UI returns
`ADMIN_API_KEY not configured on server`. Generate a strong secret, for example:

```bash
openssl rand -hex 32
```

Paste that value into Vercel as `ADMIN_API_KEY`, redeploy, then enter the **same** value on
the admin login screen.

---

## Roadmap

- All five source types (GitHub, Postgres, SharePoint, ServiceNow, file upload) are wired up,
  addable dynamically through the admin UI, each falling back to demo content where that makes
  sense (SharePoint, ServiceNow) rather than requiring real access up front. Remaining work is
  mostly operational: scheduling re-ingestion (cron / webhook-triggered) instead of a manual
  click/CLI run, and adding `.pptx` / `.xlsx` extraction to the SharePoint/upload loaders.
- ServiceNow only reads incidents (`sysparm_query=state=6^ORstate=7`, i.e. Resolved/Closed) — no
  support yet for other tables (problems, changes) or a custom query field in the UI (the loader
  accepts one, just not exposed as a form field).
- The admin UI has no per-source-type role separation — anyone with `ADMIN_API_KEY` can add or
  remove any source. Fine for a small team; revisit if this grows beyond that.

## Known issue

`@langchain/community` (used here for `PGVectorStore` and `VoyageEmbeddings`) is flagged
deprecated upstream in favor of narrower per-integration packages — see
[langchainjs-community#61](https://github.com/langchain-ai/langchainjs-community/issues/61). It
still installs and runs on the current v1 line; revisit before this goes to production.

## NTT DATA — Guidewire AMS Accelerators 2025
