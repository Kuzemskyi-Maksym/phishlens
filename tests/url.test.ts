import { describe, expect, it } from "vitest";
import { analyzeUrl, analyzeUrls, extractUrls, levenshtein } from "@/lib/heuristics/url";

const codes = (url: string) => analyzeUrl(url).flags.map((f) => f.code);

describe("extractUrls", () => {
  it("finds full and bare links and trims punctuation", () => {
    expect(extractUrls("Дивись https://a.com/x?y=1, або (novaposhta-dostavka.top/pay). bit.ly/3xY!")).toEqual([
      "https://a.com/x?y=1", "novaposhta-dostavka.top/pay", "bit.ly/3xY",
    ]);
  });
  it("ignores sentences without spaces, prices, times and file names", () => {
    expect(extractUrls("Оплата 245.50 грн.Дякую о 10.30. Файл report.docx v1.2.3")).toEqual([]);
  });
  it("finds an IP address with a path", () => expect(extractUrls("go to 185.12.4.9/login")).toEqual(["185.12.4.9/login"]));
});

describe("suspicious links", () => {
  it.each([
    ["privat24-verify.xyz", ["lookalike", "suspicious_tld", "lure_words"]],
    ["novaposhta-dostavka.top", ["lookalike", "suspicious_tld"]],
    ["https://xn--pypal-4ve.com", ["punycode", "mixed_script", "lookalike"]],
    ["paypаl.com", ["mixed_script", "lookalike"]], // Cyrillic "а"
    ["http://paypa1-secure.com/verify", ["lookalike", "insecure_login", "lure_words"]],
    ["bit.ly/3abcd", ["shortener"]],
    ["http://185.12.4.9/login", ["ip_address", "insecure_login"]],
    ["https://privatbank.ua@evil.com/x", ["userinfo"]],
    ["https://example.com:8443/a", ["port"]],
    ["monobanc.com", ["lookalike"]],
    ["privatbank.ua.account.check.example.com", ["lookalike", "many_subdomains"]],
    ["diia-gov.click", ["lookalike", "suspicious_tld"]],
    ["arnazon.com", ["lookalike"]],
    ["olx-dostavka.live/pay", ["lookalike", "suspicious_tld"]],
    ["get-your-free-bonus-now.com", ["many_hyphens", "lure_words"]],
  ])("flags %s", (url, expected) => {
    expect(codes(url)).toEqual(expect.arrayContaining(expected));
    expect(analyzeUrl(url).score).toBeGreaterThan(0.25);
  });

  it("reports which bank is imitated", () => {
    expect(analyzeUrl("privat24-verify.xyz").lookalike).toEqual({ brand: "PrivatBank", category: "bank", realDomain: "privatbank.ua" });
  });
});

describe("legitimate links", () => {
  it.each([
    "privatbank.ua", "https://www.privat24.ua/login", "https://diia.gov.ua/services", "novaposhta.ua/tracking",
    "https://accounts.google.com/signin", "https://www.amazon.com/dp/B0", "https://github.com/vercel/next.js",
    "https://kpi.ua", "pineapple.com", "https://uk.wikipedia.org/wiki/Банк",
  ])("does not flag %s as dangerous", (url) => expect(analyzeUrl(url).score).toBeLessThan(0.3));

  it("gives official sites a zero score", () => {
    expect(analyzeUrl("privatbank.ua")).toMatchObject({ score: 0, flags: [], trustedBrand: "PrivatBank" });
  });
});

it("analyses every link in a message", () => expect(analyzeUrls("privatbank.ua або privat-bank.top")).toHaveLength(2));
it("computes edit distance", () => expect(levenshtein("kitten", "sitting")).toBe(3));
