import { describe, expect, it } from "vitest";
import reference from "@/ml/reference.json";
import { charWbNgrams, classify } from "@/lib/ml/classifier";

describe("ML parity with scikit-learn", () => {
  it("has at least 20 reference messages", () => expect(reference.length).toBeGreaterThanOrEqual(20));

  it.each(reference)("matches Python within 1e-3: $text", ({ text, probability }) => {
    expect(Math.abs(classify(text).score - probability)).toBeLessThan(1e-3);
  });

  it("pads words and counts short ones once, like char_wb", () => {
    expect(charWbNgrams("Hi", [2, 5])).toEqual([" h", "hi", "i ", " hi", "hi ", " hi "]);
  });

  it("explains a scam with readable n-grams", () => {
    const { topNgrams } = classify("Вашу картку заблоковано, терміново введіть CVV");
    expect(topNgrams.length).toBeGreaterThan(2);
    for (const { ngram, impact } of topNgrams) {
      expect(ngram.length).toBeGreaterThanOrEqual(3);
      expect(impact).toBeGreaterThan(0);
    }
  });
});
