import { askQuestion } from "../src/rag/chain.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { question } = req.body ?? {};
  if (!question || typeof question !== "string") {
    res.status(400).json({ error: "Missing 'question' string in request body" });
    return;
  }

  try {
    const result = await askQuestion(question);
    res.status(200).json(result);
  } catch (err) {
    console.error("[api/query] Failed:", err);
    res.status(500).json({ error: "Failed to answer question" });
  }
}
