import { z } from "zod";

export type Prompt = { system: string; user: string };
export type LlmCall = (prompt: Prompt, schema: object, name: string) => Promise<string>;
export type Provider = { name: "groq" | "gemini"; call: LlmCall };

const TIMEOUT_MS = 7000;

async function post(url: string, headers: Record<string, string>, body: object) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export function configuredProviders(env: Record<string, string | undefined> = process.env): Provider[] {
  const providers: Provider[] = [];
  const { GROQ_API_KEY, GEMINI_API_KEY } = env;
  if (GROQ_API_KEY)
    providers.push({
      name: "groq",
      call: async ({ system, user }, schema, name) => {
        const data = await post("https://api.groq.com/openai/v1/chat/completions", { Authorization: `Bearer ${GROQ_API_KEY}` }, {
          model: env.GROQ_MODEL || "openai/gpt-oss-120b",
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
          reasoning_effort: "low",
          temperature: 0.2,
          max_completion_tokens: 3000,
        });
        return data.choices?.[0]?.message?.content ?? "";
      },
    });
  if (GEMINI_API_KEY)
    providers.push({
      name: "gemini",
      call: async ({ system, user }, schema) => {
        const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
        const data = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": GEMINI_API_KEY }, {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: schema,
            // Keeps the fallback well inside the timeout.
            thinkingConfig: { thinkingLevel: "low" },
          },
        });
        const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
        return parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      },
    });
  return providers;
}

/** The strict JSON Schema subset both providers accept; zod still enforces lengths and ranges afterwards. */
function toProviderSchema(schema: z.ZodType): object {
  const drop = new Set(["$schema", "minimum", "maximum", "minLength", "minItems", "maxItems"]);
  return JSON.parse(JSON.stringify(z.toJSONSchema(schema), (key, value) => (drop.has(key) ? undefined : value)));
}

/**
 * Tries each provider in order. Invalid JSON earns one retry on the same provider;
 * network errors, timeouts and rate limits move straight on. Returns null when everything failed.
 */
export async function generateJson<T>(
  prompt: Prompt,
  schema: z.ZodType<T>,
  name: string,
  providers: Provider[] = configuredProviders(),
): Promise<{ data: T; provider: Provider["name"] } | null> {
  const jsonSchema = toProviderSchema(schema);
  const failures: string[] = [];
  for (const provider of providers) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let raw: string;
      try {
        raw = await provider.call(prompt, jsonSchema, name);
      } catch (error) {
        failures.push(`${provider.name}: ${error instanceof Error ? error.message : "unknown error"}`);
        break;
      }
      try {
        return { data: schema.parse(JSON.parse(raw)), provider: provider.name };
      } catch {
        failures.push(`${provider.name}: invalid JSON`);
      }
    }
  }
  // Status only: message contents must never reach the logs.
  if (failures.length) console.warn(`No LLM answer. ${failures.join("; ")}`);
  return null;
}
