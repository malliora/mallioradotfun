import dotenv from "dotenv";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";

dotenv.config();

const AI_GATEWAY_KEY = process.env.AI_GATEWAY_KEY;
const SUPERMEMORY_API_KEY = process.env.SUPERMEMORY_API_KEY!;
const gateway = createOpenAICompatible({
  name: "openai",
  apiKey: AI_GATEWAY_KEY,
  baseURL: "https://api.supermemory.ai/v3/https://ai-gateway.vercel.sh/v1",
  headers: {
    "x-supermemory-api-key": SUPERMEMORY_API_KEY,
    "x-sm-conversation-id": "test-conversation-id",
    "x-sm-user-id": "test-user-id",
  },
});

const response = await generateText({
  model: gateway("openai/gpt-4o"),
  prompt:
    "Hello, world! remember this conversation and use it to answer the following question: What is the capital of France?",
});

console.log("RESPONSE 1:", response.text);

const response2 = await generateText({
  model: gateway("openai/gpt-4o"),
  prompt: "What capital did i ask you to find?",
  headers: {
    "x-sm-conversation-id": "test-conversation-id",
    "x-sm-user-id": "test-user-id",
    "anthropic-beta": "interleaved-thinking-2025-05-14",
  },
  providerOptions: {
    anthropic: {
      thinking: { type: "enabled", budgetTokens: 15000 },
      sendReasoning: true,
    },
  },
});

console.log("RESPONSE 2:", response2.text);
