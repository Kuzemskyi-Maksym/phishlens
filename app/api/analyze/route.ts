import { analyzeMessage } from "@/lib/analyze";
import { allowRequest, clientIp } from "@/lib/rate-limit";
import { analyzeRequestSchema } from "@/lib/schemas";

export const maxDuration = 30;

export async function POST(request: Request) {
  if (!allowRequest(`analyze:${clientIp(request)}`)) return Response.json({ error: "rate_limited" }, { status: 429 });
  const body = analyzeRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid_input" }, { status: 400 });
  return Response.json(await analyzeMessage(body.data.text), { headers: { "Cache-Control": "no-store" } });
}
