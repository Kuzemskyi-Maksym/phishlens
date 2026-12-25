import type { Tactic } from "@/lib/schemas";

const PATHS = {
  urgency: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  authority: "M4 20h16M6 20v-9m4 9v-9m4 9v-9m4 9v-9M3 9l9-5 9 5Z",
  fear: "M12 9v4m0 4h.01M10.3 4 2.6 17.5A2 2 0 0 0 4.3 20.500h15.400a2 2 0 0 0 1.700-3L13.700 4a2 2 0 0 0-3.400 0Z",
  greed: "M20 12v8H4v-8M2.500 8h19v4h-19ZM12 8v12M12 8S10.500 3.500 8 3.500a2.200 2.200 0 0 0 0 4.500Zm0 0s1.500-4.500 4-4.500a2.200 2.200 0 0 1 0 4.500Z",
  secrecy: "m3 3 18 18M10.600 6.100A9.500 9.500 0 0 1 21.500 12a11 11 0 0 1-2.300 3.200M6.500 6.700A11.500 11.500 0 0 0 2.500 12a10 10 0 0 0 13.500 5.500M9.900 9.900a3 3 0 0 0 4.200 4.200",
  credential_request: "M15.500 14a5.500 5.500 0 1 0-5.200-3.700L3 17.600V21h3.500v-2.500H9V16h2.200l1.300-1.300M16.500 7.500h.01",
  payment_request: "M3 6h18v12H3ZM3 10h18M7 15h3",
  suspicious_link: "M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.300 1.300M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.300-1.300",
  safe: "m5 12.500 4.500 4.500L19 7.500",
  image: "M4 5h16v14H4ZM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01",
  moon: "M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500Z",
} satisfies Record<Tactic | "safe" | "image" | "moon", string>;

export function Icon({ name, className = "size-5" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
