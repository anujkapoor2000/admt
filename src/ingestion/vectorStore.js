import pg from "pg";
import { PGVectorStore } from "@langchain/community/vectorstores/pgvector";
import { VoyageEmbeddings } from "@langchain/community/embeddings/voyage";

const { Pool } = pg;

// Neon Postgres + pgvector. Neon has the pgvector extension available; PGVectorStore
// creates the extension and table automatically on first initialize() if missing.
export async function getVectorStore() {
  const embeddings = new VoyageEmbeddings({
    apiKey: process.env.VOYAGE_API_KEY,
    modelName: "voyage-3",
  });

  return PGVectorStore.initialize(embeddings, {
    pool: new Pool({ connectionString: process.env.DATABASE_URL }),
    tableName: "gw_rag_documents",
    columns: {
      idColumnName: "id",
      vectorColumnName: "vector",
      contentColumnName: "content",
      metadataColumnName: "metadata",
    },
    distanceStrategy: "cosine",
  });
}
