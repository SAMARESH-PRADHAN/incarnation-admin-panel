import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/common/PageHeader";
import { PairSelector } from "./PairSelector";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { useDiscounts, useSaveDiscounts } from "@/hooks/use-catalog";
import { formatINR, formatDateTime } from "@/lib/format";
import { validateTiers, formatRange } from "@/lib/discount-validation";
import { findTier } from "@/lib/pricing";
import type { DiscountConfig, DiscountTier } from "@/types";

const tempId = (p: string) => `${p}-${crypto.randomUUID().slice(0, 8)}`;

export function DiscountsPage() {
  const { data, isLoading } = useDiscounts();
  const [pair, setPair] = useState({ categoryId: "medical", subcategoryId: "scrub-suit" });
  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading discounts…</div>;
  const configs = (data?.items ?? []) as unknown as (DiscountConfig & { basePrice: number | null })[];
  const existing = configs.find((d) => d.categoryId === pair.categoryId && d.subcategoryId === pair.subcategoryId);
  const base = existing?.basePrice ?? 0;
  const initial = existing ?? { id: tempId("DSC"), ...pair, active: true, tiers: [], updatedAt: new Date().toISOString() };
  return (
    <DiscountEditor
      key={`${pair.categoryId}:${pair.subcategoryId}`}
      initial={initial}
      exists={!!existing}
      base={base}
      onPairChange={(categoryId, subcategoryId) => setPair({ categoryId, subcategoryId })}
    />
  );
}
function DiscountEditor({ initial, exists, base, onPairChange }: { initial: DiscountConfig; exists: boolean; base: number; onPairChange: (c: string, s: string) => void }) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pendingPair, setPendingPair] = useState<{ c: string; s: string } | null>(null);
  const [qty, setQty] = useState(25);
  const saveMutation = useSaveDiscounts();
  const patch = (id: string, changes: Partial<DiscountTier>) => { setDraft((d) => ({ ...d, tiers: d.tiers.map((t) => t.id === id ? { ...t, ...changes } : t) })); setDirty(true); };
  const save = async () => {
    const issues = validateTiers(draft.tiers).map((i) => i.message); setErrors(issues); if (issues.length) return;
    try {
      await saveMutation.mutateAsync({
        categoryId: draft.categoryId,
        subcategoryId: draft.subcategoryId,
        tiers: draft.tiers as unknown as { minQty: number; discountPercent: number }[],
      });
      setDirty(false);
      toast.success("Quantity discounts saved.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save discounts.");
    }
  };
  const tier = draft.active ? findTier(draft.tiers, qty) : undefined;
  const effective = tier ? Math.min(tier.pricePerPc, base) : base;
  return <div className="space-y-6">
    <PageHeader eyebrow="Catalogue" title="Quantity Discounts" actions={<Button disabled={!dirty && exists} onClick={save}><Save /> Save changes</Button>} />
    <PairSelector categoryId={draft.categoryId} subcategoryId={draft.subcategoryId} onChange={(c, s) => dirty ? setPendingPair({ c, s }) : onPairChange(c, s)} />
    <div className="flex items-center justify-between gap-4 border-y py-4"><div><h2 className="text-sm font-semibold">Quantity pricing</h2><p className="mt-1 text-xs text-muted-foreground">{dirty ? "Unsaved changes" : exists ? `Updated ${formatDateTime(draft.updatedAt)}` : "No saved tiers"}</p></div><Switch aria-label="Enable quantity discounts" checked={draft.active} onCheckedChange={(active) => { setDraft((d) => ({ ...d, active })); setDirty(true); }} /></div>
    {errors.length > 0 && <ul role="alert" className="text-sm text-destructive">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
    <div className="space-y-4">{draft.tiers.map((t, index) => <div key={t.id} className="grid gap-3 border-b pb-4 sm:grid-cols-[1fr_1fr_1fr_auto_auto] sm:items-end">
      <label className="space-y-1.5 text-xs">Minimum quantity<Input aria-label={`Tier ${index + 1} minimum`} type="number" min="1" step="1" value={t.minQty} onChange={(e) => patch(t.id, { minQty: Number(e.target.value) })} /></label>
      <label className="space-y-1.5 text-xs">Maximum quantity<Input aria-label={`Tier ${index + 1} maximum`} type="number" min={t.minQty} step="1" placeholder="No upper limit" value={t.maxQty ?? ""} onChange={(e) => patch(t.id, { maxQty: e.target.value === "" ? null : Number(e.target.value) })} /></label>
      <label className="space-y-1.5 text-xs">Price / piece (₹)<Input aria-label={`Tier ${index + 1} price`} type="number" min="0" step="0.01" value={t.pricePerPc} onChange={(e) => patch(t.id, { pricePerPc: Number(e.target.value) })} /></label>
      <div className="flex h-9 items-center gap-2"><Switch aria-label={`Enable tier ${index + 1}`} checked={t.active} onCheckedChange={(active) => patch(t.id, { active })} /><span className="text-xs text-muted-foreground">Active</span></div>
      <Button variant="ghost" size="icon" aria-label={`Remove tier ${index + 1}`} onClick={() => setDeleting(t.id)}><Trash2 /></Button>
    </div>)}</div>
    {!draft.tiers.length && <p className="py-4 text-sm text-muted-foreground">No quantity tiers.</p>}
    <Button variant="outline" onClick={() => { const last = draft.tiers.at(-1); setDraft((d) => ({ ...d, tiers: [...d.tiers, { id: tempId("DST"), minQty: (last?.maxQty ?? last?.minQty ?? 0) + 1, maxQty: null, pricePerPc: base, active: true }] })); setDirty(true); }}><Plus /> Add tier</Button>
    <section className="border-t pt-6"><h2 className="mb-3 font-display text-2xl">Price preview</h2><div className="grid gap-4 sm:grid-cols-3"><label className="space-y-2 text-xs">Quantity<Input aria-label="Preview quantity" type="number" min="1" step="1" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} /></label><div><p className="text-xs text-muted-foreground">Price / piece · {tier ? `${formatRange(tier)} pcs` : "Catalogue price"}</p><p className="mt-2 font-display text-2xl">{formatINR(effective, true)}</p></div><div><p className="text-xs text-muted-foreground">Base total · before print and GST</p><p className="mt-2 font-display text-2xl">{formatINR(effective * qty, true)}</p></div></div></section>
    <ConfirmDialog open={!!pendingPair} onOpenChange={(o) => !o && setPendingPair(null)} title="Discard unsaved changes?" description="Your quantity pricing edits have not been saved." confirmLabel="Discard changes" onConfirm={() => { if (pendingPair) onPairChange(pendingPair.c, pendingPair.s); }} />
    <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Remove quantity tier?" description="Existing orders keep their original prices." onConfirm={() => { setDraft((d) => ({ ...d, tiers: d.tiers.filter((t) => t.id !== deleting) })); setDirty(true); }} />
  </div>;
}
