import { useState } from "react";
import { Plus, Save, Trash2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/common/PageHeader";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { PairSelector } from "./PairSelector";
import { usePrintSettings, useSavePrintSettings } from "@/hooks/use-catalog";
import { DEFAULT_PRINT_TYPES } from "@/config/print-types";
import { validatePrintSetting } from "@/lib/admin-validation";
import { formatDateTime } from "@/lib/format";
import type { PrintSetting, PrintTypeConfig } from "@/types";

const tempId = (p: string) => `${p}-${crypto.randomUUID().slice(0, 8)}`;

function freshSetting(categoryId: string, subcategoryId: string): PrintSetting {
  return {
    id: tempId("PRS"),
    categoryId,
    subcategoryId,
    updatedAt: new Date().toISOString(),
    printTypes: DEFAULT_PRINT_TYPES.map((t) => ({
      id: tempId("PRT"),
      key: t.key,
      name: t.name,
      active: true,
      options: t.options.map((o) => ({ ...o, id: tempId("PRO"), active: true })),
    })),
  };
}

export function PrintSettingsPage() {
  const { data, isLoading } = usePrintSettings();
  const [pair, setPair] = useState({ categoryId: "medical", subcategoryId: "scrub-suit" });
  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading print settings…</div>;
  const settings = (data?.items ?? []) as unknown as PrintSetting[];
  const existing = settings.find((s) => s.categoryId === pair.categoryId && s.subcategoryId === pair.subcategoryId);
  return (
    <PrintEditor
      key={`${pair.categoryId}:${pair.subcategoryId}`}
      initial={existing ?? freshSetting(pair.categoryId, pair.subcategoryId)}
      exists={!!existing}
      onPairChange={(categoryId, subcategoryId) => setPair({ categoryId, subcategoryId })}
    />
  );
}
function PrintEditor({ initial, exists, onPairChange }: { initial: PrintSetting; exists: boolean; onPairChange: (c: string, s: string) => void }) {
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [pendingPair, setPendingPair] = useState<{ c: string; s: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const saveMutation = useSavePrintSettings();
  const update = (id: string, patch: Partial<PrintTypeConfig>) => { setDraft((d) => ({ ...d, printTypes: d.printTypes.map((t) => t.id === id ? { ...t, ...patch } : t) })); setDirty(true); };
  const save = async () => {
    const issues = validatePrintSetting(draft); setErrors(issues); if (issues.length) return;
    try {
      await saveMutation.mutateAsync({
        categoryId: draft.categoryId,
        subcategoryId: draft.subcategoryId,
        printTypes: draft.printTypes as unknown as { id: string; name: string; enabled: boolean; pricePerPiece: number }[],
      });
      setDirty(false);
      toast.success("Print settings saved.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save print settings.");
    }
  };
  return <div className="space-y-6">
    <PageHeader eyebrow="Catalogue" title="Print Settings" actions={<Button onClick={save} disabled={!dirty && exists}><Save /> Save changes</Button>} />
    <PairSelector categoryId={draft.categoryId} subcategoryId={draft.subcategoryId} onChange={(c, s) => dirty ? setPendingPair({ c, s }) : onPairChange(c, s)} />
    <div className="flex flex-wrap justify-between gap-2 border-b pb-3 text-xs text-muted-foreground"><span><Printer className="mr-1 inline size-3.5" />{draft.printTypes.filter((t) => t.active).length} active print types</span><span>{dirty ? "Unsaved changes" : exists ? `Updated ${formatDateTime(draft.updatedAt)}` : "New configuration"}</span></div>
    {errors.length > 0 && <ul role="alert" className="space-y-1 text-sm text-destructive">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
    <div className="space-y-6">{draft.printTypes.map((t) => <section key={t.id} className="border-b pb-6">
      <header className="mb-4 flex items-center gap-3"><h2 className="flex-1 font-display text-2xl">{t.name}</h2><span className="text-xs text-muted-foreground">{t.active ? "Enabled" : "Disabled"}</span><Switch aria-label={`Enable ${t.name}`} checked={t.active} onCheckedChange={(active) => update(t.id, { active })} /></header>
      {t.key === "none" ? <p className="text-sm text-muted-foreground">₹0 / piece</p> : <>
        <div className="hidden grid-cols-[1fr_1fr_130px_100px_36px] gap-3 pb-2 text-xs text-muted-foreground sm:grid"><span>Option name</span><span>Print size / specification</span><span>Price / piece (₹)</span><span>Enabled</span><span /></div>
        <div className="space-y-3">{t.options.map((o) => <div key={o.id} className="grid grid-cols-2 items-center gap-3 border-b pb-3 sm:grid-cols-[1fr_1fr_130px_100px_36px]">
          <Input aria-label={`${t.name} option name ${o.id}`} value={o.name} onChange={(e) => update(t.id, { options: t.options.map((v) => v.id === o.id ? { ...v, name: e.target.value } : v) })} />
          <Input aria-label={`${o.name} size ${o.id}`} placeholder="Size / specification" value={o.size ?? ""} onChange={(e) => update(t.id, { options: t.options.map((v) => v.id === o.id ? { ...v, size: e.target.value } : v) })} />
          <Input type="number" min="0" step="0.01" aria-label={`${t.name} ${o.name} price ${o.id}`} value={o.pricePerPc} onChange={(e) => update(t.id, { options: t.options.map((v) => v.id === o.id ? { ...v, pricePerPc: e.target.value === "" ? NaN : Number(e.target.value) } : v) })} />
          <div className="flex items-center justify-between gap-2"><Switch disabled={!t.active} aria-label={`Enable ${t.name} ${o.name} ${o.id}`} checked={o.active} onCheckedChange={(active) => update(t.id, { options: t.options.map((v) => v.id === o.id ? { ...v, active } : v) })} /><Button variant="ghost" size="icon" className="sm:hidden" aria-label={`Remove ${o.name} ${o.id}`} onClick={() => setDeleting(o.id)}><Trash2 /></Button></div>
          <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label={`Remove ${o.name} ${o.id}`} onClick={() => setDeleting(o.id)}><Trash2 /></Button>
        </div>)}</div>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => update(t.id, { options: [...t.options, { id: tempId("PRO"), name: "New option", size: "", pricePerPc: 0, active: true }] })}><Plus /> Add option</Button>
      </>}
    </section>)}</div>
    <ConfirmDialog open={!!pendingPair} onOpenChange={(o) => !o && setPendingPair(null)} title="Discard unsaved changes?" description="Your print edits have not been saved." confirmLabel="Discard changes" onConfirm={() => { if (pendingPair) onPairChange(pendingPair.c, pendingPair.s); }} />
    <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Remove print option?" description="Existing orders keep their original print specification." onConfirm={() => { setDraft((d) => ({ ...d, printTypes: d.printTypes.map((t) => ({ ...t, options: t.options.filter((o) => o.id !== deleting) })) })); setDirty(true); }} />
  </div>;
}
