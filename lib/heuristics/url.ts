import { domainToUnicode } from "node:url";
import brandsJson from "@/data/brands.json";
import shorteners from "@/data/shorteners.json";
import tlds from "@/data/tlds.json";

type Brand = { name: string; category: string; domains: string[]; keywords: string[] };
const brands = brandsJson as Brand[];

export type UrlFlag = { code: string; label_uk: string; label_en: string; weight: number };
export type UrlResult = {
  url: string;
  host: string;
  score: number;
  flags: UrlFlag[];
  trustedBrand?: string;
  lookalike?: { brand: string; category: string; realDomain: string };
};

const KNOWN_TLDS = new Set([...tlds.suspicious, ...tlds.common]);
const SHORTENERS = new Set<string>(shorteners);
const LURE_WORDS = /login|signin|verif|secure|update|unlock|confirm|bonus|viplata|vyplata|dopomoga|oplata|dostavka|refund/i;
const LOGIN_WORDS = /login|signin|verif|secure|account|bank|pay|oplata/i;

const LABEL = "[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?";
const URL_PATTERN = new RegExp(
  `https?://[^\\s<>"'«»]+|(?<![\\p{L}\\p{N}._-])(?:(?:${LABEL}\\.)+(?:xn--[a-z0-9-]+|\\p{L}{2,})|\\d{1,3}(?:\\.\\d{1,3}){3}(?=[:/]))(?::\\d+)?(?:[/?#][^\\s<>"'«»]*)?`,
  "giu",
);

// Characters that look like a Latin letter, mapped to that letter.
const CONFUSABLES: Record<string, string> = {
  а: "a", в: "b", с: "c", е: "e", һ: "h", н: "h", і: "i", ї: "i", ј: "j", к: "k", ӏ: "l", м: "m", о: "o", р: "p", ѕ: "s", т: "t", х: "x", у: "y",
  "0": "o", "1": "l", "3": "e", "5": "s",
};

function skeleton(text: string, digits = true): string {
  return [...text].map((c) => (/\d/.test(c) && !digits ? c : (CONFUSABLES[c] ?? c))).join("").replace(/rn/g, "m");
}

export function levenshtein(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

function parse(raw: string) {
  const scheme = /^(https?):\/\//i.exec(raw)?.[1].toLowerCase();
  const rest = scheme ? raw.slice(scheme.length + 3) : raw;
  const cut = rest.search(/[/?#]/);
  const authority = cut < 0 ? rest : rest.slice(0, cut);
  const hostPort = authority.slice(authority.lastIndexOf("@") + 1);
  const [, rawHost, port] = /^(.*?)(?::(\d+))?$/.exec(hostPort) ?? [];
  const asciiHost = (rawHost ?? "").toLowerCase().replace(/\.$/, "");
  const host = asciiHost.includes("xn--") ? domainToUnicode(asciiHost) || asciiHost : asciiHost;
  return { scheme, host, asciiHost, port, path: cut < 0 ? "" : rest.slice(cut), hasUserInfo: authority.includes("@") };
}

function splitDomain(host: string) {
  const labels = host.split(".");
  const suffixLength = tlds.multiPart.includes(labels.slice(-2).join(".")) ? 2 : 1;
  return {
    tld: labels.at(-1) ?? "",
    registrable: labels.slice(-suffixLength - 1).join("."),
    name: labels.at(-suffixLength - 1) ?? "",
    subdomains: labels.slice(0, -suffixLength - 1),
  };
}

const isUnder = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

function findLookalike(host: string): Brand | undefined {
  const { name, subdomains } = splitDomain(host);
  const labels = [name, ...subdomains];
  // Both readings, because "1" can stand for "l" while "privat24" contains a genuine digit.
  const variants = [...new Set(labels.flatMap((l) => [l, skeleton(l), skeleton(l, false)]))];
  const tokens = [...new Set(variants.flatMap((v) => [v, v.replaceAll("-", ""), ...v.split("-")]))];
  return brands.find((brand) =>
    brand.keywords.some((keyword) => {
      // Short names ("olx", "apple") only count as whole words: "pineapple.com" is not Apple.
      if (keyword.length < 6) return tokens.includes(keyword);
      const tolerance = keyword.length >= 8 ? 2 : 1;
      return tokens.some((t) => t.includes(keyword) || levenshtein(t, keyword) <= tolerance);
    }),
  );
}

export function extractUrls(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = match[0].replace(/[.,;:!?)\]}…]+$/u, "");
    const { host, asciiHost, scheme } = parse(url);
    if (!host) continue;
    const tld = asciiHost.split(".").at(-1) ?? "";
    // Without a scheme, require a real TLD so "грн.Дякую" or "file.txt" is not treated as a link.
    if (scheme || KNOWN_TLDS.has(tld) || tld.startsWith("xn--") || /^[\d.]+$/.test(host)) found.add(url);
  }
  return [...found];
}

export function analyzeUrl(url: string): UrlResult {
  const { scheme, host, asciiHost, port, path, hasUserInfo } = parse(url);
  const { tld, registrable, subdomains } = splitDomain(host);
  const flags: UrlFlag[] = [];
  const flag = (code: string, weight: number, label_uk: string, label_en: string) =>
    flags.push({ code, weight, label_uk, label_en });

  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  const trusted = brands.find((b) => b.domains.some((d) => isUnder(host, d)));
  const lookalike = isIp || trusted ? undefined : findLookalike(host);

  if (hasUserInfo) flag("userinfo", 0.6, "Символ @ приховує справжню адресу сайту", "An @ sign hides the real site address");
  if (port && port !== "80" && port !== "443") flag("port", 0.3, `Нестандартний порт ${port}`, `Unusual port ${port}`);
  if (scheme === "http" && LOGIN_WORDS.test(host + path))
    flag("insecure_login", 0.3, "Сторінка входу або оплати без захищеного https", "Login or payment page without https");

  if (!trusted) {
    if (isIp) flag("ip_address", 0.6, "Числова IP-адреса замість назви сайту", "A numeric IP address instead of a site name");
    if (lookalike)
      flag("lookalike", 0.75, `Імітує ${lookalike.name}, справжня адреса: ${lookalike.domains[0]}`, `Imitates ${lookalike.name}; the real site is ${lookalike.domains[0]}`);
    if (host.split(".").some((l) => /\p{Script=Cyrillic}/u.test(l) && /[a-z]/.test(l)))
      flag("mixed_script", 0.8, "В адресі змішані кирилиця й латиниця", "Mixes Cyrillic and Latin letters in the address");
    if (asciiHost.includes("xn--"))
      flag("punycode", 0.4, `Закодована адреса, насправді читається як ${host}`, `Encoded address that actually reads ${host}`);
    if (SHORTENERS.has(registrable)) flag("shortener", 0.4, "Скорочене посилання приховує, куди веде", "A shortened link hides where it goes");
    if (tlds.suspicious.includes(tld)) flag("suspicious_tld", 0.35, `Зона .${tld} часто трапляється в шахрайстві`, `.${tld} is common in scam links`);
    if (LURE_WORDS.test(host + path)) flag("lure_words", 0.25, "Слова-приманки в адресі (вхід, виплата, перевірка)", "Bait words in the address (login, verify, payout)");
    if (!isIp && subdomains.length >= 3) flag("many_subdomains", 0.25, "Забагато частин в адресі", "Too many parts in the address");
    if ((host.match(/-/g)?.length ?? 0) >= 3) flag("many_hyphens", 0.15, "Багато дефісів в адресі", "Many hyphens in the address");
    if (!isIp && (host.match(/\d/g)?.length ?? 0) >= 5) flag("many_digits", 0.15, "Багато цифр в адресі", "Many digits in the address");
  }

  // Noisy-OR: independent signals add up but never exceed 1.
  const score = 1 - flags.reduce((p, f) => p * (1 - f.weight), 1);
  return {
    url,
    host,
    score: Math.round(score * 1000) / 1000,
    flags,
    ...(trusted && { trustedBrand: trusted.name }),
    ...(lookalike && { lookalike: { brand: lookalike.name, category: lookalike.category, realDomain: lookalike.domains[0] } }),
  };
}

export const analyzeUrls = (text: string): UrlResult[] => extractUrls(text).slice(0, 20).map(analyzeUrl);
