import type { Verdict } from "@/lib/fusion";

export const VERDICT_COLOR: Record<Verdict, string> = { safe: "text-safe", suspicious: "text-suspicious", scam: "text-scam" };
const ARC = "M20 100 A80 80 0 0 1 180 100";

function tick(value: number) {
  const angle = Math.PI * (1 - value / 100);
  const at = (r: number) => `${100 + r * Math.cos(angle)} ${100 - r * Math.sin(angle)}`;
  return `M${at(70)} L${at(90)}`;
}

export function Gauge({ score, verdict, caption }: { score: number; verdict: Verdict; caption: string }) {
  return (
    <div className={`w-52 shrink-0 ${VERDICT_COLOR[verdict]}`}>
      <svg viewBox="0 0 200 112" role="img" aria-label={`${score} ${caption}`}>
        <path d={ARC} fill="none" stroke="var(--line)" strokeWidth="16" />
        <path d={ARC} fill="none" stroke="currentColor" strokeWidth="16" pathLength="100" strokeDasharray={`${score} 100`} />
        <path d={`${tick(30)} ${tick(65)}`} stroke="var(--surface)" strokeWidth="3" />
        <text x="100" y="98" textAnchor="middle" fill="currentColor" className="font-display" fontSize="46">{score}</text>
      </svg>
      <p className="text-center text-sm text-muted" aria-hidden="true">{caption}</p>
    </div>
  );
}
