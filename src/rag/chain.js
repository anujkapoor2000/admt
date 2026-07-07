import { ChatAnthropic } from "@langchain/anthropic";
import { getVectorStore } from "../ingestion/vectorStore.js";

const SYSTEM_PROMPT = `You are an internal engineering assistant for the NTT DATA Guidewire AMS practice.
Answer ONLY using the retrieved context below, which comes from the team's internal source repositories,
project database and SharePoint documentation — not your general pretrained knowledge.
If the context doesn't contain the answer, say so explicitly rather than guessing.
Cite the source path (shown before each excerpt) for every claim you make.`;

export async function askQuestion(question, { k = 6 } = {}) {
  const vectorStore = await getVectorStore();
  const retriever = vectorStore.asRetriever({ k });
  const docs = await retriever.invoke(question);

  const context = docs
    .map((doc, i) => `[${i + 1}] ${doc.metadata.source}\n${doc.pageContent}`)
    .join("\n\n---\n\n");

  const llm = new ChatAnthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: "claude-sonnet-5",
    temperature: 0,
  });

  const response = await llm.invoke([
    { role: "system", content: `${SYSTEM_PROMPT}\n\nContext:\n${context}` },
    { role: "user", content: question },
  ]);

  return {
    answer: response.content,
    sources: docs.map((doc) => doc.metadata),
  };
}
