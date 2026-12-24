import { PERIOD_LABEL, type PeriodPreset } from "@/lib/date-range";
import { SimpleSelect } from "./SimpleSelect";
import { DateRangePicker, type PickerRange } from "./DateRangePicker";
import { cn } from "@/lib/utils";

export interface PeriodValue {
  preset: PeriodPreset;
  custom: PickerRange;
}

/** Preset period dropdown; reveals a date-range picker when "Custom Range" is chosen. */
export function PeriodSelect({
  value,
  onChange,
  presets,
  className,
}: {
  value: PeriodValue;
  onChange: (v: PeriodValue) => void;
  presets: PeriodPreset[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center", className)}>
      <SimpleSelect
        ariaLabel="Period"
        className="sm:w-44"
        value={value.preset}
        onChange={(v) => onChange({ ...value, preset: v as PeriodPreset })}
        options={presets.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
      />
      {value.preset === "custom" && (
        <DateRangePicker className="sm:w-72" value={value.custom} onChange={(custom) => onChange({ ...value, custom })} />
      )}
    </div>
  );
}

/** Segmented control version for the dashboard header. */
export function PeriodTabs({ value, onChange, presets }: { value: PeriodPreset; onChange: (p: PeriodPreset) => void; presets: PeriodPreset[] }) {
  return (
    <div role="tablist" aria-label="Period" className="inline-flex max-w-full overflow-x-auto rounded-lg border bg-card p-0.5 scrollbar-thin">
      {presets.map((p) => (
        <button
          key={p}
          role="tab"
          aria-selected={value === p}
          onClick={() => onChange(p)}
          className={cn(
            "whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
            value === p && "bg-primary text-primary-foreground hover:text-primary-foreground",
          )}
        >
          {PERIOD_LABEL[p]}
        </button>
      ))}
    </div>
  );
}
