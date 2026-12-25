import { describe, expect, it } from "vitest";
import { fuse, verdictFor } from "@/lib/fusion";

describe("risk fusion", () => {
  it("applies 0.35 / 0.25 / 0.40", () => {
    const r = fuse({ ml: 80, url: 40, llm: 60 });
    expect(r.score).toBe(62);
    expect(r.contributions.map((c) => c.points)).toEqual([28, 10, 24]);
  });
  it("redistributes weight when the LLM is offline", () => {
    const r = fuse({ ml: 60, url: 0, llm: null });
    expect(r.score).toBe(35);
    expect(r.contributions.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1);
  });
  it("does not dilute the score when there are no links", () => expect(fuse({ ml: 80, url: null, llm: 90 }).score).toBe(85));
  it("works on ML alone", () => expect(fuse({ ml: 70, url: null, llm: null }).score).toBe(70));
  it.each([{ credentialRequest: true }, { bankLookalike: true }])("enforces a floor of 85: %o", (o) => {
    const r = fuse({ ml: 5, url: 5, llm: 0, ...o });
    expect(r).toMatchObject({ score: 85, verdict: "scam" });
    expect(r.weighted).toBeLessThan(10);
  });
  it("never lowers a higher score", () => expect(fuse({ ml: 100, url: 100, llm: 100, credentialRequest: true }).score).toBe(100));
  it("uses the documented thresholds", () => {
    expect([0, 29, 30, 64, 65, 100].map(verdictFor)).toEqual(["safe", "safe", "suspicious", "suspicious", "scam", "scam"]);
  });
});
