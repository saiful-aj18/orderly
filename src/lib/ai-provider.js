import OpenAI from "openai";

export function getAIClient() {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error("AI_NOT_CONFIGURED");

  return new OpenAI({
    apiKey,
    baseURL: process.env.AI_BASE_URL || "https://api.groq.com/openai/v1",
    timeout: 20000,
    maxRetries: 1,
  });
}
