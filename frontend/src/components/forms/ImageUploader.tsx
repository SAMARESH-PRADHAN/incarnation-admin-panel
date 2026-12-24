import { useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { compressImage } from "@/lib/image";
import { uploadProductImage } from "@/hooks/use-catalog";
import { MAX_IMAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Up to 4 product images with preview, replace, remove and "set as cover". */
export function ImageUploader({ images, onChange, invalid }: { images: string[]; onChange: (imgs: string[]) => void; invalid?: boolean }) {
  const addRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const readFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith("image/"));
    if (valid.length !== files.length) toast.error("Only image files are supported.");
    setBusy(true);
    try {
      const results = await Promise.all(
        valid.map(async (f) => {
          const blob = await compressImage(f);
          const uploaded = await uploadProductImage(blob);
          return uploaded.publicUrl;
        }),
      );
      return results;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image upload failed.");
      return [];
    } finally {
      setBusy(false);
    }
  };

  const onAdd = async (list: FileList | null) => {
    if (!list?.length) return;
    const room = MAX_IMAGES - images.length;
    const files = Array.from(list);
    if (files.length > room) toast.error(`Product image maximum is ${MAX_IMAGES}. ${room === 0 ? "Remove an image first." : `Only ${room} more can be added.`}`);
    const urls = await readFiles(files.slice(0, room));
    if (urls.length) onChange([...images, ...urls]);
  };

  const onReplace = async (list: FileList | null) => {
    if (!list?.[0] || replaceIndex === null) return;
    const [url] = await readFiles([list[0]]);
    if (url) onChange(images.map((img, i) => (i === replaceIndex ? url : img)));
    setReplaceIndex(null);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((src, i) => (
          <figure key={i} className="group relative aspect-square overflow-hidden rounded-xl border bg-surface">
            <img src={src} alt={`Product image ${i + 1}`} className="size-full object-cover" />
            {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">Cover</span>}
            <div className="absolute inset-x-2 bottom-2 flex justify-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              {i !== 0 && (
                <Button type="button" size="icon" variant="secondary" className="size-8" aria-label={`Set image ${i + 1} as cover`} onClick={() => onChange([src, ...images.filter((_, k) => k !== i)])}>
                  <Star />
                </Button>
              )}
              <Button type="button" size="icon" variant="secondary" className="size-8" aria-label={`Replace image ${i + 1}`} onClick={() => { setReplaceIndex(i); replaceRef.current?.click(); }}>
                <RefreshCw />
              </Button>
              <Button type="button" size="icon" variant="secondary" className="size-8 hover:text-destructive" aria-label={`Remove image ${i + 1}`} onClick={() => onChange(images.filter((_, k) => k !== i))}>
                <Trash2 />
              </Button>
            </div>
          </figure>
        ))}
        {images.length < MAX_IMAGES && (
          <button
            type="button"
            onClick={() => addRef.current?.click()}
            disabled={busy}
            className={cn(
              "flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-surface/60 text-xs text-muted-foreground transition-colors hover:border-ring hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              invalid && "border-destructive",
            )}
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
            <span className="font-medium">Upload image</span>
            <span className="tabular">{images.length}/{MAX_IMAGES}</span>
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">JPG, PNG or WEBP. Up to {MAX_IMAGES} images — the first image is the cover. Images are optimised automatically.</p>
      <input ref={addRef} data-testid="image-upload-input" type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onAdd(e.target.files); e.target.value = ""; }} />
      <input ref={replaceRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onReplace(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
