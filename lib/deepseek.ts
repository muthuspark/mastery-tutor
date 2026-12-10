import "server-only";

import { z } from "zod";
import { agentTimeoutMs } from "./agent-timeout";
import { CodexError } from "./codex-errors";

type DeepSeekOptions = { model?: string; timeoutMs?: number; maxTokens?: number; reasoningEffort?: "none" | "low" | "high" | "max" };

const completionSchema = z.object({
  status: z.literal("completed"),
  output: z.array(z.object({
    type: z.string(),
    role: z.string().optional(),
    status: z.string().optional(),
    content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
  })),
});

function httpFailure(status: number) {
  if (status === 401 || status === 403) return new CodexError("failed", "DeepSeek authentication failed. Check DEEPSEEK_API_KEY and restart the server.", false);
  if (status === 402) return new CodexError("failed", "DeepSeek account balance is insufficient. Add funds before retrying.", false);
  if (status === 408 || status === 429 || status >= 500) return new CodexError("failed", "DeepSeek is temporarily unavailable. Try again.", true);
  return new CodexError("failed", "DeepSeek rejected the request. Check the model and server configuration.", false);
}

export async function runDeepSeekObject<T>(
  prompt: string,
  schema: z.ZodType<T>,
  options: DeepSeekOptions = {},
): Promise<T> {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key) throw new CodexError("not_found", "Configure DEEPSEEK_API_KEY on the server and restart to use DeepSeek API.", false);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? agentTimeoutMs("deepseek"));
  try {
    const response = await fetch("https://api.deepseek.com/responses", {
      method: "POST",
      redirect: "manual",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: options.model ?? "deepseek-flash",
        stream: false,
        text: { format: { type: "json_schema", name: "tutor_result", schema: z.toJSONSchema(schema) } },
        reasoning: { effort: options.reasoningEffort ?? "none" },
        max_output_tokens: options.maxTokens ?? 16384,
        input: [
          { role: "system", content: "Return the requested object using the supplied JSON schema." },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!response.ok) {
      // Never read or log upstream error bodies, which may echo credentials or prompts.
      await response.body?.cancel();
      throw httpFailure(response.status);
    }
    const envelope = completionSchema.parse(await response.json());
    const messages = envelope.output.filter((item) => item.type === "message" && item.role === "assistant" && item.status === "completed");
    const content = messages.length === 1 ? messages[0].content?.filter((item) => item.type === "output_text") : undefined;
    if (content?.length !== 1 || !content[0].text?.trim()) throw new CodexError("invalid_output", "DeepSeek returned invalid structured output.", true);
    const value: unknown = JSON.parse(content[0].text);
    try {
      return schema.parse(value);
    } catch (error) {
      // Keep validation diagnostics server-side so a bounded repair can target
      // the actual contract error without exposing the provider response.
      throw new CodexError("invalid_output", "DeepSeek returned invalid structured output.", true, { cause: error });
    }
  } catch (error) {
    if (controller.signal.aborted) throw new CodexError("timeout", "DeepSeek API timed out. Try again.", true);
    if (error instanceof CodexError) throw error;
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new CodexError("invalid_output", "DeepSeek returned invalid structured output.", true);
    }
    throw new CodexError("failed", "Could not reach DeepSeek API. Try again.", true);
  } finally {
    clearTimeout(timer);
  }
}
