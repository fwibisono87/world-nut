import { HttpError, serviceUnavailable } from "./http";

const apiKey = process.env.LLM_API_KEY ?? "";
const baseUrl = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

export function isLlmConfigured(): boolean {
  return apiKey.trim().length > 0;
}

export function getLlmModel(): string {
  return model;
}

export function getLlmProviderHost(): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return "invalid provider URL";
  }
}

export async function chatComplete(opts: {
  system: string;
  user: string;
  json?: boolean;
  temperature?: number;
}): Promise<string> {
  if (!isLlmConfigured()) {
    serviceUnavailable("LLM is not configured. Set LLM_API_KEY.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: opts.temperature ?? 0.7,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new HttpError(504, "LLM request timed out");
    throw new HttpError(502, "LLM provider could not be reached");
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    throw new HttpError(502, `LLM provider rejected the request (${res.status})`);
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content ?? "";
  if (!content) {
    throw new HttpError(502, "LLM returned an empty response");
  }
  if (content.length > 1_000_000) throw new HttpError(502, "LLM response was too large");
  return content;
}
