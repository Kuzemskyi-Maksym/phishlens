import type { Dictionary } from "@/lib/i18n";
import type { RedFlag } from "@/lib/schemas";

type Span = { start: number; end: number; flag: RedFlag };

/** Non-overlapping spans, earliest first. */
function locate(text: string, flags: RedFlag[]): Span[] {
  const spans = flags
    .map((flag) => ({ start: text.indexOf(flag.quote), end: text.indexOf(flag.quote) + flag.quote.length, flag }))
    .filter((s) => s.start >= 0)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  return spans.reduce<Span[]>((kept, span) => (span.start >= (kept.at(-1)?.end ?? 0) ? [...kept, span] : kept), []);
}

export function HighlightedText({ text, flags, t }: { text: string; flags: RedFlag[]; t: Dictionary }) {
  const spans = locate(text, flags);
  return (
    <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">
      {spans.map(({ start, end, flag }, i) => (
        <span key={start}>
          {text.slice(spans[i - 1]?.end ?? 0, start)}
          <mark className="flag-mark" tabIndex={0} aria-describedby={`note-${start}`}>
            {text.slice(start, end)}
            <span className="flag-note" role="tooltip" id={`note-${start}`}>
              <strong className="block">{t.tactic[flag.tactic]}</strong>
              {flag.reason}
            </span>
          </mark>
        </span>
      ))}
      {text.slice(spans.at(-1)?.end ?? 0)}
    </p>
  );
}
