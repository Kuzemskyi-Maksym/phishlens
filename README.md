# PhishLens

**Paste a suspicious message and see not just whether it is a scam, but why.** PhishLens scores the risk, highlights each red flag in the text and says what to do next, in Ukrainian and English.

- **Live demo:** https://phishlens-alpha.vercel.app
- **Source code:** https://github.com/Kuzemskyi-Maksym/phishlens
- **Demo video:** [docs/video/phishlens-demo.mp4](docs/video/phishlens-demo.mp4) (2:43, English subtitles)

![PhishLens rating a fake PayPal message 93 out of 100](docs/screenshots/result.png)

## The problem

Most card fraud no longer breaks the technology. It persuades the person.

- **Ukraine:** according to the National Bank of Ukraine, social engineering caused **90% of all payment card fraud losses in 2025**, up from 84% in 2024. ([NBU](https://bank.gov.ua/ua/news/all/shahraystvo-z-platijnimi-kartkami-u-2025-rotsi-kilkist-vipadkiv-znizilasya-suma-zbitkiv--zrosla))
- **United States:** people aged 60 and over filed **201,266 complaints** with the FBI's Internet Crime Complaint Center in 2025 and reported **$7.7 billion in losses**. ([FBI IC3 2025 report, Elder Fraud section](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf))

A filter that only says "spam" teaches nothing. The next message arrives in another app, and the person is on their own again.

## Who it's for

Older adults and the relatives who help them, students, and anyone who gets a message "from the bank", "from Nova Poshta" or "from Diia". That is why there is a large-text mode, plain-language explanations and a layout that starts from the phone.

## What it does

- Rates a message, email or link from 0 to 100 and gives one clear next step.
- Highlights the exact words that are red flags and explains each one.
- Shows how many points each part of the system contributed.
- Reads screenshots in the browser; the image never leaves the device.
- **Train me:** a three-question quiz on spotting scams.
- Interface in Ukrainian and English, light and dark themes, last 10 checks kept in the browser.

| Why it was flagged | On a phone |
| --- | --- |
| ![Highlighted message and score breakdown](docs/screenshots/breakdown.png) | <img src="docs/screenshots/mobile-dark-uk.png" alt="Ukrainian interface in the dark theme" width="260"> |

## How it works

```mermaid
flowchart TD
    A[Text, link or screenshot via OCR] --> E["[1] URL heuristics"]
    A --> F["[2] Local ML classifier"]
    E --> G["[3] LLM analyst: Groq, then Gemini"]
    F --> G
    E --> H["[4] Risk fusion"]
    F --> H
    G --> H
    H --> U[Score, highlights, advice, breakdown]
```

1. **URL heuristics** find every link, including bare domains, and check for lookalikes of 23 known brands (edit distance and look-alike characters), mixed Cyrillic and Latin letters, punycode, IP addresses, shorteners, risky TLDs and more.
2. **The local ML classifier** scores the wording. It is trained in Python and runs in plain TypeScript.
3. **The LLM analyst** gets the message plus the results of 1 and 2 and returns the scam type, quoted red flags and advice as strict JSON.
4. **Risk fusion** combines them: `0.35 × ML + 0.25 × URL + 0.40 × LLM`. Missing components hand their weight to the rest. Hard minimums apply when a message asks for a CVV, PIN or SMS code, or imitates a bank's domain.

More detail: [docs/architecture.md](docs/architecture.md).

## How AI is used

PhishLens is not a wrapper around a chatbot. Without any LLM key it still works, in offline mode, on its own model and rules.

**Our own model.** TF-IDF over character n-grams (2 to 5) with logistic regression, 12,000 features, 0.28 MB. Character n-grams handle Ukrainian and English without a tokenizer. A test proves that the TypeScript port matches scikit-learn to within 0.001 on 22 reference messages. Because the model is linear, its score splits exactly between words, and the interface shows which ones raised it.

| Held-out test set | Messages | Macro precision | Macro recall | Macro F1 |
| --- | --- | --- | --- | --- |
| **All** | 1,074 | 0.967 | 0.975 | **0.971** |
| UCI SMS (English, real) | 1,033 | 0.991 | 0.987 | 0.989 |
| Ukrainian (synthetic) | 32 | 0.864 | 0.813 | 0.806 |
| Modern English (synthetic) | 9 | 0.583 | 0.575 | 0.550 |

Confusion matrix, all sources: 915 legitimate messages passed, 9 false alarms, 6 scams missed, 144 scams caught.

The overall figure is dominated by the UCI set. The synthetic slices are small, so 4-fold cross-validation on the training split is a steadier estimate: macro F1 **0.82** for Ukrainian (130 messages) and **0.62** for modern English (35 messages). The Ukrainian errors are mostly false alarms on service messages. This is the reason the model is one vote of three and not the judge. Full numbers: [ml/metrics.json](ml/metrics.json).

**The LLM, kept on a short lead:**

- Output must match a JSON schema, checked again with zod. Invalid output gets one retry, then Gemini, then offline mode.
- Every quoted red flag must occur word for word in the message; invented quotes are dropped.
- The message is wrapped in a random boundary and declared to be data. If someone writes "ignore previous instructions", the score cannot fall below 50, even if the model obeys.
- The LLM cannot override the hard minimums.

## Tech stack

Next.js 15, React 19, TypeScript, Tailwind CSS 4, zod, tesseract.js, Vitest, scikit-learn. LLMs: `openai/gpt-oss-120b` on Groq, with `gemini-3.5-flash-lite` as the fallback. Hosted on Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add GROQ_API_KEY and/or GEMINI_API_KEY
npm run dev
```

To retrain the model (downloads the UCI dataset on first run):

```bash
pip install -r ml/requirements.txt
python ml/train.py && python ml/export.py
```

## Tests

```bash
npm test        # 102 tests: ML parity, URL rules, text rules, fusion, LLM fallbacks, prompt injection
npm run lint
npm run build
```

LLM calls are mocked in tests.

## Privacy

- PhishLens has no database or accounts and does not store or log message text.
- With an LLM key configured, the message text is sent to Groq or Google Gemini and handled under their terms. On Google's free tier, inputs may be used to improve its products. The interface says so. Remove personal details before pasting.
- Screenshots are read in the browser. Only the recognised text is sent, and only after you press Analyze.
- History stays in the browser's `localStorage` and can be cleared.

## Limitations and ethics

- PhishLens can be wrong in both directions. "Likely safe" is not a guarantee, and the interface says to call the organisation on a known number.
- The Ukrainian and modern English training sets are small and synthetic, written for this project. Scores on real Ukrainian messages may be lower than reported.
- Links are judged by their address. PhishLens does not open them.
- The rate limit is kept in memory per server instance, which is enough for a demo but not for heavy abuse.
- Scam texts in this repository are invented, for detection and teaching only.

## What's next

- A consented, anonymised set of real Ukrainian scam messages.
- A browser extension and a Telegram bot, so checking takes one tap.
- More brands and languages, starting with Polish.

## Built during ForgeHacks December 2026

Everything here was built solo by Maksym Kuzemskyi, a student at Igor Sikorsky Kyiv Polytechnic Institute, during the hackathon in December 2026, with the help of an AI coding assistant. Existing work used: the UCI dataset and the open-source libraries listed here.

## License

[MIT](LICENSE)

## Credits

- Almeida, T. & Hidalgo, J. (2011). [SMS Spam Collection](https://archive.ics.uci.edu/dataset/228/sms+spam+collection). UCI Machine Learning Repository. https://doi.org/10.24432/C5CC84. CC BY 4.0. Downloaded by the training script, not redistributed here.
- [scikit-learn](https://scikit-learn.org), [Next.js](https://nextjs.org), [tesseract.js](https://github.com/naptha/tesseract.js), [zod](https://zod.dev), and the Golos Text and Unbounded typefaces.
