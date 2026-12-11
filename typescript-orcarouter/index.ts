import { createInterface } from "node:readline/promises";
import OpenAI from "openai";

const apiKey = process.env.ORCAROUTER_API_KEY;

if (!apiKey) {
  throw new Error("Укажи ORCAROUTER_API_KEY");
}

const client = new OpenAI({
  baseURL: "https://api.orcarouter.ai/v1",
  apiKey,
  maxRetries: 0
});

const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
const terminal = createInterface({ input: process.stdin, output: process.stdout });

try {
  while (true) {
    const message = (await terminal.question("Ты: ")).trim();
    if (!message) break;

    messages.push({ role: "user", content: message });

    const res = await client.chat.completions.create({
      model: "orcarouter/free",
      messages
    });

    const answer = res.choices[0]?.message.content || "Нет ответа";
    console.log("Модель:", answer);
    messages.push({ role: "assistant", content: answer });
  }
} catch (error) {
  console.error(error instanceof OpenAI.APIError && error.status === 429
    ? "Достигнут лимит запросов OrcaRouter"
    : "Не удалось получить ответ от OrcaRouter");
  process.exitCode = 1;
} finally {
  terminal.close();
}
