import type { Metadata, Viewport } from "next";
import { Golos_Text, Unbounded } from "next/font/google";
import "./globals.css";

const golos = Golos_Text({ subsets: ["latin", "cyrillic"], variable: "--font-golos" });
const unbounded = Unbounded({ subsets: ["latin", "cyrillic"], variable: "--font-unbounded", weight: ["600"] });

export const metadata: Metadata = {
  title: "PhishLens: see why a message is a scam",
  description:
    "Paste a suspicious SMS, email or link. PhishLens scores the risk, highlights every red flag and explains what to do, in Ukrainian and English.",
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f1f5f4" }, { media: "(prefers-color-scheme: dark)", color: "#0c1514" }] };

// Runs before first paint so the saved theme and text size do not flash.
const applyPreferences = `(function(){var p={};try{p=JSON.parse(localStorage.getItem("phishlens:prefs"))||{}}catch(e){}var d=document.documentElement;d.dataset.theme=p.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");d.dataset.large=String(!!p.large)})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${golos.variable} ${unbounded.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyPreferences }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
