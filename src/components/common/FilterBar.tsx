import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Responsive filter row: search always visible, other filters inline on large screens
 * and inside a bottom-sheet drawer on smaller screens.
 */
export function FilterBar({
  search,
  children,
  activeCount = 0,
  onReset,
  trailing,
}: {
  search?: React.ReactNode;
  children?: React.ReactNode;
  activeCount?: number;
  onReset?: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="card-surface flex flex-col gap-3 p-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">{search}</div>
        {children && (
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 lg:hidden">
                <SlidersHorizontal />
                Filters
                {activeCount > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">{activeCount}</span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
              <SheetHeader>
                <SheetTitle className="font-display text-2xl font-normal">Filters</SheetTitle>
                <SheetDescription>Narrow down the list. Filters apply instantly.</SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4 pb-2 sm:grid-cols-2">{children}</div>
              <SheetFooter>
                {onReset && (
                  <Button variant="outline" onClick={onReset}>
                    <RotateCcw /> Reset Filters
                  </Button>
                )}
              </SheetFooter>
            </SheetContent>
          </Sheet>
        )}
        {onReset && (
          <Button variant="ghost" size="sm" className={cn("hidden h-9 lg:inline-flex", activeCount === 0 && "text-muted-foreground")} onClick={onReset}>
            <RotateCcw /> Reset Filters
          </Button>
        )}
        {trailing}
      </div>
      {children && <div className="hidden flex-wrap items-end gap-3 lg:flex">{children}</div>}
    </div>
  );
}

export function FilterField({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 lg:w-44", className)}>
      <Label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
