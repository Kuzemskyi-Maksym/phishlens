"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import type { Language, QuizItem, ScamType } from "@/lib/schemas";

export function Quiz({ scamType, language, t }: { scamType: ScamType; language: Language; t: Dictionary }) {
  const [quiz, setQuiz] = useState<{ items: QuizItem[]; generated: boolean } | null>(null);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const [total, setTotal] = useState({ right: 0, answered: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scam_type: scamType, language }),
      });
      if (!response.ok) throw new Error(response.status === 429 ? "rate_limited" : "network");
      setQuiz(await response.json());
      setAnswers({});
    } catch (e) {
      setError(e instanceof Error && e.message === "rate_limited" ? t.errors.rate_limited : t.errors.network);
    } finally {
      setLoading(false);
    }
  }

  function answer(index: number, saysScam: boolean) {
    setAnswers((a) => ({ ...a, [index]: saysScam }));
    setTotal((s) => ({ right: s.right + Number(quiz!.items[index].is_scam === saysScam), answered: s.answered + 1 }));
  }

  const finished = quiz && Object.keys(answers).length === quiz.items.length;

  return (
    <section className="panel" aria-labelledby="quiz-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="quiz-title" className="text-xl font-semibold">{t.train}</h2>
        {total.answered > 0 && <p className="tabular-nums" role="status">{t.score}: <strong>{total.right}/{total.answered}</strong></p>}
      </div>
      <p className="mt-1 text-muted">{t.trainHint}</p>

      {quiz && (
        <ol className="mt-4 space-y-4">
          {quiz.items.map((item, i) => {
            const given = answers[i];
            const right = given === item.is_scam;
            return (
              <li key={item.text} className="rounded-lg border border-line bg-bg p-4">
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{item.text}</p>
                <div className="mt-3" aria-live="polite">
                  {given === undefined ? (
                    <div className="flex gap-2">
                      <button type="button" className="btn" onClick={() => answer(i, true)}>{t.isScam}</button>
                      <button type="button" className="btn" onClick={() => answer(i, false)}>{t.isLegit}</button>
                    </div>
                  ) : (
                    <p>
                      <strong className={right ? "text-safe" : "text-scam"}>{right ? t.correct : t.wrong}</strong>{" "}
                      {item.is_scam ? t.itWasScam : t.itWasLegit} {item.explanation}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {quiz && !quiz.generated && <p className="mt-3 text-sm text-muted">{t.builtin}</p>}
      {error && <p className="mt-3 text-scam" role="alert">{error}</p>}
      {(!quiz || finished) && (
        <button type="button" className="btn mt-4" onClick={load} disabled={loading}>
          {loading ? t.trainLoading : quiz ? t.trainAgain : t.trainStart}
        </button>
      )}
    </section>
  );
}
