const OpenAI = require("openai");

// OpenRouter implements the OpenAI API, so use the OpenAI client with
// OpenRouter's base URL. The project stores this value as OPENAI_API_KEY.
const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;

if (!apiKey) {
  throw new Error("OPENAI_API_KEY or OPENROUTER_API_KEY is missing from .env");
}

module.exports = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey,
  defaultHeaders: {
    "HTTP-Referer": "http://localhost:3000",
    "X-Title": "sece AI",
  },
});
