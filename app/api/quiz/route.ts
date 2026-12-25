import { createQuiz } from "@/lib/llm/quiz";
import { allowRequest, clientIp } from "@/lib/rate-limit";
import { quizRequestSchema } from "@/lib/schemas";

export const maxDuration = 30;

export async function POST(request: Request) {
  if (!allowRequest(`quiz:${clientIp(request)}`, 10)) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = quizRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid_input" }, { status: 400 });
  return Response.json(await createQuiz(body.data.scam_type, body.data.language), { headers: { "Cache-Control": "no-store" } });
}
