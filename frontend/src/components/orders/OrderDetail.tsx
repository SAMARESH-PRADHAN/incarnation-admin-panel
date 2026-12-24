import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileDown, FileText, Mail, MapPin, Phone, RefreshCw, SearchX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionCard } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { OrderStatusBadge, PaymentStatusBadge, ORDER_META } from "@/components/common/StatusBadge";
import { ProductThumb } from "@/components/common/ProductThumb";
import { StatusUpdateDialog } from "./StatusUpdateDialog";
import { useSettings } from "@/hooks/use-store";
import { useOrder, getOrderFileDownloadUrl } from "@/hooks/use-operations";
import { ORDER_STATUS_LABEL } from "@/config/order-status";
import { categoryName, subcategoryName } from "@/config/categories";
import { formatBytes, formatDateTime, formatINR } from "@/lib/format";
import { downloadInvoice } from "@/lib/invoice";
import { cn } from "@/lib/utils";
import type { Address, Order } from "@/types";

function AddressBlock({ title, a }: { title: string; a: Address }) {
  return (
    <div>
      <p className="eyebrow mb-1">{title}</p>
      <p className="text-sm leading-relaxed text-foreground">
        {a.line1}
        {a.line2 && <><br />{a.line2}</>}
        <br />
        {a.city}, {a.state} {a.pin}
        <br />
        {a.country}
      </p>
    </div>
  );
}

function Row({ label, value, strong, negative }: { label: string; value: number; strong?: boolean; negative?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4 py-1.5 text-sm", strong && "border-t pt-3 text-base font-semibold text-foreground")}>
      <span className={strong ? "" : "text-muted-foreground"}>{label}</span>
      <span className="tabular">{negative && value > 0 ? `− ${formatINR(value, true)}` : formatINR(value, true)}</span>
    </div>
  );
}

export function OrderDetail({ id }: { id: string }) {
  const { data, isLoading } = useOrder(id);
  const settings = useSettings();
  const [editing, setEditing] = useState<Order | null>(null);
  const raw = data?.item as (Order & Record<string, unknown>) | undefined;
  const rawItems = (data?.items ?? []) as Record<string, unknown>[];
  const rawFiles = (data?.files ?? []) as { id: string; name: string; sizeBytes: number }[];
  const history = (data?.history ?? []) as { id: string; orderId: string; status: Order["status"]; note?: string; updatedBy: string; at: string }[];
  const payments = data?.payment ? [data.payment as { id: string; orderId: string; status: "paid" | "pending" | "partial" | "refunded" | "failed"; method: string; amount: number; amountPaid: number; reference?: string; transactionDate: string }] : [];

  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading order…</div>;

  if (!raw) {
    return (
      <div className="card-surface">
        <EmptyState
          icon={SearchX}
          title="Order not found"
          description="It may have been removed, or the link is incorrect."
          actions={<Button asChild variant="outline"><Link to="/admin/orders">Back to orders</Link></Button>}
        />
      </div>
    );
  }

  const firstItem = rawItems[0];
  const totalQty = raw.quantity ?? rawItems.reduce((sum, it) => sum + Number(it.quantity ?? 0), 0);
  const rawSizesObj = (firstItem?.sizes ?? {}) as Record<string, number>;
  const mappedSizes = Array.isArray(raw.sizes)
    ? raw.sizes
    : Object.entries(rawSizesObj)
        .filter(([, q]) => Number(q) > 0)
        .map(([size, quantity]) => ({ size, quantity: Number(quantity) }));

  const order: Order = {
    ...raw,
    productName: raw.productName ?? String(firstItem?.productName ?? "Order"),
    productCode: raw.productCode ?? String(firstItem?.productCode ?? "—"),
    categoryId: raw.categoryId ?? (firstItem?.categoryId ? String(firstItem.categoryId) : undefined),
    quantity: totalQty,
    sizes: mappedSizes,
    files: raw.files ?? rawFiles.map((f) => ({ id: String(f.id), name: f.name, sizeBytes: f.sizeBytes, url: "" })),
  };

  const payment = payments[0];
  const timeline = history.sort((a, b) => b.at.localeCompare(a.at));
  const p = order.pricing ?? {
    tierUnitPrice: Number(firstItem?.unitPrice ?? 0),
    baseAmount: Number(raw.subtotal ?? 0),
    printCharges: Number(raw.printCostTotal ?? 0),
    quantityDiscount: Number(raw.bulkDiscountAmount ?? 0),
    couponDiscount: Number(raw.couponDiscountAmount ?? 0),
    couponCode: raw.couponCode ? String(raw.couponCode) : undefined,
    taxableAmount: Number(raw.taxableAmount ?? 0),
    gstRate: Number(raw.gstRate ?? 0),
    gst: Number(raw.gstAmount ?? 0),
    total: Number(raw.totalAmount ?? 0),
  };
  const rawCust = (firstItem?.customization ?? {}) as Record<string, unknown>;
  const c = order.customization ?? {
    printTypeName: String(rawCust.printTypeName ?? (Array.isArray(rawCust.printOptionIds) && rawCust.printOptionIds.length ? rawCust.printOptionIds.join(", ") : "Standard / None")),
    printOptions: [],
    customText: rawCust.customText ? String(rawCust.customText) : undefined,
    notes: rawCust.note ? String(rawCust.note) : raw.notes ? String(raw.notes) : undefined,
  };

  const invoice = async () => {
    await downloadInvoice(order, payment, settings.storeName);
    toast.success("Invoice downloaded.");
  };

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link to="/admin/orders"><ArrowLeft /> All orders</Link>
      </Button>
      <PageHeader
        eyebrow={`Placed ${formatDateTime(order.createdAt)}`}
        title={<span className="flex flex-wrap items-center gap-3">{order.orderNumber} <OrderStatusBadge status={order.status} /></span>}
        actions={
          <>
            <Button variant="outline" onClick={() => void invoice()}><FileDown /> Invoice PDF</Button>
            <Button onClick={() => setEditing(order)}><RefreshCw /> Update status</Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <SectionCard title="Items" description={order.productKind === "exclusive" ? "Exclusive ready-made product" : `${categoryName(order.categoryId)} · ${subcategoryName(order.categoryId, order.subcategoryId)}`}>
            <div className="flex gap-4">
              <ProductThumb src={order.productImage} alt={order.productName} className="size-20 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium text-foreground">{order.productName}</p>
                <p className="text-xs text-muted-foreground">{order.productCode} · {order.quantity} pcs × {formatINR(p.tierUnitPrice, true)}</p>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {order.sizes.map((s) => (
                    <span key={s.size} className="rounded-md border bg-surface px-2 py-0.5 text-xs tabular">{s.size} × {s.quantity}</span>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-5 rounded-xl border bg-surface p-4">
              <p className="eyebrow mb-2">Print specification</p>
              <p className="text-sm font-medium text-foreground">{c.printTypeName}</p>
              {c.printOptions.length > 0 ? (
                <ul className="mt-2 space-y-1 text-sm">
                  {c.printOptions.map((o) => (
                    <li key={o.name} className="flex justify-between gap-4">
                      <span className="text-muted-foreground">{o.name}</span>
                      <span className="tabular">{formatINR(o.pricePerPc)} / pc</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">No print options selected.</p>
              )}
              {c.customText && <p className="mt-3 text-sm"><span className="text-muted-foreground">Custom text:</span> “{c.customText}”</p>}
              {c.notes && <p className="mt-1 text-sm"><span className="text-muted-foreground">Notes:</span> {c.notes}</p>}
            </div>
            {order.files.length > 0 && (
              <div className="mt-5">
                <p className="eyebrow mb-2">Uploaded files</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {order.files.map((file) => (
                    <li key={file.id} className="flex items-center gap-3 rounded-lg border p-2.5 text-sm">
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{file.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(file.sizeBytes)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Status history" description="Append-only log of every fulfilment update.">
            {timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">No updates recorded yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l pl-6">
                {timeline.map((h, i) => {
                  const Icon = (ORDER_META[h.status] ?? Object.values(ORDER_META)[0])?.icon ?? RefreshCw;
                  return (
                    <li key={h.id} className="relative">
                      <span className={cn("absolute -left-[37px] grid size-6 place-items-center rounded-full border bg-card", i === 0 && "border-primary text-primary")}>
                        <Icon className="size-3.5" />
                      </span>
                      <p className="text-sm font-medium text-foreground">{ORDER_STATUS_LABEL[h.status] ?? String(h.status)}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(h.at)} · {h.updatedBy}</p>
                      {h.note && <p className="mt-1.5 rounded-lg bg-surface px-3 py-2 text-sm">{h.note}</p>}
                    </li>
                  );
                })}
              </ol>
            )}
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-6">
          <SectionCard title="Customer">
            <div className="space-y-2 text-sm">
              <p className="font-medium text-foreground">{order.customerName}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><Mail className="size-3.5" /> {order.customerEmail}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><Phone className="size-3.5" /> {order.customerPhone}</p>
              <Button asChild variant="link" className="h-auto px-0">
                <Link to="/admin/customers/$id" params={{ id: order.customerId }}>View customer profile</Link>
              </Button>
            </div>
            <div className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-1">
              <AddressBlock title="Shipping address" a={order.shippingAddress} />
              <AddressBlock title="Billing address" a={order.billingAddress} />
            </div>
          </SectionCard>

          <SectionCard title="Pricing">
            <Row label={`Base (${order.quantity} × ${formatINR(p.tierUnitPrice, true)})`} value={p.baseAmount} />
            <Row label="Print charges" value={p.printCharges} />
            <Row label="Quantity discount" value={p.quantityDiscount} negative />
            <Row label={`Coupon${p.couponCode ? ` · ${p.couponCode}` : ""}`} value={p.couponDiscount} negative />
            <Row label="Taxable amount" value={p.taxableAmount} />
            <Row label={`GST (${p.gstRate}%)`} value={p.gst} />
            <Row label="Grand total" value={p.total} strong />
          </SectionCard>

          {payment && (
            <SectionCard title="Payment" actions={<PaymentStatusBadge status={payment.status} />}>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Method</dt><dd>{payment.method}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Paid</dt><dd className="tabular">{formatINR(payment.amountPaid)}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-muted-foreground">Reference</dt><dd className="break-all font-mono text-xs">{payment.reference}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-muted-foreground">Transaction date</dt><dd>{formatDateTime(payment.transactionDate)}</dd></div>
              </dl>
            </SectionCard>
          )}
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3" /> Last updated {formatDateTime(order.updatedAt)}</p>
        </div>
      </div>
      <StatusUpdateDialog order={editing} onOpenChange={(o) => !o && setEditing(null)} />
    </div>
  );
}
