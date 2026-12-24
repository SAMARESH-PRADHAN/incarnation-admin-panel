import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Editable bullet list (wash care, design guidelines). */
export function PointListEditor({
  points,
  onChange,
  placeholder,
  label,
}: {
  points: string[];
  onChange: (p: string[]) => void;
  placeholder: string;
  label: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    onChange([...points, v]);
    setDraft("");
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...points];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {points.length === 0 && <p className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">No points yet. Add the first one below.</p>}
      <ol className="space-y-2">
        {points.map((p, i) => (
          <li key={i} className="group flex items-center gap-2">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-medium tabular text-muted-foreground">{i + 1}</span>
            <Input
              aria-label={`${label} point ${i + 1}`}
              value={p}
              onChange={(e) => onChange(points.map((x, k) => (k === i ? e.target.value : x)))}
              onBlur={(e) => {
                if (!e.target.value.trim()) onChange(points.filter((_, k) => k !== i));
              }}
              className="h-9 bg-card"
            />
            <div className="flex shrink-0 items-center">
              <Button type="button" variant="ghost" size="icon" className="hidden size-8 sm:inline-flex" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                <ArrowUp />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="hidden size-8 sm:inline-flex" onClick={() => move(i, 1)} disabled={i === points.length - 1} aria-label="Move down">
                <ArrowDown />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" onClick={() => onChange(points.filter((_, k) => k !== i))} aria-label={`Delete point ${i + 1}`}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        <Input
          aria-label={`New ${label} point`}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className="h-9 bg-card"
        />
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
          <Plus /> Add Point
        </Button>
      </div>
    </div>
  );
}
