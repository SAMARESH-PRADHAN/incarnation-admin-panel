import { useState } from "react";
import { Save, Store, UserRound, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/common/PageHeader";
import { Field } from "@/components/forms/Field";
import { useStoreSettings, useUpdateStoreSettings, type StoreSettingsData } from "@/hooks/use-catalog";
import { validateSettings } from "@/lib/admin-validation";

export function SettingsPage() {
  const { data, isLoading, isError } = useStoreSettings();
  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading settings…</div>;
  if (isError || !data) return <div className="p-8 text-sm text-destructive">Could not load settings.</div>;
  return <SettingsEditor key={JSON.stringify(data)} initial={data} />;
}

function SettingsEditor({ initial }: { initial: StoreSettingsData }) {
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const updateMutation = useUpdateStoreSettings();
  const dirty = JSON.stringify(initial) !== JSON.stringify(d);
  const patch = (p: Partial<StoreSettingsData>) => setD((v) => ({ ...v, ...p }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = {
      ...d,
      storeName: d.storeName.trim(),
      adminName: d.adminName.trim(),
      adminEmail: d.adminEmail.trim(),
    };
    const issues = validateSettings({
      ...clean,
      lowStockAlert: clean.lowStockAlert > 0,
    });
    setErrors(issues);
    if (issues.length) return;
    try {
      await updateMutation.mutateAsync(clean);
      toast.success("Settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    }
  };

  return (
    <form onSubmit={save} className="space-y-8" noValidate>
      <PageHeader
        title="Settings"
        eyebrow="Administration"
        actions={
          <Button type="submit" disabled={!dirty || updateMutation.isPending}>
            <Save /> {updateMutation.isPending ? "Saving…" : "Save changes"}
          </Button>
        }
      />
      <section className="grid gap-5 border-b pb-8 md:grid-cols-[220px_1fr]">
        <div>
          <Store className="mb-3 size-5 text-brand" />
          <h2 className="font-display text-2xl">Store information</h2>
        </div>
        <Field label="Store name" htmlFor="store-name" required>
          <Input id="store-name" value={d.storeName} onChange={(e) => patch({ storeName: e.target.value })} />
        </Field>
      </section>
      <section className="grid gap-5 border-b pb-8 md:grid-cols-[220px_1fr]">
        <div>
          <UserRound className="mb-3 size-5 text-info" />
          <h2 className="font-display text-2xl">Admin profile</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Admin name" htmlFor="admin-name" required>
            <Input id="admin-name" value={d.adminName} onChange={(e) => patch({ adminName: e.target.value })} />
          </Field>
          <Field label="Admin email" htmlFor="admin-email" required>
            <Input
              id="admin-email"
              type="email"
              value={d.adminEmail}
              onChange={(e) => patch({ adminEmail: e.target.value })}
            />
          </Field>
        </div>
      </section>
      <section className="grid gap-5 pb-8 md:grid-cols-[220px_1fr]">
        <div>
          <Receipt className="mb-3 size-5 text-success" />
          <h2 className="font-display text-2xl">Tax & preferences</h2>
        </div>
        <div className="space-y-5">
          <Field label="GST rate (%)" htmlFor="gst-rate">
            <Input
              id="gst-rate"
              className="max-w-48"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={d.gstRate}
              onChange={(e) => patch({ gstRate: Number(e.target.value) })}
            />
          </Field>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Low stock alerts</span>
            <Switch
              aria-label="Low stock alerts"
              checked={d.lowStockAlert > 0}
              onCheckedChange={(on) => patch({ lowStockAlert: on ? 25 : 0 })}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Existing orders retain their original GST and invoice amounts.
          </p>
        </div>
      </section>
      {errors.length > 0 && (
        <ul role="alert" className="text-sm text-destructive">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </form>
  );
}
