import type { Analysis } from "@/lib/analyze";
import type { Dictionary } from "@/lib/i18n";

export function DecisionBreakdown({ analysis, lang, t }: { analysis: Analysis; lang: "uk" | "en"; t: Dictionary }) {
  const { contributions, overrides, weighted, score, topWords, urls } = analysis;
  return (
    <details className="panel group">
      <summary className="cursor-pointer text-xl font-semibold">{t.how}</summary>
      <div className="mt-5 space-y-6">
        <div>
          <ul className="space-y-3">
            {contributions.map((c) => (
              <li key={c.component}>
                <div className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-medium">{t.component[c.component]}</span>
                  <span className="tabular-nums text-muted">
                    {c.score} × {Math.round(c.weight * 100)}% = <strong className="text-ink">{c.points} {t.points}</strong>
                  </span>
                </div>
                {/* Track length is the component's weight, fill is the points it gave. */}
                <div className="mt-1 h-2.5 rounded-full bg-line" style={{ width: `${c.weight * 100}%` }}>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${c.score}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-line pt-3">
            {t.weightedScore}: <strong className="tabular-nums">{weighted}</strong>
            {score > weighted && <>, {t.raisedTo} <strong className="tabular-nums">{score}</strong>: {overrides.map((o) => t.override[o]).join("; ")}</>}
            .
          </p>
          {!analysis.llmProvider && <p className="mt-2 text-muted">{t.offlineHint}</p>}
        </div>

        {topWords.length > 0 && (
          <div>
            <h3 className="font-semibold">{t.mlNoticed}</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {topWords.map((w) => (
                <li key={w.word} className="[overflow-wrap:anywhere] rounded border border-line px-2 py-0.5">{w.word} <span className="tabular-nums text-muted">+{w.impact.toFixed(2)}</span></li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3 className="font-semibold">{t.linksFound}</h3>
          {urls.length === 0 && <p className="mt-1 text-muted">{t.noLinks}</p>}
          {urls.map((u) => (
            <div key={u.url} className="mt-2">
              <p className="[overflow-wrap:anywhere]"><strong>{u.url}</strong> <span className="tabular-nums text-muted">{Math.round(u.score * 100)}/100</span></p>
              {u.trustedBrand && <p className="text-safe">{t.officialSite} {u.trustedBrand}</p>}
              {!u.trustedBrand && u.flags.length === 0 && <p className="text-muted">{t.linkClean}</p>}
              <ul className="list-disc pl-5">
                {u.flags.map((f) => <li key={f.code}>{lang === "uk" ? f.label_uk : f.label_en}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
