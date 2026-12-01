import { useState } from "react";
import { Save, RotateCcw, Store, UserRound, Receipt, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/common/PageHeader";
import { Field } from "@/components/forms/Field";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { useSettings } from "@/hooks/use-store";
import { SettingsService } from "@/services";
import { seedDemoData } from "@/data/seed";
import { validateSettings } from "@/lib/admin-validation";
import type { AdminSettings } from "@/types";

export function SettingsPage() {
  const settings = useSettings();
  return <SettingsEditor key={JSON.stringify(settings)} initial={settings} />;
}
function SettingsEditor({ initial }: { initial: AdminSettings }) {
  const [d, setD] = useState(initial); const [errors, setErrors] = useState<string[]>([]); const [resetting, setResetting] = useState(false);
  const dirty = JSON.stringify(initial) !== JSON.stringify(d);
  const patch = (p: Partial<AdminSettings>) => setD((v) => ({ ...v, ...p }));
  const save = (e: React.FormEvent) => { e.preventDefault(); const clean = { ...d, storeName: d.storeName.trim(), adminName: d.adminName.trim(), adminEmail: d.adminEmail.trim() }; const issues = validateSettings(clean); setErrors(issues); if (issues.length) return; try { SettingsService.update(clean); toast.success("Settings saved."); } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save settings."); } };
  return <form onSubmit={save} className="space-y-8" noValidate><PageHeader title="Settings" eyebrow="Administration" actions={<Button type="submit" disabled={!dirty}><Save /> Save changes</Button>} />
    <section className="grid gap-5 border-b pb-8 md:grid-cols-[220px_1fr]"><div><Store className="mb-3 size-5 text-brand" /><h2 className="font-display text-2xl">Store information</h2></div><Field label="Store name" htmlFor="store-name" required><Input id="store-name" value={d.storeName} onChange={(e) => patch({ storeName: e.target.value })} /></Field></section>
    <section className="grid gap-5 border-b pb-8 md:grid-cols-[220px_1fr]"><div><UserRound className="mb-3 size-5 text-info" /><h2 className="font-display text-2xl">Admin profile</h2></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Admin name" htmlFor="admin-name" required><Input id="admin-name" value={d.adminName} onChange={(e) => patch({ adminName: e.target.value })} /></Field><Field label="Admin email" htmlFor="admin-email" required><Input id="admin-email" type="email" value={d.adminEmail} onChange={(e) => patch({ adminEmail: e.target.value })} /></Field></div></section>
    <section className="grid gap-5 border-b pb-8 md:grid-cols-[220px_1fr]"><div><Receipt className="mb-3 size-5 text-success" /><h2 className="font-display text-2xl">Tax & preferences</h2></div><div className="space-y-5"><Field label="GST rate (%)" htmlFor="gst-rate"><Input id="gst-rate" className="max-w-48" type="number" min="0" max="100" step="0.01" value={d.gstRate} onChange={(e) => patch({ gstRate: Number(e.target.value) })} /></Field><label className="flex items-center justify-between gap-4 text-sm"><span>Low stock alerts</span><Switch aria-label="Low stock alerts" checked={d.lowStockAlert} onCheckedChange={(lowStockAlert) => patch({ lowStockAlert })} /></label><p className="text-xs text-muted-foreground">Existing orders retain their original GST and invoice amounts.</p></div></section>
    {errors.length > 0 && <ul role="alert" className="text-sm text-destructive">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
    <section className="grid gap-5 md:grid-cols-[220px_1fr]"><div><AlertTriangle className="mb-3 size-5 text-destructive" /><h2 className="font-display text-2xl">Reset demo data</h2></div><div><p className="mb-4 text-sm text-muted-foreground">Permanently replace all products, orders, customers, payments, reviews, pricing and settings in this browser with the original demo data.</p><Button type="button" variant="destructive" onClick={() => setResetting(true)}><RotateCcw /> Reset demo data</Button></div></section>
    <ConfirmDialog open={resetting} onOpenChange={setResetting} title="Replace all saved data?" description="All locally created and edited records will be lost. Your sign-in session will stay active." confirmLabel="Reset all demo data" onConfirm={() => { try { seedDemoData({ force: true }); toast.success("Demo data restored."); } catch (e) { toast.error(e instanceof Error ? e.message : "Reset failed."); } }} />
  </form>;
}
