# Devpost submission

**Title:** PhishLens

**Tagline (52 characters):** See why a message is a scam, not just that it is one

## Inspiration

In Ukraine, 90% of payment card fraud losses in 2025 came from social engineering, according to the National Bank. The card system was not hacked; people were persuaded. In the US, people over 60 reported $7.7 billion in losses to the FBI in the same year. Most tools answer with a yes or no. I wanted one that shows the trick, so the person can spot it next time without any tool.

## What it does

You paste an SMS, chat message, email or link, or upload a screenshot. PhishLens gives a risk score from 0 to 100, highlights the exact words that are red flags, explains each one in plain language and gives one safe next step. A breakdown shows how many points came from the local model, the link rules and the language model. "Train me" then gives you three messages to judge yourself. It works in Ukrainian and English.

## How we built it

I combined three independent judges:

- **Link rules** in TypeScript catch lookalike domains, mixed alphabets, punycode, shorteners and risky TLDs.
- **My own classifier**, TF-IDF over character n-grams with logistic regression, is trained in scikit-learn and exported to a 0.28 MB JSON file. Inference is written from scratch in TypeScript.
- **An LLM** (gpt-oss-120b on Groq, with Gemini as the fallback) receives the message and the first two results and returns strict JSON.

A fusion step weighs them and applies minimum scores the LLM cannot override. The app is Next.js 15 on Vercel, with OCR running in the browser.

## Challenges we ran into

- **Matching scikit-learn in TypeScript.** Word padding, short words, sublinear TF and normalisation all had to agree. A parity test on 22 messages keeps the difference under 0.001.
- **Skewed data.** The public dataset is English SMS from around 2011, so at first the model raised false alarms on ordinary Ukrainian service messages. I wrote a small Ukrainian set, chose its weight by cross-validation, and report its weaker results separately.
- **Trusting an LLM with hostile input.** The message is written by an attacker, so it may contain instructions for the model. I isolate it as data, check every quote against the original text and keep hard rules outside the model.

## Accomplishments that we're proud of

- It still works with no LLM at all, and tells you so.
- All quotes shown are verified to be in the message.
- 102 automated tests, including prompt injection attempts.
- The score is explained down to the individual word.

## What we learned

A headline metric can mislead. Overall macro F1 is 0.97, but cross-validation on my Ukrainian set gives 0.82. Splitting results by source showed me where the model was weak, and that is why it is one vote among three.

## What's next for PhishLens

Collecting real Ukrainian scam messages with consent, a Telegram bot and browser extension, and more languages.

## Built with

`next.js` `react` `typescript` `tailwindcss` `python` `scikit-learn` `groq` `gemini` `zod` `tesseract.js` `vitest` `vercel`

---

# Demo video script (2:45)

Before recording: LLM keys set in Vercel, interface in English, light theme, history cleared, browser zoom 125%.

| Time | On screen | Voice-over |
| --- | --- | --- |
| 0:00–0:15 | The fake PrivatBank SMS, full screen | "Your card is blocked. Confirm within thirty minutes. In Ukraine, ninety percent of card fraud losses last year came from messages and calls like this. Nobody hacked the bank. They persuaded a person." |
| 0:15–0:45 | Open the live site. Click **Fake bank block (UA)** | "This is PhishLens. I paste the message, and in seconds I get a risk score and one clear instruction: don't open the link, call the number on your card. It answers in the language of the message." |
| 0:45–1:00 | Hover over the highlights | "It also shows why. Each highlight is a red flag: the rush, the fear, the request for a CVV. This is what helps you recognise the next one." |
| 1:00–1:15 | Click **PayPal lookalike (EN)**, point at the link | "Look at this address. That is not the letter L in PayPal, it's the number one. PhishLens catches the imitation and names the real site." |
| 1:15–1:30 | Click **Genuine bank code (UA)** | "And not everything is red. This is a real confirmation code. It asks for nothing, so PhishLens stays calm." |
| 1:30–1:50 | Back to the bank example, open **How PhishLens decided** | "This is not a wrapper around a chatbot. Three judges vote. Link rules check the address. My own model, trained in Python and running in TypeScript, scores the wording and shows which words mattered." |
| 1:50–2:10 | Architecture diagram from the README | "The language model comes third, and I don't trust it blindly. Its quotes must exist in the message, its output must match a schema, and it cannot overrule the hard rules. If it goes offline, PhishLens keeps working." |
| 2:10–2:35 | **Start the quiz**, answer two questions, one of them wrong | "Then you practise. Three messages on the same theme: scam or legit? You get the explanation straight away, even when you're wrong. Especially when you're wrong." |
| 2:35–2:45 | Home screen with the URL | "PhishLens. Don't just block the scam. Learn to see it. Try it with someone you'd like to protect." |

---

# Submission checklist

- [ ] Track: **AI + Cybersecurity**
- [ ] Public demo video on YouTube, 3 minutes or less
- [ ] Public GitHub repository
- [ ] Live link: https://phishlens-alpha.vercel.app
- [ ] Screenshots from `docs/screenshots/`
- [ ] Architecture diagram: screenshot of the Mermaid diagram in `docs/architecture.md` on GitHub
- [ ] Built during the hackathon: everything, solo, December 2026
- [ ] Submit before **27 December 2026, 19:00 Kyiv time (12:00 ET)**
