# gw-rag-service

**NTT DATA — Guidewire AMS Practice**

Retrieval-augmented generation service for the Guidewire AMS accelerators. Answers questions
grounded in the team's own internal data — source code repositories, project database, and
SharePoint documentation — instead of relying on the model's general pretrained knowledge.

---

## Why

Accelerators like `gw-tech-debt-radar` currently call Claude directly with whatever file content
is passed in. That works for single-file analysis, but can't answer questions that span the whole
codebase, past engagements, or internal process docs. This service adds a retrieval layer in
front of Claude so answers are grounded in real internal context, with citations back to source.

---

## Architecture

```
Sources                  Ingestion                     Storage              Serving
────────                 ─────────                     ───────              ───────
GitHub repos     ──┐                             ┌──► Neon Postgres   ──►  /api/query
 (gw-sdlc-          │                             │     + pgvector          (LangChain
  accelerator)       ├──► chunk (LangChain) ──► embed  extension           retrieval chain
Postgres data   ──┐  │     (RecursiveCharacter        (Voyage AI)          + ChatAnthropic)
 (not wired yet)   │  │      TextSplitter)
SharePoint docs ──┘  ┘
 (not wired yet)
```

- **Embeddings:** [Voyage AI](https://voyageai.com) — Anthropic's recommended embedding partner;
  Claude itself has no embeddings endpoint.
- **Vector store:** Neon Postgres with the `pgvector` extension (same Neon project family already
  used by `ams-estimator` / `ams-estimator-db`).
- **Generation:** Claude via `@langchain/anthropic`.
- **Retrieval:** LangChain.js `createRetrievalChain` (stuff-documents chain over the top-k
  matches).

## Stack

| Layer | Technology |
|-------|-----------|
| Ingestion / RAG | LangChain.js (`langchain`, `@langchain/anthropic`, `@langchain/community`) |
| Source loader | GitHub REST API via `@octokit/rest` (no local clone needed) |
| Embeddings | Voyage AI |
| Vector store | Neon Postgres + `pgvector` |
| Serving | Vercel Serverless Function (`api/query.js`) |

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
| `DATABASE_URL` | Neon Postgres connection string (pgvector-enabled) |
| `GITHUB_TOKEN` | Read access to source repos being ingested |

## Ingest a source

Sources are declared in `src/config/sources.js`. Currently wired up:

- **`gw-sdlc-accelerator`** (GitHub) — pulled via the GitHub REST API at ingest time using
  `GITHUB_TOKEN`, so this service does not need direct MCP/session access to that repo.

```bash
npm run ingest
```

This loads matching files (`.js .ts .gs .md .json .yml` etc., skipping `node_modules`/build
output), chunks them, embeds them with Voyage, and upserts into the `gw_rag_documents` table in
Neon (created automatically on first run).

## Query

```bash
curl -X POST http://localhost:3000/api/query \
  -H "Content-Type: application/json" \
  -d '{"question": "How does the SDLC accelerator handle release risk scoring?"}'
```

Response includes `answer` plus `sources` (file paths / metadata for every chunk used).

Deploy with `vercel` the same way as the other accelerators in this practice.

---

## Roadmap — additional sources

Stubbed in `src/config/sources.js`, not implemented yet:

- **Postgres** (`ams-estimator-db` engagements table) — direct SQL read + row-level chunking.
- **SharePoint** — via Microsoft Graph API (requires an Azure AD app registration with
  `Sites.Read.All`); thinner support in LangChain.js than in Python LangChain, so this may end up
  as a small separate ingestion worker feeding the same Neon/pgvector store.

## Known issue

`@langchain/community` (used here for `PGVectorStore` and `VoyageEmbeddings`) is flagged
deprecated upstream in favor of narrower per-integration packages — see
[langchainjs-community#61](https://github.com/langchain-ai/langchainjs-community/issues/61). It
still installs and runs on the current v1 line; revisit before this goes to production.

## NTT DATA — Guidewire AMS Accelerators 2025
