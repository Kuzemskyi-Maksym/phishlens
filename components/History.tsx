import type { Dictionary } from "@/lib/i18n";
import type { HistoryEntry } from "@/lib/storage";
import { VERDICT_COLOR } from "./Gauge";

type Props = { entries: HistoryEntry[]; t: Dictionary; onOpen: (entry: HistoryEntry) => void; onClear: () => void };

export function History({ entries, t, onOpen, onClear }: Props) {
  return (
    <aside aria-labelledby="history-title">
      <h2 id="history-title" className="font-semibold">{t.history}</h2>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{t.historyEmpty}</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button type="button" className="flex min-h-11 w-full items-start gap-3 py-2.5 text-left hover:text-accent" onClick={() => onOpen(entry)}>
                  <span className={`w-8 shrink-0 text-right font-semibold tabular-nums ${VERDICT_COLOR[entry.analysis.verdict]}`}>{entry.analysis.score}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{t.verdict[entry.analysis.verdict]}</span>
                    <span className="line-clamp-2 text-sm text-muted [overflow-wrap:anywhere]">{entry.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="mt-2 min-h-11 text-sm text-muted underline hover:text-ink" onClick={onClear}>{t.clear}</button>
        </>
      )}
    </aside>
  );
}
