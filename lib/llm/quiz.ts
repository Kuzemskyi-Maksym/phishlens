import bank from "@/data/quiz.json";
import { quizSchema, type Language, type QuizItem, type ScamType } from "@/lib/schemas";
import { generateJson, type Provider } from "./provider";

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Built-in questions, so training still works without an LLM. Always mixes scam and legitimate. */
function offlineQuiz(language: Language): QuizItem[] {
  const items = shuffle(bank[language]);
  const scams = items.filter((i) => i.is_scam);
  const legit = items.filter((i) => !i.is_scam);
  const scamCount = Math.random() < 0.5 ? 1 : 2;
  return shuffle([...scams.slice(0, scamCount), ...legit.slice(0, 3 - scamCount)]);
}

export async function createQuiz(scamType: ScamType, language: Language, providers?: Provider[]) {
  const result = await generateJson(
    {
      system: `You write training examples that teach people to recognise scam messages. Create exactly 3 short, realistic messages in ${language === "uk" ? "Ukrainian" : "English"} on one theme: a mix of scam and legitimate, at least one of each, in random order. Make the legitimate ones look plausible on the same topic. Only use invented link domains ending in .example, card numbers made of zeros, and no phone numbers. explanation: one or two plain sentences naming the exact clue that gives it away.`,
      user: `Theme: ${scamType === "none" ? "everyday bank, delivery and personal messages" : scamType}`,
    },
    quizSchema,
    "quiz",
    providers,
  );
  const items = result?.data.items;
  const mixed = items?.some((i) => i.is_scam) && items.some((i) => !i.is_scam);
  return mixed ? { items, generated: true } : { items: offlineQuiz(language), generated: false };
}
