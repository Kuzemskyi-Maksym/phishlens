import type { Dictionary } from "@/lib/i18n";
import type { HistoryEntry } from "@/lib/storage";
import { DecisionBreakdown } from "./DecisionBreakdown";
import { Gauge, VERDICT_COLOR } from "./Gauge";
import { HighlightedText } from "./HighlightedText";
import { Quiz } from "./Quiz";
import { RedFlagList } from "./RedFlagList";

export function Result({ entry, lang, t }: { entry: HistoryEntry; lang: "uk" | "en"; t: Dictionary }) {
  const { text, analysis } = entry;
  const type = analysis.verdict === "safe" ? "" : t.scamType[analysis.scamType];
  return (
    <div className="space-y-5">
      <section className="panel" aria-labelledby="verdict">
        <div className="flex flex-col items-center gap-x-8 gap-y-4 sm:flex-row">
          <Gauge score={analysis.score} verdict={analysis.verdict} caption={t.riskOf} />
          <div className="min-w-0">
            <h2 id="verdict" tabIndex={-1} className={`font-display text-2xl outline-none sm:text-3xl ${VERDICT_COLOR[analysis.verdict]}`}>
              {t.verdict[analysis.verdict]}
            </h2>
            {type && <p className="mt-1 font-medium">{type}</p>}
            <p className="mt-2" lang={analysis.language}>{analysis.explanation}</p>
            {!analysis.llmProvider && (
              <p className="mt-3 inline-block rounded border border-control px-2 py-0.5 text-sm text-muted" title={t.offlineHint}>{t.offline}</p>
            )}
          </div>
        </div>
        <div className="mt-6 rounded-lg bg-accent p-4 text-on-accent">
          <h3 className="font-semibold">{t.whatToDo}</h3>
          <p className="mt-1 text-lg" lang={analysis.language}>{analysis.safeAction}</p>
        </div>
      </section>

      <section className="panel" aria-labelledby="marked">
        <h2 id="marked" className="text-xl font-semibold">{t.message}</h2>
        {analysis.redFlags.length > 0 && <p className="mb-3 text-sm text-muted">{t.messageHint}</p>}
        <div lang={analysis.language}><HighlightedText text={text} flags={analysis.redFlags} t={t} /></div>
        <h2 className="mb-3 mt-6 border-t border-line pt-5 text-xl font-semibold">{t.redFlags}</h2>
        <RedFlagList flags={analysis.redFlags} t={t} />
      </section>

      <DecisionBreakdown analysis={analysis} lang={lang} t={t} />
      <Quiz scamType={analysis.scamType} language={analysis.language} t={t} />
    </div>
  );
}
