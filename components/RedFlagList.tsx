import type { Dictionary } from "@/lib/i18n";
import type { RedFlag } from "@/lib/schemas";
import { Icon } from "./Icon";

export function RedFlagList({ flags, t }: { flags: RedFlag[]; t: Dictionary }) {
  if (!flags.length) return <p className="text-muted">{t.noFlags}</p>;
  return (
    <ul className="divide-y divide-line">
      {flags.map((flag) => (
        <li key={flag.tactic + flag.quote} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <Icon name={flag.tactic} className="mt-0.5 size-6 text-scam" />
          <div className="min-w-0">
            <p className="font-semibold">{t.tactic[flag.tactic]}</p>
            <p>{flag.reason}</p>
            <p className="mt-0.5 text-sm text-muted [overflow-wrap:anywhere]">“{flag.quote}”</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
