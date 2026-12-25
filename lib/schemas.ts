import { z } from "zod";

export const MAX_INPUT = 4000;

export const SCAM_TYPES = [
  "bank_impersonation", "delivery", "government_payout", "prize", "relative_in_trouble", "investment",
  "account_takeover", "job", "romance", "other", "none",
] as const;
export const TACTICS = [
  "urgency", "authority", "fear", "greed", "secrecy", "credential_request", "payment_request", "suspicious_link",
] as const;

export type ScamType = (typeof SCAM_TYPES)[number];
export type Tactic = (typeof TACTICS)[number];
export type Language = "uk" | "en";

export const llmAnalysisSchema = z.strictObject({
  language: z.enum(["uk", "en"]),
  scam_type: z.enum(SCAM_TYPES),
  llm_risk: z.number().min(0).max(100),
  red_flags: z.array(z.strictObject({ quote: z.string(), reason: z.string(), tactic: z.enum(TACTICS) })),
  safe_action: z.string().min(1),
  explanation_simple: z.string().min(1),
});
export type LlmAnalysis = z.infer<typeof llmAnalysisSchema>;
export type RedFlag = LlmAnalysis["red_flags"][number];

export const quizSchema = z.strictObject({
  items: z.array(z.strictObject({ text: z.string().min(1), is_scam: z.boolean(), explanation: z.string().min(1) })).length(3),
});
export type QuizItem = z.infer<typeof quizSchema>["items"][number];

export const analyzeRequestSchema = z.object({ text: z.string().trim().min(1).max(MAX_INPUT) });
export const quizRequestSchema = z.object({ scam_type: z.enum(SCAM_TYPES), language: z.enum(["uk", "en"]) });
