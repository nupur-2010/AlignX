import { pipeline } from "@xenova/transformers";

let embedder = null;

const getEmbedder = async () => {
  if (!embedder) {
    embedder = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }
  return embedder;
};

const generateEmbedding = async (text) => {
  if (!text?.trim()) return [];
  try {
    const embed = await getEmbedder();
    const result = await embed(text.trim(), {
      pooling: "mean",
      normalize: true,
    });
    return Array.from(result.data);
  } catch (error) {
    console.error("Embedding generation failed:", error.message);
    return [];
  }
};

export { generateEmbedding };