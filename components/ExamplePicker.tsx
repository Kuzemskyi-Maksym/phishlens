import examples from "@/data/examples.json";

type Props = { label: string; lang: "uk" | "en"; disabled: boolean; onPick: (text: string) => void };

export function ExamplePicker({ label, lang, disabled, onPick }: Props) {
  return (
    <div className="mt-5">
      <p className="text-muted" id="examples-label">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="examples-label">
        {examples.map((e) => (
          <button key={e.id} type="button" className="btn text-sm" disabled={disabled} onClick={() => onPick(e.text)}>
            {lang === "uk" ? e.label_uk : e.label_en}
          </button>
        ))}
      </div>
    </div>
  );
}
