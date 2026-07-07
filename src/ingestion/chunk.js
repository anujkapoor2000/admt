import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

export async function chunkDocuments(documents, { chunkSize = 1500, chunkOverlap = 200 } = {}) {
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
  return splitter.splitDocuments(documents);
}
