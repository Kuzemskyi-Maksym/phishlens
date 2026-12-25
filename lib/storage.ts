import type { Analysis } from "./analyze";

export type HistoryEntry = { id: string; at: number; text: string; analysis: Analysis };
export type Preferences = { theme?: "light" | "dark"; large?: boolean; lang?: "uk" | "en" };

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the app works without saved data.
  }
}

export const loadHistory = () => {
  const saved = read<HistoryEntry[]>("phishlens:history", []);
  return Array.isArray(saved) ? saved.slice(0, 10) : [];
};
export const saveHistory = (entries: HistoryEntry[]) => write("phishlens:history", entries.slice(0, 10));
export const loadPreferences = () => read<Preferences>("phishlens:prefs", {});
export const savePreferences = (change: Preferences) => write("phishlens:prefs", { ...loadPreferences(), ...change });
