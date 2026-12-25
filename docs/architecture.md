# Architecture

```mermaid
flowchart TD
    A[Text or link] --> D[POST /api/analyze]
    B[Screenshot] -->|tesseract.js, in the browser| A
    D --> E["[1] URL heuristics<br/>lib/heuristics/url.ts"]
    D --> F["[2] Local ML classifier<br/>TF-IDF + logistic regression<br/>lib/ml/classifier.ts"]
    D --> R["Text rules<br/>credential requests, prompt injection<br/>lib/heuristics/text.ts"]
    E -->|signals| G["[3] LLM analyst<br/>lib/llm/analyze.ts"]
    F -->|probability| G
    G --> G1{Groq: valid JSON?}
    G1 -->|yes| Q[Drop quotes not found in the message]
    G1 -->|invalid twice, error or timeout| G2{Gemini: valid JSON?}
    G2 -->|yes| Q
    G2 -->|no| O[Offline mode: rule-based flags and advice]
    E --> H["[4] Risk fusion<br/>lib/fusion.ts"]
    F --> H
    Q --> H
    R -->|minimum scores| H
    O --> H
    H --> U[Score, verdict, highlights, advice, breakdown]
```

## Training and serving

```mermaid
flowchart LR
    S1[UCI SMS Spam Collection] --> T[ml/train.py]
    S2[Synthetic UA and EN messages] --> T
    T --> M[ml/metrics.json]
    T --> X[ml/export.py]
    X --> J[public/model/model.json]
    X --> P[ml/reference.json]
    J --> C[TypeScript inference]
    P -->|parity test, tolerance 1e-3| C
```

## Fusion rules

| Component | Weight |
| --- | --- |
| Local ML | 0.35 |
| URL heuristics (highest-risk link) | 0.25 |
| LLM | 0.40 |

- If a component has no evidence (no LLM answer, or no links in the message), its weight is shared between the others in proportion. A text-only scam is therefore not diluted by an empty link check.
- Minimum scores: 85 for a request for a CVV, PIN, password or SMS code; 85 for a link imitating a bank or payment service; 50 for a prompt injection attempt. The LLM cannot lower these.
- Verdicts: 0–29 likely safe, 30–64 suspicious, 65–100 likely scam.
- Links to verified official domains are removed from the text before ML scoring. The URL engine has already judged them, and the classifier's training data makes almost any link look like spam.
