import { CalendarIcon } from "lucide-react";
import type { DateRange as DayPickerRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PickerRange {
  from?: Date | undefined;
  to?: Date | undefined;
}

export function DateRangePicker({
  value,
  onChange,
  placeholder = "Pick a date range",
  className,
}: {
  value: PickerRange;
  onChange: (r: PickerRange) => void;
  placeholder?: string;
  className?: string;
}) {
  const label = value.from ? (value.to ? `${formatDate(value.from)} – ${formatDate(value.to)}` : formatDate(value.from)) : placeholder;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("h-9 w-full justify-start rounded-lg bg-card text-left font-normal", !value.from && "text-muted-foreground", className)}>
          <CalendarIcon className="text-muted-foreground" />
          <span className="truncate">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          numberOfMonths={2}
          selected={value.from ? ({ from: value.from, to: value.to } as DayPickerRange) : undefined}
          onSelect={(r) => onChange({ from: r?.from, to: r?.to })}
          disabled={{ after: new Date() }}
          className="pointer-events-auto p-3"
        />
        {value.from && (
          <div className="flex justify-end border-t p-2">
            <Button size="sm" variant="ghost" onClick={() => onChange({})}>
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
