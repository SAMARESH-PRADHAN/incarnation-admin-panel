import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductThumb({ src, alt, className }: { src?: string | undefined; alt: string; className?: string }) {
  return (
    <div className={cn("relative size-10 shrink-0 overflow-hidden rounded-lg border bg-surface", className)}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" className="size-full object-cover" />
      ) : (
        <ImageOff className="absolute inset-0 m-auto size-4 text-muted-foreground" aria-hidden />
      )}
    </div>
  );
}
