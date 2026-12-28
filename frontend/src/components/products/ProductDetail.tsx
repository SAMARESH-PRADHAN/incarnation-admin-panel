import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight, ImageOff, Maximize2, Pencil, Power, PowerOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, SectionCard } from "@/components/common/PageHeader";
import { ActiveBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { useDeleteProduct, useProduct, useToggleProductStatus } from "@/hooks/use-catalog";
import { categoryName, subcategoryName } from "@/config/categories";
import { discountPercent } from "@/lib/pricing";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { KIND_META, isStandard, toBaseProduct } from "./product-kind";
import type { ProductKind } from "@/types";

export function ProductDetail({ kind, id }: { kind: ProductKind; id: string }) {
  const { data, isLoading } = useProduct(id);
  const toggleStatus = useToggleProductStatus();
  const deleteMutation = useDeleteProduct();
  const product = data?.item ? toBaseProduct(data.item) : undefined;
  const navigate = useNavigate();
  const meta = KIND_META[kind];
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const back = () => (kind === "standard" ? navigate({ to: "/admin/products" }) : navigate({ to: "/admin/exclusive-products" }));

  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading product…</div>;

  if (!product) {
    return (
      <div className="card-surface">
        <EmptyState
          title="Product not found"
          description="It may have been deleted. Head back to the list to continue."
          actions={<Button onClick={() => void back()}><ArrowLeft /> Back to {meta.plural}</Button>}
        />
      </div>
    );
  }

  const std = isStandard(product) ? product : undefined;
  const perf = undefined as { units: number; revenue: number } | undefined;
  const images = product.images;
  const current = images[active];

  const toggle = async () => {
    const nextActive = product.status !== "active";
    await toggleStatus.mutateAsync({ id: product.id, active: nextActive });
    toast.success(`${meta.singular} ${nextActive ? "activated" : "deactivated"} successfully.`);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <button type="button" onClick={() => void back()} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Back to {meta.plural}
      </button>
      <PageHeader
        eyebrow={<span className="font-mono normal-case tracking-normal">{product.code}</span>}
        title={product.name}
        description={std ? `${categoryName(std.categoryId)} → ${subcategoryName(std.categoryId, std.subcategoryId)}` : "Incarnation Exclusive · Ready-made"}
        actions={
          <>
            <Button variant="outline" onClick={toggle}>{product.status === "active" ? <><PowerOff /> Deactivate</> : <><Power /> Activate</>}</Button>
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete</Button>
            {kind === "standard" ? (
              <Button asChild><Link to="/admin/products/$id/edit" params={{ id: product.id }}><Pencil /> Edit</Link></Button>
            ) : (
              <Button asChild><Link to="/admin/exclusive-products/$id/edit" params={{ id: product.id }}><Pencil /> Edit</Link></Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="card-surface group relative aspect-square overflow-hidden">
            {current ? (
              <>
                <img src={current} alt={`${product.name} — image ${active + 1}`} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                <Button variant="secondary" size="icon" className="absolute right-3 top-3" onClick={() => setLightbox(true)} aria-label="Open full-screen gallery"><Maximize2 /></Button>
              </>
            ) : (
              <div className="grid size-full place-items-center text-muted-foreground"><ImageOff className="size-8" /></div>
            )}
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {images.map((src, i) => (
                <button key={i} type="button" onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} aria-current={i === active} className={cn("aspect-square overflow-hidden rounded-xl border-2 transition-all", i === active ? "border-primary" : "border-transparent opacity-70 hover:opacity-100")}>
                  <img src={src} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <SectionCard>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Final price</p>
                <p className="mt-1 font-display text-5xl tabular">{formatINR(product.finalPrice)}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="line-through">{formatINR(product.originalPrice)}</span>
                  {discountPercent(product.originalPrice, product.finalPrice) > 0 && <span className="ml-2 font-medium text-success">{discountPercent(product.originalPrice, product.finalPrice)}% off</span>}
                </p>
              </div>
              <ActiveBadge status={product.status} />
            </div>
            <dl className="mt-5 grid grid-cols-2 divide-x rounded-xl border text-center">
              {[
                ["Original Price", formatINR(product.originalPrice)],
                // ["Price", formatINR(product.price)],
                ["Final Price", formatINR(product.finalPrice)],
              ].map(([k, v]) => (
                <div key={k} className="p-3">
                  <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</dt>
                  <dd className="mt-1 font-medium tabular">{v}</dd>
                </div>
              ))}
            </dl>
            {product.description && <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{product.description}</p>}
          </SectionCard>

          <SectionCard title="Product Overview">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {(Object.entries(product.overview) as [string, string][]).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">{k === "gsm" ? "GSM" : k}</dt>
                  <dd className="mt-0.5 text-sm font-medium capitalize-first">{v || "—"}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>

          <SectionCard title="Performance" description="Calculated from orders">
            <dl className="grid grid-cols-3 gap-4">
              <div><dt className="text-xs text-muted-foreground">Orders</dt><dd className="font-display text-2xl tabular">{formatNumber(perf?.orders ?? 0)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Units sold</dt><dd className="font-display text-2xl tabular">{formatNumber(perf?.units ?? 0)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Revenue</dt><dd className="font-display text-2xl tabular">{formatINR(perf?.revenue ?? 0)}</dd></div>
            </dl>
          </SectionCard>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <SectionCard title="Wash Care"><PointList points={product.washCare} /></SectionCard>
        <SectionCard title="Design Guidelines"><PointList points={product.designGuidelines} /></SectionCard>
      </div>

      <SectionCard>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-muted-foreground">Created</dt><dd className="font-medium">{formatDateTime(product.createdAt)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Last updated</dt><dd className="font-medium">{formatDateTime(product.updatedAt)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Record ID</dt><dd className="font-mono text-xs">{product.id}</dd></div>
        </dl>
      </SectionCard>

      <Dialog open={lightbox} onOpenChange={setLightbox}>
        <DialogContent className="max-w-4xl border-0 bg-card p-2 sm:rounded-2xl">
          <DialogTitle className="sr-only">{product.name} gallery</DialogTitle>
          {current && <img src={current} alt={`${product.name} — image ${active + 1}`} className="max-h-[80vh] w-full rounded-xl object-contain" />}
          {images.length > 1 && (
            <div className="flex items-center justify-between px-2 pb-1">
              <Button variant="ghost" size="icon" onClick={() => setActive((a) => (a - 1 + images.length) % images.length)} aria-label="Previous image"><ChevronLeft /></Button>
              <span className="text-xs tabular text-muted-foreground">{active + 1} / {images.length}</span>
              <Button variant="ghost" size="icon" onClick={() => setActive((a) => (a + 1) % images.length)} aria-label="Next image"><ChevronRight /></Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${meta.singular}?`}
        description={<>“{product.name}” will be permanently removed. This action cannot be undone.</>}
        onConfirm={async () => {
          await deleteMutation.mutateAsync(product.id);
          toast.success(`${meta.singular} deleted successfully.`);
          void back();
        }}
      />
    </div>
  );
}

function PointList({ points }: { points: string[] }) {
  if (!points.length) return <p className="text-sm text-muted-foreground">No points added.</p>;
  return (
    <ol className="space-y-2.5">
      {points.map((p, i) => (
        <li key={i} className="flex gap-3 text-sm">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-medium tabular">{i + 1}</span>
          <span>{p}</span>
        </li>
      ))}
    </ol>
  );
}
