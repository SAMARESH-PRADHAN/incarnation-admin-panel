import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function TrendIndicator({ change, invert = false, label = "vs previous period" }: { change: number | null; invert?: boolean; label?: string }) {
  if (change === null) return <span className="text-xs text-muted-foreground">New this period</span>;
  const up = change > 0.05;
  const down = change < -0.05;
  const good = invert ? down : up;
  const bad = invert ? up : down;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular",
          good && "bg-success-soft text-success",
          bad && "bg-danger-soft text-danger",
          !good && !bad && "bg-neutral-soft text-muted-foreground",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {Math.abs(change).toFixed(1)}%
        <span className="sr-only">{up ? "increase" : down ? "decrease" : "no change"}</span>
      </span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  change,
  invert,
  hint,
  className,
  featured,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  change?: number | null | undefined;
  invert?: boolean;
  hint?: React.ReactNode;
  className?: string;
  featured?: boolean;
}) {
  return (
    <div
      className={cn(
        "card-surface interactive-lift group relative flex min-w-0 flex-col gap-3 p-5",
        featured && "bg-primary text-primary-foreground [&_.stat-muted]:text-primary-foreground/60",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground stat-muted")}>{label}</p>
        {Icon && (
          <span className={cn("grid size-8 place-items-center rounded-lg bg-secondary text-foreground/70", featured && "bg-primary-foreground/10 text-primary-foreground")}>
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="font-display text-3xl leading-none tabular">{value}</p>
      <div className="min-h-5">
        {change !== undefined ? <TrendIndicator change={change} invert={invert ?? false} /> : hint ? <span className="stat-muted text-xs text-muted-foreground">{hint}</span> : null}
      </div>
    </div>
  );
}
