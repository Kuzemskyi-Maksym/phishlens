export type Component = "ml" | "url" | "llm";
export type Override = "credential_request" | "bank_lookalike" | "prompt_injection";
export type Verdict = "safe" | "suspicious" | "scam";

export type FusionInput = {
  /** 0–100 */
  ml: number;
  /** 0–100, or null when the message has no links */
  url: number | null;
  /** 0–100, or null when no LLM answered */
  llm: number | null;
  credentialRequest?: boolean;
  bankLookalike?: boolean;
  promptInjection?: boolean;
};
export type Contribution = { component: Component; score: number; weight: number; points: number };
export type FusionResult = {
  score: number;
  verdict: Verdict;
  weighted: number;
  contributions: Contribution[];
  overrides: Override[];
};

const WEIGHTS: Record<Component, number> = { ml: 0.35, url: 0.25, llm: 0.4 };
const FLOORS: Record<Override, number> = { credential_request: 85, bank_lookalike: 85, prompt_injection: 50 };

export const verdictFor = (score: number): Verdict => (score >= 65 ? "scam" : score >= 30 ? "suspicious" : "safe");

/** Weighted average over the components that produced evidence, then hard minimums. */
export function fuse(input: FusionInput): FusionResult {
  const available = (["ml", "url", "llm"] as const).flatMap((component) => {
    const score = input[component];
    return score === null ? [] : [{ component, score }];
  });
  const total = available.reduce((sum, a) => sum + WEIGHTS[a.component], 0);
  const contributions = available.map(({ component, score }) => {
    const weight = WEIGHTS[component] / total;
    return { component, score: Math.round(score), weight, points: Math.round(weight * score * 10) / 10 };
  });
  const weighted = Math.round(contributions.reduce((sum, c) => sum + c.weight * c.score, 0));

  const overrides: Override[] = [];
  if (input.credentialRequest) overrides.push("credential_request");
  if (input.bankLookalike) overrides.push("bank_lookalike");
  if (input.promptInjection) overrides.push("prompt_injection");
  const score = Math.max(weighted, ...overrides.map((o) => FLOORS[o]));
  return { score, verdict: verdictFor(score), weighted, contributions, overrides };
}
