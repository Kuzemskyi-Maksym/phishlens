import { describe, expect, it } from "vitest";
import reference from "@/ml/reference.json";
import { wordNgrams, classify } from "@/lib/ml/classifier";

describe("ML parity with scikit-learn", () => {
  it("has at least 20 reference messages", () => expect(reference.length).toBeGreaterThanOrEqual(20));

  it.each(reference)("matches Python within 1e-3: $text", ({ text, probability }) => {
    expect(Math.abs(classify(text).score - probability)).toBeLessThan(1e-3);
  });

  it("pads words and counts short ones once, like char_wb", () => {
    expect(wordNgrams("hi", [2, 5])).toEqual([" h", "hi", "i ", " hi", "hi ", " hi "]);
  });

  it("names the words that raised the risk", () => {
    const { topWords } = classify("Вашу картку заблоковано, терміново введіть CVV");
    expect(topWords.map((w) => w.word)).toContain("картку");
    expect(topWords.every((w) => w.impact > 0)).toBe(true);
  });
});
