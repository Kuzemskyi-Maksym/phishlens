/**
 * TypeScript port of scikit-learn's TfidfVectorizer(char_wb, sublinear_tf, l2) + LogisticRegression.
 * Parity with Python is enforced by tests/classifier.test.ts.
 */
import modelJson from "@/public/model/model.json";

type Model = { ngramRange: number[]; intercept: number; ngrams: string[]; idf: number[]; coef: number[] };
const model = modelJson as Model;
const vocabulary = new Map(model.ngrams.map((g, i) => [g, i]));

export type NgramInfluence = { ngram: string; impact: number };
export type MlResult = { score: number; topNgrams: NgramInfluence[] };

/** Same counting rules as sklearn's _char_wb_ngrams, by code point. */
export function charWbNgrams(text: string, [min, max] = model.ngramRange): string[] {
  const grams: string[] = [];
  for (const word of text.toLowerCase().split(/[\s\x1c-\x1f\x85]+/)) {
    if (!word) continue;
    const chars = [" ", ...word, " "];
    for (let n = min; n <= max; n++) {
      grams.push(chars.slice(0, n).join(""));
      for (let i = 1; i + n <= chars.length; i++) grams.push(chars.slice(i, i + n).join(""));
      if (n >= chars.length) break; // a word shorter than n is counted once
    }
  }
  return grams;
}

/** Drops n-grams that are fragments of a stronger one, so the explanation is not five slices of one word. */
function mostTelling(items: NgramInfluence[], limit = 6): NgramInfluence[] {
  const kept: NgramInfluence[] = [];
  for (const item of items.sort((a, b) => b.impact - a.impact)) {
    const ngram = item.ngram.trim();
    if ([...ngram].length < 3) continue;
    if (kept.some((k) => k.ngram.includes(ngram) || ngram.includes(k.ngram))) continue;
    kept.push({ ngram, impact: item.impact });
    if (kept.length === limit) break;
  }
  return kept;
}

export function classify(text: string): MlResult {
  const counts = new Map<number, number>();
  for (const gram of charWbNgrams(text)) {
    const index = vocabulary.get(gram);
    if (index !== undefined) counts.set(index, (counts.get(index) ?? 0) + 1);
  }
  const weights = [...counts].map(([i, tf]) => [i, (1 + Math.log(tf)) * model.idf[i]] as const);
  const norm = Math.hypot(...weights.map(([, w]) => w)) || 1;

  let logit = model.intercept;
  const influences: NgramInfluence[] = [];
  for (const [i, w] of weights) {
    const impact = (w / norm) * model.coef[i];
    logit += impact;
    if (impact > 0) influences.push({ ngram: model.ngrams[i], impact });
  }
  return { score: 1 / (1 + Math.exp(-logit)), topNgrams: mostTelling(influences) };
}
