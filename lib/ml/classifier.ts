/**
 * TypeScript port of scikit-learn's TfidfVectorizer(char_wb, sublinear_tf, l2) + LogisticRegression.
 * Parity with Python is enforced by tests/classifier.test.ts.
 */
import modelJson from "@/public/model/model.json";

type Model = { ngramRange: number[]; intercept: number; ngrams: string[]; idf: number[]; coef: number[] };
const model = modelJson as Model;
const vocabulary = new Map(model.ngrams.map((g, i) => [g, i]));

export type WordInfluence = { word: string; impact: number };
export type MlResult = { score: number; topWords: WordInfluence[] };

const splitWords = (text: string) => text.toLowerCase().split(/[\s\x1c-\x1f\x85]+/).filter(Boolean);

/** N-grams of one word, with the same counting rules as sklearn's _char_wb_ngrams, by code point. */
export function wordNgrams(word: string, [min, max] = model.ngramRange): string[] {
  const grams: string[] = [];
  const chars = [" ", ...word, " "];
  for (let n = min; n <= max; n++) {
    grams.push(chars.slice(0, n).join(""));
    for (let i = 1; i + n <= chars.length; i++) grams.push(chars.slice(i, i + n).join(""));
    if (n >= chars.length) break; // a word shorter than n is counted once
  }
  return grams;
}

export function classify(text: string): MlResult {
  const words = splitWords(text).map((word) => ({
    word,
    features: wordNgrams(word).flatMap((g) => vocabulary.get(g) ?? []),
  }));
  const counts = new Map<number, number>();
  for (const { features } of words) for (const i of features) counts.set(i, (counts.get(i) ?? 0) + 1);

  const weights = new Map([...counts].map(([i, tf]) => [i, (1 + Math.log(tf)) * model.idf[i]]));
  const norm = Math.hypot(...weights.values()) || 1;
  const impact = (i: number) => (weights.get(i)! / norm) * model.coef[i];
  let logit = model.intercept;
  for (const i of counts.keys()) logit += impact(i);

  // The model is linear, so its logit splits exactly between words: each word gets its share of every
  // n-gram it contains. Whole words explain the decision better than raw fragments such as "ртк".
  const byWord = new Map<string, number>();
  for (const { word, features } of words) {
    const label = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    const share = features.reduce((sum, i) => sum + impact(i) / counts.get(i)!, 0);
    if (label.length > 1) byWord.set(label, (byWord.get(label) ?? 0) + share);
  }
  const topWords = [...byWord]
    .map(([word, value]) => ({ word, impact: Math.round(value * 1000) / 1000 }))
    .filter((w) => w.impact > 0.05)
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 6);
  return { score: 1 / (1 + Math.exp(-logit)), topWords };
}
