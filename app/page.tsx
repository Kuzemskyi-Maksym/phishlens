"use client";

import { useEffect, useRef, useState } from "react";
import { ExamplePicker } from "@/components/ExamplePicker";
import { History } from "@/components/History";
import { Icon } from "@/components/Icon";
import { Result } from "@/components/Result";
import { messages } from "@/lib/i18n";
import { loadHistory, loadPreferences, saveHistory, savePreferences, type HistoryEntry } from "@/lib/storage";

const MAX_INPUT = 4000;
const REPO_URL = "https://github.com/Kuzemskyi-Maksym/phishlens";

export default function Home() {
  const [lang, setLang] = useState<"uk" | "en">("en");
  const [dark, setDark] = useState(false);
  const [large, setLarge] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [ocr, setOcr] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<HistoryEntry | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const t = messages[lang];

  useEffect(() => {
    const prefs = loadPreferences();
    setLang(prefs.lang ?? (navigator.language.startsWith("uk") ? "uk" : "en"));
    setDark(document.documentElement.dataset.theme === "dark");
    setLarge(Boolean(prefs.large));
    setHistory(loadHistory());
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    // Moves both the viewport and screen readers to the verdict.
    if (current) document.getElementById("verdict")?.focus();
  }, [current]);

  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    savePreferences({ theme });
    setDark(!dark);
  }
  function toggleLarge() {
    document.documentElement.dataset.large = String(!large);
    savePreferences({ large: !large });
    setLarge(!large);
  }
  function changeLang(next: "uk" | "en") {
    savePreferences({ lang: next });
    setLang(next);
  }

  async function analyze(input: string) {
    const message = input.trim();
    if (!message) return setError(t.errors.invalid_input);
    setText(input);
    setBusy(true);
    setError("");
    setNotice("");
    setCurrent(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message }),
      });
      if (!response.ok) {
        setError(response.status === 429 ? t.errors.rate_limited : response.status === 400 ? t.errors.invalid_input : t.errors.network);
        return;
      }
      const entry: HistoryEntry = { id: crypto.randomUUID(), at: Date.now(), text: message, analysis: await response.json() };
      const next = [entry, ...history.filter((h) => h.text !== message)].slice(0, 10);
      setCurrent(entry);
      setHistory(next);
      saveHistory(next);
    } catch {
      setError(t.errors.network);
    } finally {
      setBusy(false);
    }
  }

  async function readScreenshot(file: File) {
    setError("");
    setNotice("");
    setCurrent(null);
    setOcr(0);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(["ukr", "eng"], 1, {
        logger: (m) => { if (m.status === "recognizing text") setOcr(Math.round(m.progress * 100)); },
      });
      try {
        const { data } = await worker.recognize(file);
        const recognised = data.text.trim().slice(0, MAX_INPUT);
        if (recognised) { setText(recognised); setNotice(t.ocrDone); } else setError(t.ocrEmpty);
      } finally {
        await worker.terminate();
      }
    } catch {
      setError(t.ocrError);
    } finally {
      setOcr(null);
    }
  }

  const locked = busy || ocr !== null;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <p className="flex items-center gap-2 font-display text-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={32} height={32} /> PhishLens
        </p>
        <div className="flex gap-2">
          <div className="flex overflow-hidden rounded-lg border border-control" role="group" aria-label={t.language}>
            {(["uk", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => changeLang(l)}
                className={`min-h-11 px-3 font-medium ${lang === l ? "bg-accent text-on-accent" : "bg-surface"}`}>
                {l === "uk" ? "УК" : "EN"}
              </button>
            ))}
          </div>
          <button type="button" className="btn px-3 aria-pressed:border-accent aria-pressed:text-accent" aria-pressed={large} aria-label={t.largeText} title={t.largeText} onClick={toggleLarge}>A+</button>
          <button type="button" className="btn px-3 aria-pressed:border-accent aria-pressed:text-accent" aria-pressed={dark} aria-label={t.darkMode} title={t.darkMode} onClick={toggleTheme}><Icon name="moon" /></button>
        </div>
      </header>

      <div className="grid gap-x-10 gap-y-10 pb-12 pt-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:pt-10">
        <main className="min-w-0">
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted">{t.subtitle}</p>

          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); analyze(text); }}>
            <label htmlFor="message" className="font-medium">{t.inputLabel}</label>
            <textarea id="message" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_INPUT} rows={5} placeholder={t.placeholder}
              className="mt-1.5 block w-full resize-y rounded-xl border border-control bg-surface p-4 text-lg placeholder:text-muted" />
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="submit" className="btn-primary" disabled={locked}>{busy ? t.analyzing : t.analyze}</button>
              <button type="button" className="btn" disabled={locked} onClick={() => fileInput.current?.click()}>
                <Icon name="image" /> {ocr !== null ? `${t.reading} ${ocr}%` : t.upload}
              </button>
              <input ref={fileInput} type="file" accept="image/*" hidden
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) readScreenshot(file); }} />
            </div>
          </form>
          <div aria-live="polite">
            {notice && <p className="mt-3">{notice}</p>}
            {error && <p className="mt-3 font-medium text-scam" role="alert">{error}</p>}
          </div>
          <ExamplePicker label={t.tryExample} lang={lang} disabled={locked} onPick={analyze} />

          <div className="mt-8">
            {busy && <p className="panel animate-pulse text-muted" role="status">{t.checkingSteps}</p>}
            {current && <Result key={current.id} entry={current} lang={lang} t={t} />}
          </div>
        </main>
        <History entries={history} t={t} onOpen={(entry) => { setText(entry.text); setError(""); setCurrent(entry); }} onClear={() => { setHistory([]); saveHistory([]); }} />
      </div>

      <footer className="space-y-2 border-t border-line py-6 text-sm text-muted">
        <p>{t.disclaimer}</p>
        <p>{t.privacy}</p>
        <p>
          Built by Maksym Kuzemskyi for ForgeHacks December 2026
          {" · "}<a className="underline hover:text-ink" href={REPO_URL}>{t.source}</a>
        </p>
      </footer>
    </div>
  );
}
