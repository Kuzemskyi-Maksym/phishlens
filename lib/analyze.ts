import { findCredentialRequest, findPromptInjection, guessScamType, detectLanguage, ruleAdvice, ruleFlags } from "@/lib/heuristics/text";
import { analyzeUrls, type UrlResult } from "@/lib/heuristics/url";
import { fuse, type FusionResult } from "@/lib/fusion";
import { analyzeWithLlm } from "@/lib/llm/analyze";
import type { Provider } from "@/lib/llm/provider";
import { classify, type WordInfluence } from "@/lib/ml/classifier";
import type { Language, RedFlag, ScamType } from "@/lib/schemas";

export type Analysis = FusionResult & {
  language: Language;
  scamType: ScamType;
  redFlags: RedFlag[];
  safeAction: string;
  explanation: string;
  topWords: WordInfluence[];
  urls: UrlResult[];
  llmProvider: Provider["name"] | null;
};

export async function analyzeMessage(text: string, providers?: Provider[]): Promise<Analysis> {
  const language = detectLanguage(text);
  const urls = analyzeUrls(text);
  // Links to official sites are already judged by the URL engine. To the classifier any "https://" looks
  // spammy (few genuine texts in its training data contain links), so it should not count them again.
  const ml = classify(urls.filter((u) => u.trustedBrand).reduce((t, u) => t.replaceAll(u.url, ""), text));
  const llm = await analyzeWithLlm(text, ml, urls, language, providers);

  const fusion = fuse({
    ml: ml.score * 100,
    url: urls.length ? Math.max(...urls.map((u) => u.score)) * 100 : null,
    llm: llm?.data.llm_risk ?? null,
    credentialRequest: Boolean(findCredentialRequest(text)),
    bankLookalike: urls.some((u) => u.lookalike?.category === "bank"),
    promptInjection: Boolean(findPromptInjection(text)),
  });

  const rules = fusion.verdict === "safe" ? [] : ruleFlags(text, language, urls);
  // If the LLM was talked into "none" but the rules disagree, the rules' explanation wins.
  const trustLlm = llm && !(fusion.verdict === "scam" && llm.data.llm_risk < 30);
  const scamType = trustLlm ? llm.data.scam_type : fusion.verdict === "safe" ? "none" : guessScamType(text);
  const advice = ruleAdvice(fusion.score, scamType, language);

  return {
    ...fusion,
    language,
    scamType,
    redFlags: trustLlm ? llm.data.red_flags : rules,
    safeAction: trustLlm ? llm.data.safe_action : advice.action,
    explanation: trustLlm ? llm.data.explanation_simple : advice.explanation,
    topWords: ml.topWords,
    urls,
    llmProvider: llm?.provider ?? null,
  };
}
