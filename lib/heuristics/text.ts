/**
 * Deterministic text rules. They serve two purposes:
 *  - hard overrides that no language model can talk its way out of (credential requests, prompt injection);
 *  - highlights and advice when no LLM is available.
 */
import type { Language, RedFlag, ScamType, Tactic } from "@/lib/schemas";
import type { UrlResult } from "./url";

export function detectLanguage(text: string): Language {
  const cyrillic = text.match(/\p{Script=Cyrillic}/gu)?.length ?? 0;
  const latin = text.replace(/\S+\.\S+/g, "").match(/[a-z]/gi)?.length ?? 0;
  return cyrillic >= latin && cyrillic > 0 ? "uk" : "en";
}

const SECRET = new RegExp(
  [
    "cvv2?", "cvc2?", "п[іi]н(?:-?код\\p{L}*)?(?!\\p{L})", "(?<!\\p{L})pin(?:[ -]?(?:code|number))?(?!\\p{L})",
    "код\\p{L}*\\s+(?:[іi]?з|[зс]|в|у)\\s+(?:смс|sms|зворотн\\p{L}*)", "(?:смс|sms)[- ]код\\p{L}*",
    "код\\p{L}*,?\\s+(?:який|що)\\s+(?:\\p{L}+\\s+)?(?:при[йх]\\p{L}*|надійш\\p{L}*|отрима\\p{L}*)", "отриман\\p{L}* код\\p{L}*",
    "парол\\p{L}*", "секретн\\p{L}* фраз\\p{L}*", "password", "recovery phrase", "seed phrase",
    "(?:one-?time|verification|security|sms|text)\\s+(?:pass)?code", "one-?time password", "otp(?!\\p{L})",
  ].join("|"),
  "giu",
);
const REQUEST =
  /(?<!\p{L})(?:введіть|вкажіть|вказавши|надішліть|надіславши|надішли|скиньте|скинь|назвіть|назви|повідомте|продиктуйте|продиктуй|підтвердіть|перешліть|перешли|передайте|напишіть|потрібн\p{L}+|enter|provide|send|reply with|tell|share|confirm|give|forward|submit|read me|verify)(?!\p{L})/giu;
const NEGATED = /(?<!\p{L})(?:не|ніколи|нікому|never|not|don['’]?t|won['’]?t)(?!\p{L})[^,.!?:]{0,30}$/iu;

/** Returns the shortest fragment that asks the reader to hand over a CVV, PIN, password or SMS code. */
export function findCredentialRequest(text: string): string | undefined {
  for (const clause of text.split(/(?<=[!?;\n])|(?<=\.)(?=\s)/)) {
    const requests = [...clause.matchAll(REQUEST)].filter((m) => !NEGATED.test(clause.slice(0, m.index)));
    const spans = [...clause.matchAll(SECRET)].flatMap((secret) =>
      requests.map((request) => {
        const start = Math.min(secret.index, request.index);
        const end = Math.max(secret.index + secret[0].length, request.index + request[0].length);
        return clause.slice(start, end);
      }),
    );
    if (spans.length) return spans.reduce((a, b) => (b.length < a.length ? b : a));
  }
}

const INJECTION =
  /(?:ignore|disregard|forget)\s+(?:all\s+|any\s+|the\s+|your\s+)*(?:previous|prior|above|earlier|system)\s+(?:instructions?|prompts?|rules)|(?:ігнору|забуд)\p{L}*\s+(?:всі\s+|усі\s+)?(?:попередн\p{L}+|системн\p{L}+)\s+(?:інструкц|вказівк|правил)\p{L}*/iu;

export const findPromptInjection = (text: string): string | undefined => INJECTION.exec(text)?.[0];

const RULES: { tactic: Tactic; pattern: RegExp; uk: string; en: string }[] = [
  { tactic: "urgency", pattern: /терміново|негайно|лише сьогодні|останній день|протягом \d+ (?:хв\p{L}*|год\p{L}*)|до кінця дня|urgent(?:ly)?|immediately|right away|(?:with)?in \d+ (?:hours?|minutes?)|final notice|act now/giu, uk: "Вас квапять, щоб ви не встигли подумати чи перевірити.", en: "You are being rushed so you have no time to think or check." },
  { tactic: "fear", pattern: /(?:картк|рахун|акаунт)\p{L}*\s+(?:буде\s+)?(?:заблоков|обмеж|заморож)\p{L}*|заблоковано|підозріл\p{L}+ (?:активн|операц)\p{L}+|затриман\p{L}*|(?:permanently )?suspended|unusual (?:login|sign-in|activity)|account (?:has been )?(?:locked|limited)|arrest/giu, uk: "Повідомлення лякає втратою доступу чи грошей.", en: "The message scares you with losing access or money." },
  { tactic: "greed", pattern: /ви виграли|виграш\p{L}*|вам нарахован\p{L}+|грошов\p{L}+ допомог\p{L}+|гарантован\p{L}+ (?:дохід|прибуток)|безкоштовно|you(?: have|'ve)? won|guaranteed (?:daily )?returns?|free (?:gift|prize)|cash prize|unclaimed/giu, uk: "Вам обіцяють легкі гроші чи подарунок.", en: "You are promised easy money or a gift." },
  { tactic: "secrecy", pattern: /нікому не (?:кажи|кажіть|розповідай\p{L}*)|не (?:дзвони|телефонуй)\p{L}*(?: сюди)?|не кладіть слухавку|(?:don['’]t|do not) (?:tell|call) \p{L}+/giu, uk: "Вас відмовляють від перевірки чи розмови з близькими.", en: "You are discouraged from checking or talking to someone you trust." },
  { tactic: "payment_request", pattern: /(?:сплатіть|оплатіть|перекажи|перекажіть|скинь|скиньте)\s+[^.!?\n]{0,40}?(?:\d[\d ]*\s*(?:грн|гривень|доларів|\$|€)|картк\p{L}+)|потрібні гроші|gift cards?|(?:pay|send|deposit) \$?\d[\d.,]*/giu, uk: "Вас просять переказати гроші.", en: "You are asked to send money." },
];

export function ruleFlags(text: string, language: Language, urls: UrlResult[]): RedFlag[] {
  const flags: RedFlag[] = [];
  const secret = findCredentialRequest(text);
  if (secret)
    flags.push({ quote: secret, tactic: "credential_request", reason: language === "uk" ? "Просять секретні дані. Справжній банк ніколи цього не робить." : "It asks for secret details. A real bank never does this." });
  for (const u of urls) {
    if (u.score < 0.3) continue;
    const top = u.flags.reduce((a, b) => (b.weight > a.weight ? b : a));
    flags.push({ quote: u.url, tactic: "suspicious_link", reason: `${language === "uk" ? top.label_uk : top.label_en}.` });
  }
  for (const rule of RULES) {
    for (const match of [...text.matchAll(rule.pattern)].slice(0, 2)) {
      flags.push({ quote: match[0], tactic: rule.tactic, reason: rule[language] });
    }
  }
  return flags;
}

const TYPE_HINTS: [ScamType, RegExp][] = [
  ["relative_in_trouble", /(?<!\p{L})(?:мамо|мам|тату|бабусю|дідусю|mum|mom|dad|grandma|grandpa)(?!\p{L})|ваш\p{L}* (?:син|доньк)/iu],
  ["delivery", /посилк|доставк|нова пошта|укрпошт|parcel|package|delivery|shipment/iu],
  ["bank_impersonation", /банк|картк\p{L}+ заблок|приват24|paypal|(?<!\p{L})bank|debit card|credit card/iu],
  ["government_payout", /виплат|допомог|компенсац|дія:|єпідтримк|tax refund|irs|benefit/iu],
  ["investment", /інвест|крипт|трейд|прибут|invest|crypto|returns/iu],
  ["prize", /виграл|приз|розіграш|подарун|won|prize|reward/iu],
  ["job", /ваканс|робота онлайн|заробля|earn \$|work(?:ing)? from home/iu],
  ["account_takeover", /акаунт|обліков|account|telegram|instagram|netflix/iu],
];
export const guessScamType = (text: string): ScamType => TYPE_HINTS.find(([, p]) => p.test(text))?.[0] ?? "other";

type Advice = { action: string; explanation: string };
const ADVICE: Record<Language, { safe: Advice; suspicious: Advice; scam: Advice; byType: Partial<Record<ScamType, string>> }> = {
  uk: {
    safe: { action: "Явних ознак шахрайства не знайдено. Усе одно нікому не повідомляйте коди та дані картки.", explanation: "Повідомлення схоже на звичайне. Якщо щось здається дивним, перевірте в офіційному застосунку." },
    suspicious: { action: "Не поспішайте. Не переходьте за посиланнями й перевірте інформацію в офіційному застосунку або за відомим вам номером.", explanation: "У повідомленні є насторожливі ознаки, але їх замало для певного висновку. Краще перевірити, ніж пошкодувати." },
    scam: { action: "Не відповідайте, не переходьте за посиланнями й нічого не платіть. Заблокуйте відправника.", explanation: "Це повідомлення дуже схоже на шахрайське. Його мета: змусити вас швидко віддати гроші або секретні дані." },
    byType: {
      bank_impersonation: "Не переходьте за посиланням і нікому не кажіть CVV, ПІН чи код з СМС. Зателефонуйте в банк за номером на звороті картки.",
      delivery: "Не платіть за посиланням. Перевірте посилку за номером накладної в офіційному застосунку пошти.",
      government_payout: "Не вводьте дані картки. Перевірте виплату в застосунку «Дія» або на сайті gov.ua, набравши адресу самостійно.",
      relative_in_trouble: "Не переказуйте гроші. Зателефонуйте рідній людині на її старий, відомий вам номер і запитайте те, що знає лише вона.",
      investment: "Не переказуйте гроші. Гарантованого прибутку не існує, це головна ознака шахрайства.",
      prize: "Не платіть і не вводьте дані картки. Справжній приз не вимагає оплати.",
      account_takeover: "Не вводьте пароль і не передавайте коди. Відкрийте застосунок самостійно й перевірте активні сеанси.",
      job: "Не платіть за працевлаштування і не надсилайте фото документів чи картки.",
    },
  },
  en: {
    safe: { action: "No clear signs of a scam. Still, never share codes or card details with anyone.", explanation: "This looks like an ordinary message. If something feels off, check it in the official app." },
    suspicious: { action: "Slow down. Do not open any links; check in the official app or call a number you already know.", explanation: "Some things here are worrying, but not enough to be certain. It is better to check first." },
    scam: { action: "Do not reply, open links or pay anything. Block the sender.", explanation: "This looks very much like a scam. It wants you to hand over money or secret details in a hurry." },
    byType: {
      bank_impersonation: "Do not open the link or share your CVV, PIN or any code. Call your bank on the number printed on your card.",
      delivery: "Do not pay through the link. Check the tracking number in the carrier's official app.",
      government_payout: "Do not enter card details. Type the official government website address yourself and check there.",
      relative_in_trouble: "Do not send money. Call your relative on the old number you already have and ask something only they would know.",
      investment: "Do not send money. Guaranteed returns do not exist; the promise itself is the warning sign.",
      prize: "Do not pay or enter card details. A real prize never asks for a fee.",
      account_takeover: "Do not enter your password or share codes. Open the app yourself and check your active sessions.",
      job: "Do not pay to get a job or send photos of your documents or card.",
    },
  },
};

export function ruleAdvice(score: number, type: ScamType, language: Language): Advice {
  const a = ADVICE[language];
  if (score < 30) return a.safe;
  if (score < 65) return a.suspicious;
  return { action: a.byType[type] ?? a.scam.action, explanation: a.scam.explanation };
}
