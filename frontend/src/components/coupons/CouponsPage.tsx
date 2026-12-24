import { useState } from "react";
import { Plus, Pencil, Trash2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar, FilterField } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { EmptyState } from "@/components/common/EmptyState";
import { Pill } from "@/components/common/StatusBadge";
import { Field } from "@/components/forms/Field";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { DataTable, type Column } from "@/components/tables/DataTable";
import {
  useCoupons,
  useCreateCoupon,
  useDeleteCoupon,
  useUpdateCoupon,
  type CouponItem,
} from "@/hooks/use-catalog";
import { ApiError } from "@/lib/api-client";
import { validateCoupon } from "@/lib/admin-validation";
import { formatDate, formatINR } from "@/lib/format";
import { exportToExcel } from "@/lib/export";
import { ExportButton } from "@/components/common/ExportButton";
import type { Coupon } from "@/types";

function toUiCoupon(c: CouponItem): Coupon & { usageCount: number; computedState: string } {
  return {
    id: c.id,
    code: c.code,
    description: "",
    minQuantity: 1,
    minOrderValue: c.minOrderAmount,
    discountType: c.type,
    discountValue: c.value,
    maxDiscount: c.maxDiscount,
    validFrom: c.validFrom,
    validUntil: c.validTo,
    usageLimit: c.usageLimit ?? 0,
    status: c.active ? "active" : "inactive",
    createdAt: c.validFrom,
    usageCount: c.usageCount,
    computedState: c.state,
  };
}

function newCoupon(): Coupon {
  const today = new Date().toISOString().slice(0, 10);
  const next = new Date();
  next.setDate(next.getDate() + 30);
  return {
    id: "",
    code: "",
    description: "",
    minQuantity: 1,
    minOrderValue: 0,
    discountType: "percentage",
    discountValue: 10,
    maxDiscount: null,
    validFrom: `${today}T00:00:00.000Z`,
    validUntil: `${next.toISOString().slice(0, 10)}T23:59:59.999Z`,
    usageLimit: 100,
    status: "active",
    createdAt: new Date().toISOString(),
  };
}

export function CouponsPage() {
  const { data, isLoading } = useCoupons();
  const updateCoupon = useUpdateCoupon();
  const deleteCoupon = useDeleteCoupon();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [deleting, setDeleting] = useState<Coupon | null>(null);

  const coupons = (data?.items ?? []).map(toUiCoupon);
  const filtered = coupons.filter(
    (c) =>
      `${c.code} ${c.description ?? ""}`.toLowerCase().includes(q.toLowerCase()) &&
      (status === "all" || c.computedState === status),
  );

  const state = (c: ReturnType<typeof toUiCoupon>) => {
    const s = c.computedState;
    return (
      <Pill tone={s === "active" ? "success" : s === "scheduled" ? "info" : "neutral"}>
        {s.charAt(0).toUpperCase() + s.slice(1)}
      </Pill>
    );
  };

  const actions = (c: ReturnType<typeof toUiCoupon>) => (
    <div className="flex items-center justify-end gap-1">
      <Switch
        aria-label={`Activate ${c.code}`}
        checked={c.status === "active"}
        onCheckedChange={async () => {
          try {
            await updateCoupon.mutateAsync({ id: c.id, active: c.status !== "active" });
            toast.success("Coupon status updated.");
          } catch (e) {
            toast.error(String(e));
          }
        }}
      />
      <Button variant="ghost" size="icon" aria-label={`Edit ${c.code}`} onClick={() => setEditing(c)}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Delete ${c.code}`} onClick={() => setDeleting(c)}>
        <Trash2 />
      </Button>
    </div>
  );

  const offer = (c: Coupon) => (c.discountType === "percentage" ? `${c.discountValue}%` : formatINR(c.discountValue));

  const columns: Column<ReturnType<typeof toUiCoupon>>[] = [
    {
      id: "code",
      header: "Coupon",
      sortValue: (c) => c.code,
      cell: (c) => (
        <div>
          <p className="font-mono text-sm font-semibold">{c.code}</p>
          <p className="max-w-64 truncate text-xs text-muted-foreground">{c.description}</p>
        </div>
      ),
    },
    {
      id: "offer",
      header: "Discount",
      sortValue: (c) => c.discountValue,
      cell: (c) => (
        <div className="tabular font-medium">
          {offer(c)}
          <p className="text-xs font-normal text-muted-foreground">
            {c.maxDiscount ? `Cap ${formatINR(c.maxDiscount)}` : "No cap"}
          </p>
        </div>
      ),
    },
    {
      id: "minimum",
      header: "Minimum order",
      cell: (c) => (
        <div>
          {c.minQuantity} pcs<p className="text-xs text-muted-foreground">{formatINR(c.minOrderValue)}</p>
        </div>
      ),
    },
    {
      id: "dates",
      header: "Validity",
      sortValue: (c) => c.validUntil,
      cell: (c) => (
        <div className="text-xs">
          {formatDate(c.validFrom)}
          <p className="text-muted-foreground">to {formatDate(c.validUntil)}</p>
        </div>
      ),
    },
    {
      id: "usage",
      header: "Usage",
      sortValue: (c) => c.usageCount,
      cell: (c) => (
        <span className="tabular">
          {c.usageCount} / {c.usageLimit || "∞"}
        </span>
      ),
    },
    { id: "status", header: "Status", cell: state },
    { id: "actions", header: "Actions", cell: actions },
  ];

  const exportExcel = async () =>
    exportToExcel("incarnation-coupons", [
      {
        name: "Coupons",
        rows: filtered.map((c) => ({
          Code: c.code,
          "Discount type": c.discountType,
          "Discount (%)": c.discountType === "percentage" ? c.discountValue : null,
          "Discount value (₹)": c.discountType === "fixed" ? c.discountValue : null,
          "Minimum quantity": c.minQuantity,
          "Minimum order value (₹)": c.minOrderValue,
          "Maximum discount (₹)": c.maxDiscount,
          "Usage count": c.usageCount,
          "Usage limit": c.usageLimit,
          Status: c.computedState,
          "Valid from": new Date(c.validFrom),
          "Expiry date": new Date(c.validUntil),
        })),
      },
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalogue"
        title="Coupon Codes"
        actions={
          <>
            <ExportButton action={exportExcel} disabled={!filtered.length} />
            <Button onClick={() => setEditing(newCoupon())}>
              <Plus /> Add coupon
            </Button>
          </>
        }
      />
      <FilterBar
        search={<SearchInput label="Search coupons" value={q} onChange={setQ} placeholder="Search code or description…" />}
        activeCount={Number(status !== "all")}
        onReset={() => {
          setQ("");
          setStatus("all");
        }}
      >
        <FilterField label="Status">
          <SimpleSelect
            ariaLabel="Coupon status"
            value={status}
            onChange={setStatus}
            options={["all", "active", "inactive", "scheduled", "expired", "exhausted"].map((v) => ({
              value: v,
              label: v === "all" ? "All statuses" : v.charAt(0).toUpperCase() + v.slice(1),
            }))}
          />
        </FilterField>
      </FilterBar>
      {isLoading ? (
        <div className="p-8 text-sm text-muted-foreground">Loading coupons…</div>
      ) : (
        <DataTable
          rows={filtered}
          columns={columns}
          getRowId={(c) => c.id}
          empty={<EmptyState icon={Ticket} title="No coupons found" />}
          mobileCard={(c) => (
            <div className="space-y-2">
              <div className="flex justify-between gap-2">
                <span className="font-mono font-semibold">{c.code}</span>
                {state(c)}
              </div>
              <p className="text-sm">
                {offer(c)} off · {c.minQuantity}+ pcs · {formatINR(c.minOrderValue)} minimum
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDate(c.validUntil)} · {c.usageCount} / {c.usageLimit || "∞"} used
              </p>
              {actions(c)}
            </div>
          )}
        />
      )}
      {editing && <CouponEditor key={editing.id || "new"} initial={editing} others={coupons} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.code ?? "coupon"}?`}
        description="Existing orders retain their original coupon discount."
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteCoupon.mutateAsync(deleting.id);
            toast.success("Coupon deleted.");
          } catch (e) {
            toast.error(String(e));
          }
        }}
      />
    </div>
  );
}

function CouponEditor({ initial, others, onClose }: { initial: Coupon; others: Coupon[]; onClose: () => void }) {
  const [d, setD] = useState(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const createCoupon = useCreateCoupon();
  const updateCoupon = useUpdateCoupon();
  const patch = (p: Partial<Coupon>) => setD((v) => ({ ...v, ...p }));
  const isEdit = Boolean(d.id);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = { ...d, code: d.code.trim().toUpperCase(), description: d.description?.trim() };
    const issues = validateCoupon(cleaned, others);
    setErrors(issues);
    if (issues.length) return;
    try {
      const payload = {
        code: cleaned.code,
        type: cleaned.discountType,
        value: cleaned.discountValue,
        minOrderAmount: cleaned.minOrderValue,
        maxDiscount: cleaned.maxDiscount,
        usageLimit: cleaned.usageLimit > 0 ? cleaned.usageLimit : null,
        validFrom: cleaned.validFrom,
        validTo: cleaned.validUntil,
        active: cleaned.status === "active",
      };
      if (isEdit) {
        await updateCoupon.mutateAsync({ id: d.id, ...payload });
      } else {
        await createCoupon.mutateAsync(payload);
      }
      toast.success("Coupon saved.");
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors([err.message]);
        return;
      }
      toast.error(err instanceof Error ? err.message : "Could not save coupon.");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit coupon" : "Add coupon"}</DialogTitle>
          <DialogDescription>{d.code || "New coupon"}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Coupon code" htmlFor="coupon-code" required>
              <Input id="coupon-code" value={d.code} onChange={(e) => patch({ code: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="Description" htmlFor="coupon-description">
              <Input id="coupon-description" value={d.description ?? ""} onChange={(e) => patch({ description: e.target.value })} />
            </Field>
            <Field label="Discount type">
              <SimpleSelect
                ariaLabel="Discount type"
                value={d.discountType}
                onChange={(v) => patch({ discountType: v === "fixed" ? "fixed" : "percentage" })}
                options={[
                  { value: "percentage", label: "Percentage (%)" },
                  { value: "fixed", label: "Fixed amount (₹)" },
                ]}
              />
            </Field>
            <Field label={d.discountType === "percentage" ? "Discount (%)" : "Discount (₹)"} htmlFor="coupon-discount">
              <Input
                id="coupon-discount"
                type="number"
                min="0"
                value={d.discountValue}
                onChange={(e) => patch({ discountValue: Number(e.target.value) })}
              />
            </Field>
            <Field label="Minimum quantity" htmlFor="coupon-qty">
              <Input
                id="coupon-qty"
                type="number"
                min="1"
                value={d.minQuantity}
                onChange={(e) => patch({ minQuantity: Number(e.target.value) })}
              />
            </Field>
            <Field label="Minimum order value (₹)" htmlFor="coupon-value">
              <Input
                id="coupon-value"
                type="number"
                min="0"
                value={d.minOrderValue}
                onChange={(e) => patch({ minOrderValue: Number(e.target.value) })}
              />
            </Field>
            <Field label="Maximum discount (₹)" htmlFor="coupon-cap">
              <Input
                id="coupon-cap"
                type="number"
                min="1"
                placeholder="No cap"
                value={d.maxDiscount ?? ""}
                onChange={(e) => patch({ maxDiscount: e.target.value ? Number(e.target.value) : null })}
              />
            </Field>
            <Field label="Usage limit" htmlFor="coupon-limit">
              <Input
                id="coupon-limit"
                type="number"
                min="1"
                value={d.usageLimit}
                onChange={(e) => patch({ usageLimit: Number(e.target.value) })}
              />
            </Field>
            <Field label="Valid from" htmlFor="coupon-from">
              <Input
                id="coupon-from"
                type="date"
                value={d.validFrom.slice(0, 10)}
                onChange={(e) => patch({ validFrom: e.target.value ? `${e.target.value}T00:00:00.000Z` : "" })}
              />
            </Field>
            <Field label="Valid until" htmlFor="coupon-until">
              <Input
                id="coupon-until"
                type="date"
                value={d.validUntil.slice(0, 10)}
                onChange={(e) => patch({ validUntil: e.target.value ? `${e.target.value}T23:59:59.999Z` : "" })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <Switch
              aria-label="Active coupon"
              checked={d.status === "active"}
              onCheckedChange={(active) => patch({ status: active ? "active" : "inactive" })}
            />
            Active
          </label>
          {errors.length > 0 && (
            <ul role="alert" className="text-sm text-destructive">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={createCoupon.isPending || updateCoupon.isPending}>
              Save coupon
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
