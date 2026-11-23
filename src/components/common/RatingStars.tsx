import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({ rating, className, size = "size-3.5" }: { rating: number; className?: string; size?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${rating.toFixed(1)} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(size, i <= Math.round(rating) ? "fill-brand text-brand" : "text-border")} aria-hidden />
      ))}
    </span>
  );
}
